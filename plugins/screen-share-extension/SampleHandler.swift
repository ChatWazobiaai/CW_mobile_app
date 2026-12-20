import CoreImage
import ReplayKit

/// The iPhone screen-share broadcast. iOS runs this small add-on while the screen is shared and hands
/// it every screen frame. It shrinks each frame, turns it into a JPEG and passes it over a local
/// socket in the shared app-group folder to the app, where the call library sends it to the call.
/// The app opens that socket when sharing starts, so this side keeps trying to connect for a while.
final class SampleHandler: RPBroadcastSampleHandler {
  private static let appGroup = "group.ai.chatwazobia.app"
  private static let socketName = "rtc_SSFD"
  private static let framesPerSecond = 15.0
  private static let scale: CGFloat = 0.5

  private let queue = DispatchQueue(label: "ai.chatwazobia.screenshare")
  private let context = CIContext(options: [.useSoftwareRenderer: false])
  private var socket: Int32 = -1
  private var lastFrame: CFTimeInterval = 0
  private var sending = false
  private var finished = false

  override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
    // Tells the app the person tapped Start, so it opens its side of the connection.
    CFNotificationCenterPostNotification(
      CFNotificationCenterGetDarwinNotifyCenter(),
      CFNotificationName("ai.chatwazobia.screenshare.started" as CFString),
      nil, nil, true
    )
    queue.async { self.connect(attemptsLeft: 60) }
  }

  override func broadcastFinished() {
    queue.async { self.closeSocket() }
  }

  override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
    guard sampleBufferType == .video else { return }
    let now = CACurrentMediaTime()
    guard now - lastFrame >= 1 / Self.framesPerSecond else { return }
    guard let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    lastFrame = now

    var orientation: UInt32 = 1
    if let value = CMGetAttachment(sampleBuffer, key: RPVideoSampleOrientationKey as CFString, attachmentModeOut: nil) as? NSNumber {
      orientation = value.uint32Value
    }

    queue.async {
      // Drop frames while the previous one is still being written, so a slow call never piles up.
      guard self.socket >= 0, !self.sending else { return }
      self.sending = true
      defer { self.sending = false }
      self.send(pixels: pixels, orientation: orientation)
    }
  }

  // MARK: - Socket

  private func connect(attemptsLeft: Int) {
    guard !finished else { return }
    guard let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.appGroup) else {
      stop(Self.text(.failed))
      return
    }
    let path = folder.appendingPathComponent(Self.socketName).path

    let fd = Darwin.socket(AF_UNIX, SOCK_STREAM, 0)
    if fd >= 0 {
      var noSignal: Int32 = 1
      setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &noSignal, socklen_t(MemoryLayout<Int32>.size))

      var address = sockaddr_un()
      address.sun_family = sa_family_t(AF_UNIX)
      let capacity = MemoryLayout.size(ofValue: address.sun_path)
      withUnsafeMutablePointer(to: &address.sun_path) { pointer in
        pointer.withMemoryRebound(to: CChar.self, capacity: capacity) { buffer in
          _ = strncpy(buffer, path, capacity - 1)
        }
      }
      let status = withUnsafePointer(to: &address) { pointer in
        pointer.withMemoryRebound(to: sockaddr.self, capacity: 1) { Darwin.connect(fd, $0, socklen_t(MemoryLayout<sockaddr_un>.size)) }
      }
      if status == 0 {
        socket = fd
        return
      }
      Darwin.close(fd)
    }

    if attemptsLeft <= 0 {
      stop(Self.text(.failed))
      return
    }
    queue.asyncAfter(deadline: .now() + 0.25) { self.connect(attemptsLeft: attemptsLeft - 1) }
  }

  private func closeSocket() {
    finished = true
    if socket >= 0 {
      Darwin.close(socket)
      socket = -1
    }
  }

  private func send(pixels: CVPixelBuffer, orientation: UInt32) {
    let image = CIImage(cvPixelBuffer: pixels).transformed(by: CGAffineTransform(scaleX: Self.scale, y: Self.scale))
    let width = Int(image.extent.width.rounded())
    let height = Int(image.extent.height.rounded())
    guard
      let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
      let jpeg = context.jpegRepresentation(
        of: image,
        colorSpace: colorSpace,
        options: [kCGImageDestinationLossyCompressionQuality as CIImageRepresentationOption: 0.6]
      )
    else { return }

    // The app reads each frame as a small HTTP-style message: a few headers, then the JPEG.
    let message = CFHTTPMessageCreateResponse(kCFAllocatorDefault, 200, nil, kCFHTTPVersion1_1).takeRetainedValue()
    CFHTTPMessageSetHeaderFieldValue(message, "Content-Length" as CFString, String(jpeg.count) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Width" as CFString, String(width) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Height" as CFString, String(height) as CFString)
    CFHTTPMessageSetHeaderFieldValue(message, "Buffer-Orientation" as CFString, String(orientation) as CFString)
    CFHTTPMessageSetBody(message, jpeg as CFData)
    guard let data = CFHTTPMessageCopySerializedMessage(message)?.takeRetainedValue() as Data? else { return }

    let ok = data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) -> Bool in
      guard var pointer = raw.baseAddress else { return false }
      var left = raw.count
      while left > 0 {
        let written = Darwin.write(socket, pointer, left)
        if written <= 0 {
          if written < 0 && errno == EINTR { continue }
          return false
        }
        left -= written
        pointer = pointer.advanced(by: written)
      }
      return true
    }
    // The app closed its side: sharing was stopped in the call, or the call ended.
    if !ok { stop(Self.text(.stopped)) }
  }

  private func stop(_ reason: String) {
    guard !finished else { return }
    closeSocket()
    finishBroadcastWithError(NSError(domain: "ai.chatwazobia.screenshare", code: 0, userInfo: [NSLocalizedDescriptionKey: reason]))
  }

  // MARK: - Text

  private enum Line { case stopped, failed }

  /// iOS shows this when the broadcast ends. The add-on cannot reach the app's translations, so it
  /// carries the app's eight languages itself and follows the phone's language.
  private static func text(_ line: Line) -> String {
    let stopped = [
      "en": "Screen sharing has stopped.",
      "fr": "Le partage d'écran est terminé.",
      "es": "Se dejó de compartir la pantalla.",
      "de": "Die Bildschirmfreigabe wurde beendet.",
      "yo": "Pínpín ojú-iboju ti dúró.",
      "ig": "Ịkekọrịta ihuenyo akwụsịla.",
      "ha": "An daina raba allo.",
      "pcm": "Screen sharing don stop.",
    ]
    let failed = [
      "en": "Screen sharing could not start. Go back to your ChatWazobia call and try again.",
      "fr": "Le partage d'écran n'a pas pu démarrer. Retournez à votre appel ChatWazobia et réessayez.",
      "es": "No se pudo compartir la pantalla. Vuelve a tu llamada de ChatWazobia e inténtalo de nuevo.",
      "de": "Die Bildschirmfreigabe konnte nicht starten. Geh zurück zu deinem ChatWazobia-Anruf und versuch es noch einmal.",
      "yo": "Pínpín ojú-iboju kò lè bẹ̀rẹ̀. Padà sí ìpè ChatWazobia rẹ kí o sì tún gbìyànjú.",
      "ig": "Ịkekọrịta ihuenyo enweghị ike ịmalite. Laghachi na oku ChatWazobia gị ma nwaa ọzọ.",
      "ha": "Ba a iya fara raba allo ba. Koma kiran ChatWazobia ɗinka ka sake gwadawa.",
      "pcm": "Screen sharing no fit start. Go back to your ChatWazobia call come try again.",
    ]
    let table = line == .stopped ? stopped : failed
    for code in Locale.preferredLanguages {
      let lower = code.lowercased()
      if lower.hasPrefix("pcm") { return table["pcm"]! }
      if let match = table[String(lower.prefix(2))] { return match }
    }
    return table["en"]!
  }
}

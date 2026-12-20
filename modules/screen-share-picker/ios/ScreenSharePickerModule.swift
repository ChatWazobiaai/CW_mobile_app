import ExpoModulesCore
import ReplayKit
import UIKit

/// Opens iOS's own "Start Broadcast" sheet for the app's screen-share add-on and reports whether the
/// person actually started it. The add-on posts a system-wide notification when it starts; if the
/// sheet is closed without starting, the app becomes active again and no notification comes.
public class ScreenSharePickerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ScreenSharePicker")

    AsyncFunction("start") { (promise: Promise) in
      BroadcastWaiter.shared.start(promise)
    }.runOnQueue(.main)
  }
}

private let startedName = "ai.chatwazobia.screenshare.started" as CFString

final class BroadcastWaiter {
  static let shared = BroadcastWaiter()

  private var promise: Promise?
  private var picker: RPSystemBroadcastPickerView?
  private var activeObserver: NSObjectProtocol?
  private var giveUp: DispatchWorkItem?

  private init() {
    CFNotificationCenterAddObserver(
      CFNotificationCenterGetDarwinNotifyCenter(),
      nil,
      { _, _, _, _, _ in DispatchQueue.main.async { BroadcastWaiter.shared.finish(true) } },
      startedName,
      nil,
      .deliverImmediately
    )
  }

  func start(_ promise: Promise) {
    finish(false)
    guard
      let extensionId = Bundle.main.object(forInfoDictionaryKey: "RTCScreenSharingExtension") as? String,
      let window = UIApplication.shared.connectedScenes
        .compactMap({ $0 as? UIWindowScene })
        .flatMap(\.windows)
        .first(where: \.isKeyWindow)
    else {
      promise.resolve(false)
      return
    }

    let picker = RPSystemBroadcastPickerView(frame: CGRect(x: 0, y: 0, width: 1, height: 1))
    picker.preferredExtension = extensionId
    picker.showsMicrophoneButton = false
    picker.alpha = 0.01
    window.addSubview(picker)
    self.picker = picker
    self.promise = promise

    // Closing the sheet brings the app back; starting has a 3-second countdown, so wait a little
    // longer than that before deciding the person closed it.
    activeObserver = NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
    ) { [weak self] _ in
      self?.schedule(after: 6)
    }
    schedule(after: 120)

    guard let button = picker.subviews.compactMap({ $0 as? UIButton }).first else {
      finish(false)
      return
    }
    button.sendActions(for: .touchUpInside)
  }

  private func schedule(after seconds: Double) {
    giveUp?.cancel()
    let item = DispatchWorkItem { [weak self] in self?.finish(false) }
    giveUp = item
    DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: item)
  }

  func finish(_ started: Bool) {
    giveUp?.cancel()
    giveUp = nil
    if let observer = activeObserver { NotificationCenter.default.removeObserver(observer) }
    activeObserver = nil
    picker?.removeFromSuperview()
    picker = nil
    let waiting = promise
    promise = nil
    waiting?.resolve(started)
  }
}

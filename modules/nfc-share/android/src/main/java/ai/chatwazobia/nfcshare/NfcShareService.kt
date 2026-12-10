package ai.chatwazobia.nfcshare

import android.nfc.cardemulation.HostApduService
import android.os.Bundle

/**
 * Answers a reading phone as an NFC Forum Type 4 Tag that holds one NDEF link record.
 * It serves nothing unless sharing is switched on (the profile screen is open).
 */
class NfcShareService : HostApduService() {
  private enum class File { NONE, CC, NDEF }
  private var selected = File.NONE
  private var appSelected = false

  override fun processCommandApdu(apdu: ByteArray, extras: Bundle?): ByteArray {
    val message = ndefMessage ?: return NOT_FOUND
    if (apdu.size < 4) return WRONG_LENGTH
    val ins = apdu[1].toInt() and 0xFF
    return when (ins) {
      0xA4 -> select(apdu)
      0xB0 -> read(apdu, message)
      else -> NOT_SUPPORTED
    }
  }

  private fun select(apdu: ByteArray): ByteArray {
    val p1 = apdu[2].toInt() and 0xFF
    val data = if (apdu.size > 5) apdu.copyOfRange(5, 5 + (apdu[4].toInt() and 0xFF)) else ByteArray(0)
    if (p1 == 0x04) {
      appSelected = data.contentEquals(AID)
      selected = File.NONE
      return if (appSelected) OK else NOT_FOUND
    }
    if (!appSelected) return NOT_FOUND
    selected = when {
      data.contentEquals(CC_ID) -> File.CC
      data.contentEquals(NDEF_ID) -> File.NDEF
      else -> return NOT_FOUND
    }
    return OK
  }

  private fun read(apdu: ByteArray, message: ByteArray): ByteArray {
    val offset = ((apdu[2].toInt() and 0xFF) shl 8) or (apdu[3].toInt() and 0xFF)
    val length = if (apdu.size > 4) (apdu[4].toInt() and 0xFF).let { if (it == 0) 256 else it } else 256
    val file = when (selected) {
      File.CC -> CAPABILITY_CONTAINER
      File.NDEF -> byteArrayOf((message.size shr 8).toByte(), message.size.toByte()) + message
      File.NONE -> return NOT_FOUND
    }
    if (offset > file.size) return WRONG_OFFSET
    val end = minOf(file.size, offset + length)
    return file.copyOfRange(offset, end) + OK
  }

  override fun onDeactivated(reason: Int) {
    selected = File.NONE
    appSelected = false
  }

  companion object {
    /** The NDEF message served while sharing is on; null when off. */
    @Volatile
    var ndefMessage: ByteArray? = null

    private val AID = byteArrayOf(0xD2.toByte(), 0x76, 0x00, 0x00, 0x85.toByte(), 0x01, 0x01)
    private val CC_ID = byteArrayOf(0xE1.toByte(), 0x03)
    private val NDEF_ID = byteArrayOf(0xE1.toByte(), 0x04)
    private val OK = byteArrayOf(0x90.toByte(), 0x00)
    private val NOT_FOUND = byteArrayOf(0x6A, 0x82.toByte())
    private val NOT_SUPPORTED = byteArrayOf(0x6D, 0x00)
    private val WRONG_LENGTH = byteArrayOf(0x67, 0x00)
    private val WRONG_OFFSET = byteArrayOf(0x6B, 0x00)

    /** Capability container: version 2.0, reads up to 255 bytes, one read-only NDEF file of up to 4 KB. */
    private val CAPABILITY_CONTAINER = byteArrayOf(
      0x00, 0x0F, 0x20, 0x00, 0xFF.toByte(), 0x00, 0xFF.toByte(),
      0x04, 0x06, 0xE1.toByte(), 0x04, 0x10, 0x00, 0x00, 0xFF.toByte(),
    )
  }
}

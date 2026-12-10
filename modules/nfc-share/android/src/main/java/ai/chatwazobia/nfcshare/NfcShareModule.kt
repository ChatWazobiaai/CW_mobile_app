package ai.chatwazobia.nfcshare

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.nfc.NdefMessage
import android.nfc.NdefRecord
import android.nfc.NfcAdapter
import android.nfc.cardemulation.CardEmulation
import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** Lets this Android phone act as an NFC tag holding a profile link, while the share screen is open. */
class NfcShareModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("NfcShare")

    Function("status") {
      val adapter = NfcAdapter.getDefaultAdapter(context)
      mapOf(
        "hasNfc" to (adapter != null),
        "enabled" to (adapter?.isEnabled == true),
        "canEmulate" to context.packageManager.hasSystemFeature(PackageManager.FEATURE_NFC_HOST_CARD_EMULATION),
      )
    }

    Function("startSharing") { url: String ->
      require(url.startsWith("https://") || url.startsWith("http://")) { "Only web links can be shared" }
      NfcShareService.ndefMessage = NdefMessage(arrayOf(NdefRecord.createUri(url))).toByteArray()
      // Prefer our service while this screen is in front, so other card apps do not answer first.
      val adapter = NfcAdapter.getDefaultAdapter(context)
      val activity = appContext.currentActivity
      if (adapter != null && activity != null) {
        activity.runOnUiThread {
          try {
            CardEmulation.getInstance(adapter).setPreferredService(activity, ComponentName(context, NfcShareService::class.java))
          } catch (_: Exception) {
            // Not every phone allows a preferred service; the "other" category still answers.
          }
        }
      }
      true
    }

    Function("stopSharing") {
      NfcShareService.ndefMessage = null
      val adapter = NfcAdapter.getDefaultAdapter(context)
      val activity = appContext.currentActivity
      if (adapter != null && activity != null) {
        activity.runOnUiThread {
          try {
            CardEmulation.getInstance(adapter).unsetPreferredService(activity)
          } catch (_: Exception) {
          }
        }
      }
    }

    Function("openNfcSettings") {
      context.startActivity(Intent(Settings.ACTION_NFC_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }

    OnActivityEntersBackground {
      // Never keep answering taps once the app is out of sight.
      NfcShareService.ndefMessage = null
    }
  }
}

package ai.chatwazobia.incomingcall

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Incoming calls on Android: a ringing, full-screen notification (like the phone app's own),
 * shown over the lock screen when the phone is locked and as a heads-up banner otherwise.
 */
class IncomingCallModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw IllegalStateException("No React context")

  override fun definition() = ModuleDefinition {
    Name("IncomingCall")

    Function("canUseFullScreenIntent") {
      // Android 14 made full-screen calls a permission people can switch off in Settings.
      CallRinger.canUseFullScreenIntent(context)
    }

    Function("openFullScreenIntentSettings") {
      val intent = if (Build.VERSION.SDK_INT >= 34) {
        Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:${context.packageName}"))
      } else {
        Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
      }
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      context.startActivity(intent)
    }

    Function("show") { options: Map<String, Any?> ->
      val callId = options["callId"] as? String ?: return@Function false
      CallRinger.show(
        context,
        callId,
        options["title"] as? String ?: "",
        options["body"] as? String ?: "",
        options["answerLabel"] as? String ?: "Answer",
        options["declineLabel"] as? String ?: "Decline",
        options["channelName"] as? String ?: "Calls",
      )
    }

    Function("cancel") { callId: String ->
      CallRinger.cancel(context, callId)
    }

    /** Lets the call screen appear over the lock screen and wake it, only while a call needs it. */
    Function("setShowOverLockScreen") { on: Boolean ->
      val activity: Activity = appContext.currentActivity ?: return@Function
      activity.runOnUiThread {
        if (Build.VERSION.SDK_INT >= 27) {
          activity.setShowWhenLocked(on)
          activity.setTurnScreenOn(on)
          if (on) {
            val keyguard = activity.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager
            keyguard.requestDismissKeyguard(activity, null)
          }
        } else {
          @Suppress("DEPRECATION")
          val flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
          if (on) activity.window.addFlags(flags) else activity.window.clearFlags(flags)
        }
      }
    }
  }
}

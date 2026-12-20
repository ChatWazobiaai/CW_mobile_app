package ai.chatwazobia.incomingcall

import android.app.ActivityManager
import com.google.firebase.messaging.RemoteMessage
import expo.modules.notifications.service.ExpoFirebaseMessagingService
import org.json.JSONObject

/**
 * Receives every push in place of Expo's own receiver. A ringing call is shown natively at once,
 * so it rings full screen even when the app is closed or the phone is locked; a missed call
 * stops that ringing. Everything else goes to Expo exactly as before.
 */
class CallMessagingService : ExpoFirebaseMessagingService() {
  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    val data = remoteMessage.data
    // Expo puts the app's own data, as JSON, in "body"; the visible text is in "title"/"message".
    val payload = try {
      JSONObject(data["body"] ?: "{}")
    } catch (_: Exception) {
      JSONObject()
    }
    val callId = payload.optString("callId")
    when (payload.optString("kind")) {
      "call" -> if (callId.isNotEmpty()) {
        // Already over (the caller hung up first), or too old to still be ringing: stay silent.
        if (CallRinger.hasEnded(callId) || isStale(payload)) return
        // With the app open, the call screen rings in the app and stops the moment the caller
        // hangs up; a native ring here would keep going until the missed-call push arrived.
        // The push still goes to the app below, which keeps it out of sight while open.
        if (!appInForeground()) {
          val shown = CallRinger.show(
            applicationContext,
            callId,
            data["title"] ?: "ChatWazobia",
            data["message"] ?: "",
            payload.optString("answerLabel").ifEmpty { "Answer" },
            payload.optString("declineLabel").ifEmpty { "Decline" },
            payload.optString("channelName").ifEmpty { "Calls" },
          )
          if (shown) return
        }
      }
      "missedCall" -> if (callId.isNotEmpty()) CallRinger.cancel(applicationContext, callId)
    }
    super.onMessageReceived(remoteMessage)
  }

  private fun appInForeground(): Boolean {
    val info = ActivityManager.RunningAppProcessInfo()
    ActivityManager.getMyMemoryState(info)
    return info.importance == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND
  }

  /** A call push that took longer to arrive than a call can ring for. */
  private fun isStale(payload: JSONObject): Boolean {
    val sentAt = payload.optLong("sentAt", 0L)
    return sentAt > 0L && System.currentTimeMillis() - sentAt > STALE_AFTER_MS
  }

  private companion object {
    // A little longer than the server's 45-second ring, to allow for clocks that disagree.
    const val STALE_AFTER_MS = 60_000L
  }
}

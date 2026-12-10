package ai.chatwazobia.incomingcall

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
      "missedCall" -> if (callId.isNotEmpty()) CallRinger.cancel(applicationContext, callId)
    }
    super.onMessageReceived(remoteMessage)
  }
}

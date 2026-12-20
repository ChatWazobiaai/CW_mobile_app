package ai.chatwazobia.incomingcall

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

/**
 * The ringing, full-screen call notification. Used by the app while it runs and by the push
 * receiver when the app is closed or the phone is locked, so a call rings either way.
 */
object CallRinger {
  private const val CHANNEL_ID = "incoming_calls_v1"
  private const val NOTIFICATION_ID = 4501
  private const val RING_TIMEOUT_MS = 45_000L
  private val VIBRATION = longArrayOf(0, 800, 600, 800, 600, 800, 1200)
  /** How long a finished call is remembered, so its late push can't start ringing again. */
  private const val ENDED_MEMORY_MS = 10 * 60_000L
  private val ended = LinkedHashMap<String, Long>()

  /** True when this call already ended here: hung up, declined, answered or missed. */
  @Synchronized
  fun hasEnded(callId: String): Boolean {
    val now = System.currentTimeMillis()
    ended.entries.removeAll { now - it.value > ENDED_MEMORY_MS }
    return ended.containsKey(callId)
  }

  @Synchronized
  private fun markEnded(callId: String) {
    ended[callId] = System.currentTimeMillis()
  }

  private fun manager(context: Context) = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  fun canUseFullScreenIntent(context: Context): Boolean =
    if (Build.VERSION.SDK_INT >= 34) manager(context).canUseFullScreenIntent() else true

  fun show(
    context: Context,
    callId: String,
    title: String,
    body: String,
    answerLabel: String,
    declineLabel: String,
    channelName: String,
  ): Boolean {
    // The caller hung up before this push arrived: say it was handled, so nothing rings.
    if (hasEnded(callId)) return true
    if (!NotificationManagerCompat.from(context).areNotificationsEnabled()) return false
    ensureChannel(context, channelName)

    val screen = pendingLink(context, callId, "chatwazobia://call/$callId", 0)
    val answer = pendingLink(context, callId, "chatwazobia://call/$callId?action=answer", 1)
    val decline = pendingLink(context, callId, "chatwazobia://call/$callId?action=decline", 2)

    val notification = NotificationCompat.Builder(context, CHANNEL_ID)
      .setSmallIcon(context.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(NotificationCompat.CATEGORY_CALL)
      .setPriority(NotificationCompat.PRIORITY_MAX)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setOngoing(true)
      .setAutoCancel(false)
      .setTimeoutAfter(RING_TIMEOUT_MS)
      .setContentIntent(screen)
      // Locked or screen off: opens the call screen over the lock screen. Unlocked: a heads-up banner.
      .setFullScreenIntent(screen, true)
      .addAction(0, declineLabel, decline)
      .addAction(0, answerLabel, answer)
      // Below Android 8 the sound and vibration live on the notification itself.
      .setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE), AudioManager.STREAM_RING)
      .setVibrate(VIBRATION)
      .build()
    // Keep ringing until answered, declined or timed out, like a real phone call.
    notification.flags = notification.flags or Notification.FLAG_INSISTENT
    manager(context).notify(callId, NOTIFICATION_ID, notification)
    return true
  }

  fun cancel(context: Context, callId: String) {
    markEnded(callId)
    manager(context).cancel(callId, NOTIFICATION_ID)
  }

  private fun ensureChannel(context: Context, name: String) {
    if (Build.VERSION.SDK_INT < 26) return
    val manager = manager(context)
    val existing = manager.getNotificationChannel(CHANNEL_ID)
    if (existing != null) {
      if (existing.name != name) {
        existing.name = name
        manager.createNotificationChannel(existing)
      }
      return
    }
    val channel = NotificationChannel(CHANNEL_ID, name, NotificationManager.IMPORTANCE_HIGH).apply {
      description = name
      setSound(
        RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE),
        AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
          .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
          .build(),
      )
      enableVibration(true)
      vibrationPattern = VIBRATION
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(false)
    }
    manager.createNotificationChannel(channel)
  }

  /** Opens the app at a call link; each action needs its own request code to stay distinct. */
  private fun pendingLink(context: Context, callId: String, link: String, action: Int): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(link)).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(context, callId.hashCode() * 3 + action, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}

package com.kokonadahealth.background

import android.app.Notification
import android.app.PendingIntent
import android.content.Context
import androidx.core.app.NotificationCompat
import com.kokonadahealth.R

/**
 * Every notification of ours besides the ongoing one (the reminder, the finished request): quiet by channel and by
 * builder, words from the JS catalog, a tap that opens the app, nothing else on show. Where the lock screen hides
 * content (VISIBILITY_PRIVATE) only the app's name is shown (the public version), and under Kokonada lock the
 * notification itself is the name alone, with no body (prototype NTF, :1019).
 */
object QuietNotice {
  fun build(
    c: Context, channel: String, title: String, body: String, appLockOn: Boolean,
    category: String, tapRequestCode: Int, off: Pair<String, PendingIntent>? = null, target: String = LaunchTarget.SESSION,
  ): Notification {
    val appName = c.getString(R.string.app_name)
    val publicVersion = NotificationCompat.Builder(c, channel).setSmallIcon(R.drawable.ic_notification).setContentTitle(appName).build()
    val b = NotificationCompat.Builder(c, channel)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle(if (appLockOn) appName else title)
      .setAutoCancel(true)
      .setSilent(true)
      .setOnlyAlertOnce(true)
      .setCategory(category)
      .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
      .setPublicVersion(publicVersion)
    if (!appLockOn) b.setContentText(body)
    LaunchTarget.pendingIntent(c, target, tapRequestCode)?.let { b.setContentIntent(it) }
    off?.let { (label, intent) -> b.addAction(0, label, intent) }
    return b.build()
  }
}

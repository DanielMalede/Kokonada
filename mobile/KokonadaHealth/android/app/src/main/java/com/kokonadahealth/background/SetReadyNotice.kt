package com.kokonadahealth.background

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * "הסט מוכן" (UI-840): a set that was built while the app is not on screen. Best effort, from the live process only:
 * JS asks while the app's process is alive; there is no foreground service, no wake lock and no new permission here,
 * and a process Android has already ended posts nothing. Quiet by channel and by builder (QuietNotice), words from the
 * JS catalog (title and one line, nothing else: no track, no heart rate, no state word), the name alone under
 * Kokonada lock. A tap opens genesis, where the set waits for the press.
 */
object SetReadyNotice {
  const val ID = 0x5ea
  /** The tap's PendingIntent request code: the reminder and the finished request hold +1 and +2. */
  val TAP_CODE: Int get() = OfferActions.requestCode(OfferActions.OPEN, null) + 3

  fun hasWords(title: String?, body: String?): Boolean = !title.isNullOrBlank() && !body.isNullOrBlank()

  /** Posted only with the catalog's words, the phone's permission, the channel on, and the app away. */
  fun shouldPost(hasWords: Boolean, notificationsAllowed: Boolean, channelBlocked: Boolean, appVisible: Boolean): Boolean =
    hasWords && notificationsAllowed && !channelBlocked && !appVisible

  fun post(c: Context, title: String?, body: String?, appLockOn: Boolean): Boolean {
    val allowed = Build.VERSION.SDK_INT < 33 ||
      ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
    NotificationChannels.ensure(c)
    val blocked = NotificationChannels.blocked(c)["set_ready"] == true
    if (!shouldPost(hasWords(title, body), allowed, blocked, AppForeground.visible)) return false
    val n = QuietNotice.build(
      c, NotificationChannels.SET_READY, title!!, body!!, appLockOn,
      NotificationCompat.CATEGORY_STATUS, TAP_CODE, target = LaunchTarget.GENESIS,
    )
    return runCatching { NotificationManagerCompat.from(c).notify(ID, n) }.isSuccess
  }

  fun clear(c: Context) {
    runCatching { NotificationManagerCompat.from(c).cancel(ID) }
  }
}

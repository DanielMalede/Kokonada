package com.kokonadahealth.background

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat

/**
 * "A request that waited for a connection is complete" (a withdrawal or a deletion the outbox sent in the
 * background). Posted by the outbox worker only after the server confirmed (2xx, or 404 on a deletion), only when
 * the person turned it on, and only while the app is not on screen (on screen the app says so itself). The words
 * are the catalog's, set by JS ([configure]) and kept past a sign-out, because the last request of a signed-out
 * account (its deletion) finishes after JS is gone. No detail of the request is in the notification: no kind, no id.
 */
object RequestDoneNotice {
  private const val PREFS = "kokonada.notices"
  const val ID = 0x5e9

  /** Whether a finished item should notify: confirmed by the server, wanted, and the app not on screen. */
  fun shouldPost(result: String, enabled: Boolean, appVisible: Boolean): Boolean =
    enabled && !appVisible && (result == "done" || result == "not_found")

  private fun p(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun configure(c: Context, enabled: Boolean, appLockOn: Boolean, title: String?, body: String?) {
    p(c).edit().apply {
      putBoolean("requestDone", enabled && title != null && body != null)
      putBoolean("appLockOn", appLockOn)
      if (title != null && body != null) { putString("title", title); putString("body", body) }
    }.apply()
  }

  fun maybePost(c: Context, result: String) {
    val s = p(c)
    if (!shouldPost(result, s.getBoolean("requestDone", false), AppForeground.visible)) return
    val title = s.getString("title", null) ?: return
    val body = s.getString("body", null) ?: return
    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
    NotificationChannels.ensure(c)
    if (NotificationChannels.blocked(c)["request_done"] == true) return
    val n = QuietNotice.build(
      c, NotificationChannels.REQUEST_DONE, title, body, s.getBoolean("appLockOn", false),
      NotificationCompat.CATEGORY_STATUS, OfferActions.requestCode(OfferActions.OPEN, null) + 2,
    )
    runCatching { NotificationManagerCompat.from(c).notify(ID, n) }
  }
}

/** Whether the app is on screen, as BackgroundModule last heard (process-wide). */
object AppForeground {
  @Volatile var visible: Boolean = false
}

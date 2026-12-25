package com.kokonadahealth.background

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build

/**
 * N-01 channels. `kokonada.bg_tuning` is IMPORTANCE_DEFAULT with no sound and no vibration (a LOW channel hides
 * from many lock screens and collapses its actions, developer F11); the notification itself is set
 * onlyAlertOnce. Three more channels exist, all silent; this build uses bg_tuning and request_done. No
 * vibration anywhere. Channel names are not user copy the app owns a string for: the system settings screen
 * shows them, and they are set from the JS catalog through [ensure]'s `names` when JS passes them, else the id.
 */
object NotificationChannels {
  const val BG_TUNING = "kokonada.bg_tuning"
  const val REMINDER = "kokonada.reminder"
  const val SET_READY = "kokonada.set_ready"
  const val REQUEST_DONE = "kokonada.request_done"

  data class Spec(val id: String, val importance: Int, val sound: Boolean, val vibration: Boolean)

  val SPECS = listOf(
    Spec(BG_TUNING, NotificationManager.IMPORTANCE_DEFAULT, sound = false, vibration = false),
    Spec(REMINDER, NotificationManager.IMPORTANCE_DEFAULT, sound = false, vibration = false),
    Spec(SET_READY, NotificationManager.IMPORTANCE_DEFAULT, sound = false, vibration = false),
    Spec(REQUEST_DONE, NotificationManager.IMPORTANCE_DEFAULT, sound = false, vibration = false),
  )

  /** The short key JS uses for each channel (`bg_tuning`, `reminder`, `set_ready`, `request_done`). */
  fun idOf(key: String): String? = SPECS.firstOrNull { it.id == "kokonada.$key" }?.id

  /**
   * The channel names JS sent, keyed by channel id: only the four known channels, only non-blank strings. The
   * system settings screen shows these names, so each is the catalog's word (prototype :1040, "כל סוג התראה הוא
   * ערוץ נפרד").
   */
  fun namesFrom(raw: Map<String, Any?>): Map<String, String> =
    raw.mapNotNull { (k, v) -> idOf(k)?.let { id -> (v as? String)?.takeIf { it.isNotBlank() }?.let { id to it } } }.toMap()

  /** A channel the person turned off in the phone's settings (N-08). A missing channel is not blocked. */
  fun isBlocked(importance: Int?): Boolean = importance == NotificationManager.IMPORTANCE_NONE

  fun ensure(context: Context, names: Map<String, String> = emptyMap()) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = context.getSystemService(NotificationManager::class.java) ?: return
    for (s in SPECS) {
      val existing = nm.getNotificationChannel(s.id)
      val name = names[s.id] ?: existing?.name ?: s.id
      val ch = NotificationChannel(s.id, name, s.importance).apply {
        if (!s.sound) setSound(null, null)
        enableVibration(s.vibration)
        vibrationPattern = null
        lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        setShowBadge(false)
      }
      nm.createNotificationChannel(ch)
    }
  }

  /** N-08, per channel: true where the person turned that channel off in the phone's settings. */
  fun blocked(context: Context): Map<String, Boolean> {
    val nm = context.getSystemService(NotificationManager::class.java)
    return SPECS.associate { s ->
      val importance = if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) nm.getNotificationChannel(s.id)?.importance else null
      s.id.removePrefix("kokonada.") to isBlocked(importance)
    }
  }

  /** N-08: whether a notification on bg_tuning can be seen at all. */
  fun state(context: Context): Pair<Boolean, Boolean> {
    val nm = context.getSystemService(NotificationManager::class.java) ?: return false to false
    val enabled = nm.areNotificationsEnabled()
    val blocked = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      isBlocked(nm.getNotificationChannel(BG_TUNING)?.importance)
    return enabled to blocked
  }
}

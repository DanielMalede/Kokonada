package com.kokonadahealth.background

import android.content.Context

/** Every key the reminder's preferences hold, named once so [ReminderStore.forgetAll] cannot miss one. */
object ReminderKeys {
  const val ENABLED = "enabled"
  const val SLOT = "slot"
  const val TITLE = "title"
  const val BODY = "body"
  const val OFF = "off"
  const val APP_LOCK_ON = "appLockOn"
  const val SET_ACTIVE = "setActive"
  const val SET_AT = "setAt"
  const val LAST_SET_DAY = "lastSetDay"
  const val LAST_POSTED_DAY = "lastPostedDay"
  const val TURNED_OFF = "turnedOff"
  val ALL = listOf(ENABLED, SLOT, TITLE, BODY, OFF, APP_LOCK_ON, SET_ACTIVE, SET_AT, LAST_SET_DAY, LAST_POSTED_DAY, TURNED_OFF)
}

/**
 * What the reminder needs to run with no app and no JS: the setting, the slot, the words and the facts about the
 * day (a set today, a set now, the day it last posted). Plain preferences in the app's own storage: none of it is
 * secret or health data (no value, no state word, no track), and a switch-off or a withdrawal clears the setting and the words ([disable]); a
 * sign-out clears the day facts too ([forgetAll]). The words are the JS catalog's (the native side adds none); only the app name comes from resources.
 */
object ReminderStore {
  private const val PREFS = "kokonada.reminder"

  data class Words(val title: String, val body: String, val off: String)

  private fun p(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun cfg(c: Context): ReminderCfg = p(c).let { ReminderCfg(it.getBoolean(ReminderKeys.ENABLED, false), it.getString(ReminderKeys.SLOT, null)) }

  fun words(c: Context): Words? = p(c).let { s ->
    val title = s.getString(ReminderKeys.TITLE, null) ?: return null
    val body = s.getString(ReminderKeys.BODY, null) ?: return null
    val off = s.getString(ReminderKeys.OFF, null) ?: return null
    Words(title, body, off)
  }

  fun appLockOn(c: Context): Boolean = p(c).getBoolean(ReminderKeys.APP_LOCK_ON, false)

  fun configure(c: Context, enabled: Boolean, slot: String?, appLockOn: Boolean, words: Words?) {
    p(c).edit().apply {
      putBoolean(ReminderKeys.ENABLED, enabled && ReminderPlan.hourOf(slot) != null && words != null)
      putString(ReminderKeys.SLOT, slot)
      putBoolean(ReminderKeys.APP_LOCK_ON, appLockOn)
      if (words != null) { putString(ReminderKeys.TITLE, words.title); putString(ReminderKeys.BODY, words.body); putString(ReminderKeys.OFF, words.off) }
    }.apply()
  }

  /** A sign-out, a withdrawal, a deletion or another phone: no setting, no words, nothing scheduled. The day facts stay: the same account's day; a sign-out clears them too ([forgetAll]). */
  fun disable(c: Context) {
    p(c).edit().remove(ReminderKeys.ENABLED).remove(ReminderKeys.SLOT).remove(ReminderKeys.APP_LOCK_ON).remove(ReminderKeys.TITLE).remove(ReminderKeys.BODY).remove(ReminderKeys.OFF).apply()
  }

  /**
   * A sign-out, a deletion or another phone (SP-7): every key goes, the day facts too. The last set's day, the last day
   * it posted and a pending turn-off belong to one account: left behind they would shift the next account's reminder.
   */
  fun forgetAll(c: Context) {
    p(c).edit().apply { for (k in ReminderKeys.ALL) remove(k) }.apply()
  }

  /** A set is on now. A mark older than [ACTIVE_MAX_MS] is a set the app died in the middle of: it no longer counts. */
  fun setActive(c: Context, nowMs: Long): Boolean =
    p(c).getBoolean(ReminderKeys.SET_ACTIVE, false) && nowMs - p(c).getLong(ReminderKeys.SET_AT, 0L) in 0 until ACTIVE_MAX_MS
  fun lastSetDay(c: Context): String? = p(c).getString(ReminderKeys.LAST_SET_DAY, null)
  fun lastPostedDay(c: Context): String? = p(c).getString(ReminderKeys.LAST_POSTED_DAY, null)
  fun notePosted(c: Context, day: String) { p(c).edit().putString(ReminderKeys.LAST_POSTED_DAY, day).apply() }

  /** A set started or ended on this phone: the day counts as "had a set" from the start. */
  fun noteSet(c: Context, active: Boolean, day: String, nowMs: Long) {
    p(c).edit().putBoolean(ReminderKeys.SET_ACTIVE, active).putLong(ReminderKeys.SET_AT, nowMs).putString(ReminderKeys.LAST_SET_DAY, day).apply()
  }

  const val ACTIVE_MAX_MS = 6L * 3_600_000L

  /** The person pressed "לכבות את התזכורת" on the notification: off now, and the app is told when it next looks. */
  fun turnOffFromNotification(c: Context) {
    p(c).edit().putBoolean(ReminderKeys.ENABLED, false).putBoolean(ReminderKeys.TURNED_OFF, true).apply()
  }

  /** True once, after the notification's own button turned it off. */
  fun takeTurnedOff(c: Context): Boolean {
    val was = p(c).getBoolean(ReminderKeys.TURNED_OFF, false)
    if (was) p(c).edit().putBoolean(ReminderKeys.TURNED_OFF, false).apply()
    return was
  }
}

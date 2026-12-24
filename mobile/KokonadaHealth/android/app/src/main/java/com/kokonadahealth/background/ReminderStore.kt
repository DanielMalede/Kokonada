package com.kokonadahealth.background

import android.content.Context

/**
 * What the reminder needs to run with no app and no JS: the setting, the slot, the words and the facts about the
 * day (a set today, a set now, the day it last posted). Plain preferences in the app's own storage: none of it is
 * secret or health data (no value, no state word, no track), and a sign-out or a withdrawal clears the setting and the words
 * ([disable]). The words are the JS catalog's (the native side adds none); only the app name comes from resources.
 */
object ReminderStore {
  private const val PREFS = "kokonada.reminder"

  data class Words(val title: String, val body: String, val off: String)

  private fun p(c: Context) = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  fun cfg(c: Context): ReminderCfg = p(c).let { ReminderCfg(it.getBoolean("enabled", false), it.getString("slot", null)) }

  fun words(c: Context): Words? = p(c).let { s ->
    val title = s.getString("title", null) ?: return null
    val body = s.getString("body", null) ?: return null
    val off = s.getString("off", null) ?: return null
    Words(title, body, off)
  }

  fun appLockOn(c: Context): Boolean = p(c).getBoolean("appLockOn", false)

  fun configure(c: Context, enabled: Boolean, slot: String?, appLockOn: Boolean, words: Words?) {
    p(c).edit().apply {
      putBoolean("enabled", enabled && ReminderPlan.hourOf(slot) != null && words != null)
      putString("slot", slot)
      putBoolean("appLockOn", appLockOn)
      if (words != null) { putString("title", words.title); putString("body", words.body); putString("off", words.off) }
    }.apply()
  }

  /** A sign-out, a withdrawal, a deletion or another phone: no setting, no words, nothing scheduled (the day facts stay: no value in them). */
  fun disable(c: Context) {
    p(c).edit().remove("enabled").remove("slot").remove("appLockOn").remove("title").remove("body").remove("off").apply()
  }

  /** A set is on now. A mark older than [ACTIVE_MAX_MS] is a set the app died in the middle of: it no longer counts. */
  fun setActive(c: Context, nowMs: Long): Boolean =
    p(c).getBoolean("setActive", false) && nowMs - p(c).getLong("setAt", 0L) in 0 until ACTIVE_MAX_MS
  fun lastSetDay(c: Context): String? = p(c).getString("lastSetDay", null)
  fun lastPostedDay(c: Context): String? = p(c).getString("lastPostedDay", null)
  fun notePosted(c: Context, day: String) { p(c).edit().putString("lastPostedDay", day).apply() }

  /** A set started or ended on this phone: the day counts as "had a set" from the start. */
  fun noteSet(c: Context, active: Boolean, day: String, nowMs: Long) {
    p(c).edit().putBoolean("setActive", active).putLong("setAt", nowMs).putString("lastSetDay", day).apply()
  }

  const val ACTIVE_MAX_MS = 6L * 3_600_000L

  /** The person pressed "לכבות את התזכורת" on the notification: off now, and the app is told when it next looks. */
  fun turnOffFromNotification(c: Context) {
    p(c).edit().putBoolean("enabled", false).putBoolean("turnedOff", true).apply()
  }

  /** True once, after the notification's own button turned it off. */
  fun takeTurnedOff(c: Context): Boolean {
    val was = p(c).getBoolean("turnedOff", false)
    if (was) p(c).edit().putBoolean("turnedOff", false).apply()
    return was
  }
}

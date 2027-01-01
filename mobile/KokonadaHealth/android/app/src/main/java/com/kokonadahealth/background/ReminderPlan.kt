package com.kokonadahealth.background

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

/** What JS configured: the setting and the time of day. The texts live in [ReminderStore]. */
data class ReminderCfg(val enabled: Boolean, val slot: String?)

sealed interface ReminderDecision {
  /** Not enabled (or an unknown slot): post nothing and schedule nothing more. */
  data object Off : ReminderDecision
  /** Post it now, then schedule the next one. */
  data object Post : ReminderDecision
  /** Post nothing now (a set, a set today, one already today, or not within the slot's window): schedule the next. */
  data object Next : ReminderDecision
}

/**
 * The reminder "רגע לעצור?" (spec, "ההתראות"): off by default, at most once a day, around morning, midday or
 * evening, inexact (WorkManager's delay: no exact alarm, no alarm permission), not during a set nor on a day that
 * already had a set. It posts only inside the slot's window, so a timezone change, a reboot or a doze delay can
 * make it late by hours at most and never post at the wrong time of day: past the window it waits for tomorrow.
 */
object ReminderPlan {
  const val WINDOW_MS = 4L * 3_600_000L

  fun hourOf(slot: String?): Int? = when (slot) {
    "morning" -> 9
    "midday" -> 13
    "evening" -> 20
    else -> null
  }

  fun dayKey(nowMs: Long, zone: ZoneId): String = LocalDate.ofInstant(Instant.ofEpochMilli(nowMs), zone).toString()

  /** The next time of day the slot names, strictly after `nowMs` (today if it has not come, else tomorrow). */
  fun nextTarget(nowMs: Long, zone: ZoneId, slot: String?): Long {
    val hour = hourOf(slot) ?: return nowMs + 24L * 3_600_000L
    val now = ZonedDateTime.ofInstant(Instant.ofEpochMilli(nowMs), zone)
    var target = now.toLocalDate().atTime(hour, 0).atZone(zone)
    if (!target.toInstant().isAfter(now.toInstant())) target = now.toLocalDate().plusDays(1).atTime(hour, 0).atZone(zone)
    return target.toInstant().toEpochMilli()
  }

  fun delayMs(nowMs: Long, zone: ZoneId, slot: String?): Long = maxOf(1L, nextTarget(nowMs, zone, slot) - nowMs)

  fun decide(nowMs: Long, zone: ZoneId, cfg: ReminderCfg, setActive: Boolean, lastSetDay: String?, lastPostedDay: String?): ReminderDecision {
    val hour = hourOf(cfg.slot)
    if (!cfg.enabled || hour == null) return ReminderDecision.Off
    val now = ZonedDateTime.ofInstant(Instant.ofEpochMilli(nowMs), zone)
    val start = now.toLocalDate().atTime(hour, 0).atZone(zone).toInstant().toEpochMilli()
    if (nowMs < start || nowMs >= start + WINDOW_MS) return ReminderDecision.Next
    val today = now.toLocalDate().toString()
    if (setActive || lastSetDay == today || lastPostedDay == today) return ReminderDecision.Next
    return ReminderDecision.Post
  }
}

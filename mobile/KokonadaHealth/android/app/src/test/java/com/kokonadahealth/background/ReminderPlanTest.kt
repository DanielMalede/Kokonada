package com.kokonadahealth.background

import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The reminder "רגע לעצור?" (spec: off by default, at most once a day, around morning, midday or evening, inexact,
 * not during a set nor on a day that already had a set). The decision and the next time are pure; WorkManager only
 * carries them.
 */
class ReminderPlanTest {
  private val tlv = ZoneId.of("Asia/Jerusalem")
  private val ny = ZoneId.of("America/New_York")
  private fun at(zone: ZoneId, y: Int, mo: Int, d: Int, h: Int, mi: Int = 0) = ZonedDateTime.of(y, mo, d, h, mi, 0, 0, zone).toInstant().toEpochMilli()
  private val on = ReminderCfg(enabled = true, slot = "evening")
  private fun decide(now: Long, cfg: ReminderCfg = on, zone: ZoneId = tlv, setActive: Boolean = false, lastSetDay: String? = null, lastPostedDay: String? = null) =
    ReminderPlan.decide(now, zone, cfg, setActive, lastSetDay, lastPostedDay)

  @Test fun theThreeSlotsAreMorningMiddayEvening() {
    assertEquals(9, ReminderPlan.hourOf("morning"))
    assertEquals(13, ReminderPlan.hourOf("midday"))
    assertEquals(20, ReminderPlan.hourOf("evening"))
    assertNull(ReminderPlan.hourOf("night"))
    assertNull(ReminderPlan.hourOf(null))
  }

  @Test fun off_neverPosts_andSchedulesNothing() {
    assertEquals(ReminderDecision.Off, decide(at(tlv, 2026, 12, 23, 20, 5), on.copy(enabled = false)))
    assertEquals(ReminderDecision.Off, decide(at(tlv, 2026, 12, 23, 20, 5), on.copy(slot = "night")))
  }

  @Test fun inItsWindow_withNoSetToday_posts() {
    assertEquals(ReminderDecision.Post, decide(at(tlv, 2026, 12, 23, 20, 7)))
    assertEquals(ReminderDecision.Post, decide(at(tlv, 2026, 12, 23, 23, 30)))
  }

  @Test fun notDuringASet() {
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 23, 20, 7), setActive = true))
  }

  @Test fun notOnADayThatAlreadyHadASet() {
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 23, 20, 7), lastSetDay = "2026-12-23"))
    assertEquals(ReminderDecision.Post, decide(at(tlv, 2026, 12, 23, 20, 7), lastSetDay = "2026-12-22"))
  }

  @Test fun atMostOncePerDay() {
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 23, 20, 7), lastPostedDay = "2026-12-23"))
  }

  @Test fun outsideItsWindow_neverPosts_soATimezoneChangeOrAnEarlyWakeCannotPostAtTheWrongHour() {
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 23, 14, 0)))
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 24, 1, 0)))
    // a phone flown to New York: 20:00 in Tel Aviv is 13:00 there
    assertEquals(ReminderDecision.Next, decide(at(tlv, 2026, 12, 23, 20, 5), zone = ny))
  }

  @Test fun nextTarget_isTodayWhenTheSlotHasNotCome_elseTomorrow() {
    assertEquals(at(tlv, 2026, 12, 23, 20), ReminderPlan.nextTarget(at(tlv, 2026, 12, 23, 9, 0), tlv, "evening"))
    assertEquals(at(tlv, 2026, 12, 24, 20), ReminderPlan.nextTarget(at(tlv, 2026, 12, 23, 20, 0), tlv, "evening"))
    assertEquals(at(tlv, 2026, 12, 24, 9), ReminderPlan.nextTarget(at(tlv, 2026, 12, 23, 21, 0), tlv, "morning"))
  }

  @Test fun nextTarget_followsTheClockOnAShortOrLongDay() {
    // the spring clock change in New York (2026-03-08): 09:00 stays 09:00 on the wall
    assertEquals(at(ny, 2026, 3, 8, 9), ReminderPlan.nextTarget(at(ny, 2026, 3, 7, 10, 0), ny, "morning"))
  }

  @Test fun delayNeverNegative_andNeverMoreThanOneDayAndABit() {
    val now = at(tlv, 2026, 12, 23, 20, 0)
    val d = ReminderPlan.delayMs(now, tlv, "evening")
    assertTrue(d > 0 && d <= 25L * 3_600_000L)
  }

  @Test fun dayKeyIsTheLocalDate() {
    assertEquals("2026-12-23", ReminderPlan.dayKey(at(tlv, 2026, 12, 23, 23, 59), tlv))
    assertEquals("2026-12-24", ReminderPlan.dayKey(at(tlv, 2026, 12, 24, 0, 1), tlv))
  }
}

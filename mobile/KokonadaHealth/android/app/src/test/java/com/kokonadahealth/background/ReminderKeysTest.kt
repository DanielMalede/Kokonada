package com.kokonadahealth.background

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * SP-7: a sign-out forgets everything the reminder's preferences hold, the last set's day and the last day it posted
 * included, so one account's activity cannot shift the next one's reminder. [ReminderStore.forgetAll] removes every
 * key in [ReminderKeys.ALL]; these pin that the list is whole and that the store reaches its preferences only through it.
 */
class ReminderKeysTest {
  @Test fun theListHoldsTheSettingTheWordsAndEveryDayFact() {
    val all = ReminderKeys.ALL.toSet()
    assertEquals(ReminderKeys.ALL.size, all.size)
    for (k in listOf("enabled", "slot", "title", "body", "off", "appLockOn")) assertTrue("$k not forgotten", k in all)
    for (k in listOf("setActive", "setAt", "lastSetDay", "lastPostedDay", "turnedOff")) assertTrue("$k not forgotten", k in all)
  }

  @Test fun theStoreNamesNoKeyOutsideTheList() {
    // The Gradle unit-test working directory is the app module.
    val text = File("src/main/java/com/kokonadahealth/background/ReminderStore.kt").readText()
    val literal = Regex("\\b(get|put|remove|contains)\\w*\\(\\s*\"")
    assertTrue("a preference key is spelled as a string in ReminderStore.kt", !literal.containsMatchIn(text))
    val used = Regex("""ReminderKeys\.([A-Z_]+)""").findAll(text).map { it.groupValues[1] }.toSet() - "ALL"
    assertEquals(
      "every key the store touches is in ALL",
      used.map { ReminderKeys::class.java.getField(it).get(null) as String }.toSet() - ReminderKeys.ALL.toSet(),
      emptySet<String>(),
    )
  }
}

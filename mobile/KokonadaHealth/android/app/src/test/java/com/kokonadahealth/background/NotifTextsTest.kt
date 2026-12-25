package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** NotifTexts arrive from JS as a map (ReadableMap.toHashMap()); a missing or non-string key refuses the whole set. */
class NotifTextsTest {
  private val full: Map<String, Any?> = mapOf(
    "title" to "t", "idle" to "i", "locked" to "סט פעיל.", "stop" to "s", "accept" to "a", "keep" to "k",
    "offer" to mapOf("softer" to "o1", "livelier" to "o2", "slower_rise" to "o3"),
    "lastOffer" to "l", "afterAccept" to mapOf("next" to "n", "after_next" to "an"), "expired" to "e",
    "continues" to "c", "open" to "o",
  )

  @Test fun parsesTheContractShape() {
    val t = NotifTexts.from(full)!!
    assertEquals("סט פעיל.", t.locked)
    assertEquals("o3", t.offer["slower_rise"])
    assertEquals("an", t.afterAccept["after_next"])
    assertNull(t.matchBody)
  }

  @Test fun theOptionalMatchBodyLabelIsRead() {
    assertEquals("m", NotifTexts.from(full + ("matchBody" to "m"))!!.matchBody)
  }

  @Test fun theTitleTheOpenLabelAndTheContinuesLineAreRequired() {
    val t = NotifTexts.from(full)!!
    assertEquals("t", t.title)
    assertEquals("o", t.open)
    assertEquals("c", t.continues)
    for (key in listOf("title", "open", "continues")) assertNull(key, NotifTexts.from(full - key))
  }

  @Test fun theStartOfferLabelsAreOptional() {
    val t = NotifTexts.from(full)!!
    assertNull(t.acceptStart)
    assertNull(t.keepStart)
    val s = NotifTexts.from(full + ("acceptStart" to "as") + ("keepStart" to "ks"))!!
    assertEquals("as", s.acceptStart)
    assertEquals("ks", s.keepStart)
  }

  @Test fun aMissingKeyRefusesTheSet() {
    for (key in full.keys) assertNull(key, NotifTexts.from(full - key))
  }

  @Test fun aNonStringValueRefusesTheSet() {
    assertNull(NotifTexts.from(full + ("locked" to 3)))
    assertNull(NotifTexts.from(full + ("offer" to mapOf("softer" to "o1"))))
  }
}

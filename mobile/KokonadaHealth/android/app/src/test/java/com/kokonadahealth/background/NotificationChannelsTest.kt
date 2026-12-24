package com.kokonadahealth.background

import android.app.NotificationManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-01: channel kokonada.bg_tuning is IMPORTANCE_DEFAULT (a "silent" LOW channel hides from many lock screens and
 * collapses its actions), with no sound and no vibration; three more channels exist, all silent. No vibration
 * anywhere (owner).
 */
class NotificationChannelsTest {
  @Test fun theFourChannels() {
    assertEquals(
      listOf("kokonada.bg_tuning", "kokonada.reminder", "kokonada.set_ready", "kokonada.request_done"),
      NotificationChannels.SPECS.map { it.id },
    )
  }

  @Test fun bgTuningIsDefaultImportance() {
    assertEquals(NotificationManager.IMPORTANCE_DEFAULT, NotificationChannels.SPECS.first { it.id == NotificationChannels.BG_TUNING }.importance)
  }

  @Test fun theShortKeysJsUsesNameTheFourChannels() {
    assertEquals("kokonada.reminder", NotificationChannels.idOf("reminder"))
    assertEquals("kokonada.request_done", NotificationChannels.idOf("request_done"))
    assertNull(NotificationChannels.idOf("kokonada.reminder"))
    assertNull(NotificationChannels.idOf("anything_else"))
  }

  @Test fun theNamesJsSendsAreKeptByChannel_andOnlyTheKnownNonBlankOnes() {
    val names = NotificationChannels.namesFrom(mapOf(
      "bg_tuning" to "התראה קבועה", "reminder" to "תזכורת", "set_ready" to "הסט מוכן", "request_done" to "בקשה הושלמה",
      "rogue" to "x", "bad" to 3,
    ))
    assertEquals(
      mapOf(
        "kokonada.bg_tuning" to "התראה קבועה", "kokonada.reminder" to "תזכורת",
        "kokonada.set_ready" to "הסט מוכן", "kokonada.request_done" to "בקשה הושלמה",
      ),
      names,
    )
    assertEquals(emptyMap<String, String>(), NotificationChannels.namesFrom(mapOf("reminder" to "  ", "set_ready" to 1)))
  }

  @Test fun aChannelTurnedOffInThePhoneSettingsIsBlocked_aMissingOneIsNot() {
    assertTrue(NotificationChannels.isBlocked(NotificationManager.IMPORTANCE_NONE))
    assertFalse(NotificationChannels.isBlocked(NotificationManager.IMPORTANCE_DEFAULT))
    assertFalse(NotificationChannels.isBlocked(NotificationManager.IMPORTANCE_LOW))
    assertFalse(NotificationChannels.isBlocked(null))
  }

  @Test fun everyChannelIsSilent_andNeverVibrates() {
    for (spec in NotificationChannels.SPECS) {
      assertFalse(spec.id, spec.sound)
      assertFalse(spec.id, spec.vibration)
    }
  }
}

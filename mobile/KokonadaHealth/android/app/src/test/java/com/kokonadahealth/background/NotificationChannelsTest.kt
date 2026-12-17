package com.kokonadahealth.background

import android.app.NotificationManager
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

  @Test fun everyChannelIsSilent_andNeverVibrates() {
    for (spec in NotificationChannels.SPECS) {
      assertFalse(spec.id, spec.sound)
      assertFalse(spec.id, spec.vibration)
    }
  }
}

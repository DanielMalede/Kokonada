package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The tap target of a notification: three words, anything else opens nothing (a spoofed intent cannot steer the app). */
class LaunchTargetTest {
  @Test fun theThreeWordsPass() {
    assertEquals("session", LaunchTarget.parse("session"))
    assertEquals("playing", LaunchTarget.parse("playing"))
    assertEquals("genesis", LaunchTarget.parse("genesis"))
  }

  @Test fun anythingElseIsDropped() {
    assertNull(LaunchTarget.parse(null))
    assertNull(LaunchTarget.parse(""))
    assertNull(LaunchTarget.parse("Playing"))
    assertNull(LaunchTarget.parse("kokonada://settings"))
    assertNull(LaunchTarget.parse("session "))
    assertNull(LaunchTarget.parse("Genesis"))
  }

  @Test fun theExtraIsCalledOpen() {
    assertEquals("open", LaunchTarget.EXTRA)
  }
}

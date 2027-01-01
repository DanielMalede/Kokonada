package com.kokonadahealth.security

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-03 (security F3): FLAG_SECURE while a sensitive screen is shown; with Kokonada lock on, API 33+ turns the
 * recents screenshot off, and API 26–32 keeps FLAG_SECURE for the whole session (minSdk 26).
 */
class SecurePolicyTest {
  @Test fun aSensitiveScreen_isSecure_onEveryApi() {
    for (sdk in 26..36) assertTrue(SecurePolicy.flagSecure(screenSecure = true, recentsHidden = false, sdk = sdk))
  }

  @Test fun nothingOn_isNotSecure() {
    for (sdk in 26..36) {
      assertFalse(SecurePolicy.flagSecure(false, false, sdk))
      assertTrue(SecurePolicy.recentsScreenshotEnabled(false, sdk))
    }
  }

  @Test fun lockOn_belowApi33_isFlagSecureForTheWholeSession() {
    for (sdk in 26..32) {
      assertTrue(SecurePolicy.flagSecure(false, recentsHidden = true, sdk = sdk))
      assertTrue(SecurePolicy.recentsScreenshotEnabled(true, sdk)) // the API does not exist there
    }
  }

  @Test fun lockOn_fromApi33_turnsTheRecentsScreenshotOff_withoutFlagSecure() {
    for (sdk in 33..36) {
      assertFalse(SecurePolicy.flagSecure(false, recentsHidden = true, sdk = sdk))
      assertFalse(SecurePolicy.recentsScreenshotEnabled(true, sdk))
    }
  }

  @Test fun theStateCombinesBothSwitches_andRemembersThemForARecreatedActivity() {
    val s = SecureState()
    s.screenSecure = true
    s.recentsHidden = true
    assertEquals(SecureWindow(flagSecure = true, recentsScreenshotEnabled = false), s.window(34))
    s.screenSecure = false
    assertEquals(SecureWindow(flagSecure = false, recentsScreenshotEnabled = false), s.window(34))
    assertEquals(SecureWindow(flagSecure = true, recentsScreenshotEnabled = true), s.window(30))
  }
}

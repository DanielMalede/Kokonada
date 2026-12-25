package com.kokonadahealth.background

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** "A request that waited for a connection is complete": only after the server confirmed, only when wanted, only with the app away. */
class RequestDoneNoticeTest {
  @Test fun postsAfterTheServerConfirmed() {
    assertTrue(RequestDoneNotice.shouldPost("done", enabled = true, appVisible = false))
    assertTrue(RequestDoneNotice.shouldPost("not_found", enabled = true, appVisible = false))
  }

  @Test fun neverBeforeTheServerConfirmed() {
    assertFalse(RequestDoneNotice.shouldPost("needs_sign_in", enabled = true, appVisible = false))
    assertFalse(RequestDoneNotice.shouldPost("retry", enabled = true, appVisible = false))
    assertFalse(RequestDoneNotice.shouldPost("", enabled = true, appVisible = false))
  }

  @Test fun neverWhenTheSettingIsOff() {
    assertFalse(RequestDoneNotice.shouldPost("done", enabled = false, appVisible = false))
  }

  @Test fun neverWhileTheAppIsOnScreen() {
    assertFalse(RequestDoneNotice.shouldPost("done", enabled = true, appVisible = true))
  }
}

package com.kokonadahealth.outbox

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The API base the native layer sends tokens to (security review of #381, F4): https, or http in a debug build only. */
class ApiBasePolicyTest {
  @Test fun https_isAllowedInEveryBuild() {
    assertTrue(ApiBasePolicy.allowed("https://api.example.com", debug = false))
    assertTrue(ApiBasePolicy.allowed("https://api.example.com/", debug = true))
  }

  @Test fun http_isAllowedOnlyInADebugBuild() {
    assertFalse(ApiBasePolicy.allowed("http://10.0.2.2:3000", debug = false))
    assertTrue(ApiBasePolicy.allowed("http://10.0.2.2:3000", debug = true))
  }

  @Test fun anythingElse_isRefused() {
    for (u in listOf("", "ftp://x", "https://", "javascript:alert(1)", "HTTPS//x", "file:///data", "https:///nohost")) {
      assertFalse(u, ApiBasePolicy.allowed(u, debug = true))
    }
  }
}

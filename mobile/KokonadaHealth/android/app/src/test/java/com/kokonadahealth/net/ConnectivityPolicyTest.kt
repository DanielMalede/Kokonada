package com.kokonadahealth.net

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Online means Android validated a network that offers the internet; nothing less. */
class ConnectivityPolicyTest {
  @Test fun onlyAValidatedNetworkThatOffersTheInternetIsOnline() {
    assertTrue(ConnectivityPolicy.online(offersInternet = true, validated = true))
    assertFalse(ConnectivityPolicy.online(offersInternet = true, validated = false)) // a sign-in page, or a dead uplink
    assertFalse(ConnectivityPolicy.online(offersInternet = false, validated = true))
    assertFalse(ConnectivityPolicy.online(offersInternet = false, validated = false))
  }

  @Test fun losingTheDefaultNetworkIsOffline_unlessAnotherAlreadyTookOver() {
    assertFalse(ConnectivityPolicy.afterLost(lostIsStillDefault = true, defaultOnlineNow = true))
    assertFalse(ConnectivityPolicy.afterLost(lostIsStillDefault = true, defaultOnlineNow = false))
    assertTrue(ConnectivityPolicy.afterLost(lostIsStillDefault = false, defaultOnlineNow = true))
    assertFalse(ConnectivityPolicy.afterLost(lostIsStillDefault = false, defaultOnlineNow = false))
  }

  @Test fun aCaptivePortalIsAndroidsOwnFlagOnANetworkItHasNotValidated() {
    assertTrue(ConnectivityPolicy.captive(flagged = true, validated = false)) // a sign-in page: Android found one
    assertFalse(ConnectivityPolicy.captive(flagged = true, validated = true)) // the person signed in: the flag outlives the page
    assertFalse(ConnectivityPolicy.captive(flagged = false, validated = false)) // a dead uplink is not a portal
    assertFalse(ConnectivityPolicy.captive(flagged = false, validated = true))
  }
}

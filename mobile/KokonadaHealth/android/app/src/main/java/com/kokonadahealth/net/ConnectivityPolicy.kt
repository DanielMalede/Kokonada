package com.kokonadahealth.net

/**
 * Whether the phone has a connection worth calling one. Android's own verdict: the network offers the internet AND
 * Android has validated it (it reached its check server), so a Wi-Fi with a sign-in page, or a network that is up but
 * leads nowhere, counts as no connection. A network Android has not finished checking is "no connection" for the
 * moment and the change is told when the check ends. Nothing about the network (name, address, type) is read.
 */
object ConnectivityPolicy {
  fun online(offersInternet: Boolean, validated: Boolean): Boolean = offersInternet && validated

  /**
   * A network was lost. While it is still the phone's default network (or none is) the phone is offline; when
   * another network has already taken over (Wi-Fi to mobile data), the answer is that one's, never "offline".
   */
  fun afterLost(lostIsStillDefault: Boolean, defaultOnlineNow: Boolean): Boolean = if (lostIsStillDefault) false else defaultOnlineNow
}

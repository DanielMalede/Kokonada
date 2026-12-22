package com.kokonadahealth.security

data class SecureWindow(val flagSecure: Boolean, val recentsScreenshotEnabled: Boolean)

/**
 * N-03 (security F3). FLAG_SECURE while a sensitive screen is shown (the moment sheet, the body screen, the
 * vault, export, the consent record). With Kokonada lock on, the recents thumbnail must not show the app: API
 * 33+ has setRecentsScreenshotEnabled(false); API 26–32 has nothing narrower, so FLAG_SECURE stays on for the
 * whole session there.
 */
object SecurePolicy {
  private const val TIRAMISU = 33

  fun flagSecure(screenSecure: Boolean, recentsHidden: Boolean, sdk: Int): Boolean =
    screenSecure || (recentsHidden && sdk < TIRAMISU)

  fun recentsScreenshotEnabled(recentsHidden: Boolean, sdk: Int): Boolean = !(recentsHidden && sdk >= TIRAMISU)
}

/** The two switches JS sets, kept for the process so a recreated activity gets them back (MainActivity.onCreate). */
class SecureState {
  @Volatile var screenSecure: Boolean = false
  @Volatile var recentsHidden: Boolean = false

  fun window(sdk: Int) = SecureWindow(
    SecurePolicy.flagSecure(screenSecure, recentsHidden, sdk),
    SecurePolicy.recentsScreenshotEnabled(recentsHidden, sdk),
  )

  companion object {
    val process = SecureState()
  }
}

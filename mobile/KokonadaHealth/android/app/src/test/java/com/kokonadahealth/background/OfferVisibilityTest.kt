package com.kokonadahealth.background

import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * ADR-0022 §3, N-01 "Shown": an offer counts as shown on the notification or the lock screen only when it was
 * posted on an enabled, unblocked channel while the screen is interactive, the service running, offers not
 * stopped and Kokonada lock off. Each condition off, alone, means not shown.
 */
class OfferVisibilityTest {
  private val all = VisibilityInput(
    notificationsEnabled = true, channelBlocked = false, interactive = true, keyguardLocked = false,
    serviceRunning = true, offersStopped = false, appLockOn = false,
  )

  @Test fun everyConditionMet_unlocked_isShownOnTheNotification() {
    assertEquals(Visibility.Shown(Surface.NOTIF), OfferVisibility.decide(all))
  }

  @Test fun keyguardLocked_isShownOnTheLockScreen() {
    assertEquals(Visibility.Shown(Surface.LOCK), OfferVisibility.decide(all.copy(keyguardLocked = true)))
  }

  @Test fun notificationsDisabled_isNeverShown() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(notificationsEnabled = false)))
  }

  @Test fun channelBlocked_isNeverShown() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(channelBlocked = true)))
  }

  @Test fun serviceNotRunning_isNeverShown() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(serviceRunning = false)))
  }

  @Test fun offersStopped_isNeverShown() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(offersStopped = true)))
  }

  @Test fun appLockOn_isNeverShown_evenWithTheScreenOn() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(appLockOn = true)))
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(appLockOn = true, interactive = false)))
  }

  @Test fun screenOff_waitsForTheScreen_andNeverCountsYet() {
    assertEquals(Visibility.WaitForScreen, OfferVisibility.decide(all.copy(interactive = false)))
    assertEquals(Visibility.WaitForScreen, OfferVisibility.decide(all.copy(interactive = false, keyguardLocked = true)))
  }

  @Test fun screenOff_butAnotherConditionOff_isNever_notWait() {
    assertEquals(Visibility.Never, OfferVisibility.decide(all.copy(interactive = false, channelBlocked = true)))
  }

  @Test fun surfacesUseTheWireNames() {
    assertEquals("notif", Surface.NOTIF.wire)
    assertEquals("lock", Surface.LOCK.wire)
  }
}

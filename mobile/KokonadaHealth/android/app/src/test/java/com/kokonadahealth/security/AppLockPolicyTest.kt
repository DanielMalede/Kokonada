package com.kokonadahealth.security

import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE
import androidx.biometric.BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
import androidx.biometric.BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE
import androidx.biometric.BiometricManager.BIOMETRIC_ERROR_UNSUPPORTED
import androidx.biometric.BiometricManager.BIOMETRIC_SUCCESS
import androidx.biometric.BiometricPrompt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-04 (spec r10, security F3, developer F20): API 30+ asks BIOMETRIC_STRONG | DEVICE_CREDENTIAL; API 26–29
 * BIOMETRIC_WEAK | DEVICE_CREDENTIAL, or the keyguard confirm intent where the prompt rejects the pair. A
 * missing device lock is 'no_device_lock'; nothing ever reads as 'ok' without a lock the user can answer.
 */
class AppLockPolicyTest {
  @Test fun authenticators_byApi() {
    for (sdk in 30..36) assertEquals(BIOMETRIC_STRONG or DEVICE_CREDENTIAL, AppLockPolicy.authenticators(sdk))
    for (sdk in 26..29) assertEquals(BIOMETRIC_WEAK or DEVICE_CREDENTIAL, AppLockPolicy.authenticators(sdk))
  }

  @Test fun canAuthenticate_mapping() {
    assertEquals("ok", AppLockPolicy.canAuthenticate(BIOMETRIC_SUCCESS, deviceSecure = true, sdk = 34))
    assertEquals("no_device_lock", AppLockPolicy.canAuthenticate(BIOMETRIC_SUCCESS, deviceSecure = false, sdk = 34))
    assertEquals("no_device_lock", AppLockPolicy.canAuthenticate(BIOMETRIC_ERROR_NONE_ENROLLED, deviceSecure = false, sdk = 34))
    assertEquals("none_enrolled", AppLockPolicy.canAuthenticate(BIOMETRIC_ERROR_NONE_ENROLLED, deviceSecure = true, sdk = 34))
    assertEquals("unsupported", AppLockPolicy.canAuthenticate(BIOMETRIC_ERROR_NO_HARDWARE, deviceSecure = true, sdk = 34))
    assertEquals("unsupported", AppLockPolicy.canAuthenticate(BIOMETRIC_ERROR_UNSUPPORTED, deviceSecure = true, sdk = 31))
  }

  @Test fun below30_withADeviceLock_theKeyguardFallbackMakesItOk() {
    for (code in listOf(BIOMETRIC_ERROR_UNSUPPORTED, BIOMETRIC_ERROR_HW_UNAVAILABLE, BIOMETRIC_ERROR_NONE_ENROLLED, BIOMETRIC_ERROR_NO_HARDWARE)) {
      assertEquals("ok", AppLockPolicy.canAuthenticate(code, deviceSecure = true, sdk = 28))
      assertTrue(AppLockPolicy.useKeyguardFallback(code, deviceSecure = true, sdk = 28))
      assertEquals("no_device_lock", AppLockPolicy.canAuthenticate(code, deviceSecure = false, sdk = 28))
    }
    assertFalse(AppLockPolicy.useKeyguardFallback(BIOMETRIC_SUCCESS, deviceSecure = true, sdk = 28))
    assertFalse(AppLockPolicy.useKeyguardFallback(BIOMETRIC_ERROR_UNSUPPORTED, deviceSecure = true, sdk = 30))
  }

  @Test fun promptErrors_areCancelOnlyForTheUsersOwnCancel() {
    assertEquals("cancel", AppLockPolicy.promptError(BiometricPrompt.ERROR_USER_CANCELED))
    assertEquals("cancel", AppLockPolicy.promptError(BiometricPrompt.ERROR_NEGATIVE_BUTTON))
    assertEquals("cancel", AppLockPolicy.promptError(BiometricPrompt.ERROR_CANCELED))
    assertEquals("error", AppLockPolicy.promptError(BiometricPrompt.ERROR_LOCKOUT))
    assertEquals("error", AppLockPolicy.promptError(BiometricPrompt.ERROR_HW_UNAVAILABLE))
  }

  @Test fun deviceLockRemoved_onlyOnTheTransitionFromSecureToNot() {
    assertTrue(AppLockPolicy.deviceLockRemoved(wasSecure = true, nowSecure = false))
    assertFalse(AppLockPolicy.deviceLockRemoved(wasSecure = false, nowSecure = false))
    assertFalse(AppLockPolicy.deviceLockRemoved(wasSecure = true, nowSecure = true))
    assertFalse(AppLockPolicy.deviceLockRemoved(wasSecure = null, nowSecure = false))
  }

  // RA-10: the phone's lock removed while the process was dead (or before the first resume) must still be seen.
  // The last-known state is persisted, so a cold start compares with it.
  private class Memory { var value: Boolean? = null }

  @Test fun deviceLockRemoved_isSeenOnAColdStart_throughTheStoredState() {
    val m = Memory()
    val first = DeviceLockWatch({ m.value }, { m.value = it })
    assertFalse(first.observe(nowSecure = true)) // first ever resume: nothing to compare with
    // the process dies; the user removes the screen lock; a new process starts
    val cold = DeviceLockWatch({ m.value }, { m.value = it })
    assertTrue(cold.observe(nowSecure = false))
    assertFalse(cold.observe(nowSecure = false)) // reported once
  }

  // RA-22: a removal seen by an observation is reported by THAT observation only; the next one finds the stored
  // state already updated and says nothing. So whoever observes (the module does on pause as well as on resume)
  // must act on the answer: the watch never hands the same removal out twice.
  @Test fun aRemovalSeenOnThePause_isNotSeenAgainOnTheResume() {
    val m = Memory().also { it.value = true }
    val watch = DeviceLockWatch({ m.value }, { m.value = it })
    assertTrue(watch.observe(nowSecure = false)) // the pause saw the lock gone
    assertFalse(watch.observe(nowSecure = false)) // the resume has nothing left to report
  }

  @Test fun deviceLockStillThere_onAColdStart_isQuiet() {
    val m = Memory().also { it.value = true }
    assertFalse(DeviceLockWatch({ m.value }, { m.value = it }).observe(nowSecure = true))
  }

  @Test fun neverSeenSecure_neverReportsRemoved() {
    val m = Memory()
    assertFalse(DeviceLockWatch({ m.value }, { m.value = it }).observe(nowSecure = false))
  }
}

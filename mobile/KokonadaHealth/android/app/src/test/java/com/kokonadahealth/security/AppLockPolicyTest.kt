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
}

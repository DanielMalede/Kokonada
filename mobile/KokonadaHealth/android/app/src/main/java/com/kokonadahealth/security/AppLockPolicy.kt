package com.kokonadahealth.security

import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_WEAK
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED
import androidx.biometric.BiometricManager.BIOMETRIC_SUCCESS
import androidx.biometric.BiometricPrompt

/**
 * N-04 (spec r10, security F3, developer F20). API 30+: BIOMETRIC_STRONG | DEVICE_CREDENTIAL. API 26–29:
 * BIOMETRIC_WEAK | DEVICE_CREDENTIAL, and where the prompt rejects that pair, the keyguard confirm intent
 * (KeyguardManager.createConfirmDeviceCredentialIntent). Without a device lock nothing can answer the prompt,
 * so it is 'no_device_lock', never 'ok'.
 */
object AppLockPolicy {
  private const val R = 30

  fun authenticators(sdk: Int): Int =
    if (sdk >= R) BIOMETRIC_STRONG or DEVICE_CREDENTIAL else BIOMETRIC_WEAK or DEVICE_CREDENTIAL

  fun useKeyguardFallback(code: Int, deviceSecure: Boolean, sdk: Int): Boolean =
    sdk < R && deviceSecure && code != BIOMETRIC_SUCCESS

  fun canAuthenticate(code: Int, deviceSecure: Boolean, sdk: Int): String = when {
    !deviceSecure -> "no_device_lock"
    code == BIOMETRIC_SUCCESS -> "ok"
    useKeyguardFallback(code, deviceSecure, sdk) -> "ok"
    code == BIOMETRIC_ERROR_NONE_ENROLLED -> "none_enrolled"
    else -> "unsupported"
  }

  fun promptError(errorCode: Int): String = when (errorCode) {
    BiometricPrompt.ERROR_USER_CANCELED, BiometricPrompt.ERROR_NEGATIVE_BUTTON, BiometricPrompt.ERROR_CANCELED -> "cancel"
    else -> "error"
  }

  /** The phone's screen lock was removed since we last looked: Kokonada lock turns off (N-04 event). */
  fun deviceLockRemoved(wasSecure: Boolean?, nowSecure: Boolean): Boolean = wasSecure == true && !nowSecure
}

/**
 * The device-lock watch with its last-known state kept across process deaths (RA-10): a lock removed while the
 * process was dead is seen on the first resume of the next one, not lost with an in-memory field. [load] and
 * [save] are SharedPreferences on the phone.
 */
class DeviceLockWatch(private val load: () -> Boolean?, private val save: (Boolean) -> Unit) {
  /** True when the phone's lock was removed since the last observation (this process's or an earlier one's). */
  fun observe(nowSecure: Boolean): Boolean {
    val removed = AppLockPolicy.deviceLockRemoved(load(), nowSecure)
    save(nowSecure)
    return removed
  }
}

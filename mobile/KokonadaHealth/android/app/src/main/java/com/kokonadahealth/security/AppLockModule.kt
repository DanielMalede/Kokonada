package com.kokonadahealth.security

import android.app.Activity
import android.app.KeyguardManager
import android.content.Intent
import android.os.Build
import android.os.SystemClock
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.fragment.app.FragmentActivity
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.UiThreadUtil
import com.kokonadahealth.background.NativeEvents

/**
 * N-04 for JS ("KokonadaAppLock", src/native/appLock.ts). BiometricPrompt with the authenticators AppLockPolicy
 * picks; on API 26–29 where the prompt rejects the pair, the keyguard confirm intent. With DEVICE_CREDENTIAL
 * allowed the prompt shows no negative button (the platform forbids one), so `texts.cancel` is not shown: the
 * user cancels with Back. Nothing answers 'ok' unless the user did.
 */
class AppLockModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
  private var pending: Promise? = null
  // RA-10: kept in SharedPreferences, so a lock removed while the process was dead is seen at the first resume.
  private val prefs by lazy { ctx.getSharedPreferences("kokonada.applock", android.content.Context.MODE_PRIVATE) }
  // SP-1: "the lock is on", one plain boolean in its own file (no backup); a native constant, so JS has it in the first frame.
  private val flagPrefs by lazy { ctx.getSharedPreferences("kokonada.applock_flag", android.content.Context.MODE_PRIVATE) }
  private val flag = AppLockFlag(
    load = { if (flagPrefs.contains(KEY_FLAG)) flagPrefs.getBoolean(KEY_FLAG, false) else null },
    save = { flagPrefs.edit().putBoolean(KEY_FLAG, it).apply() },
  )
  private val watch = DeviceLockWatch(
    load = { if (prefs.contains(KEY_SECURE)) prefs.getBoolean(KEY_SECURE, false) else null },
    save = { prefs.edit().putBoolean(KEY_SECURE, it).apply() },
  )

  private val results = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_KEYGUARD) return
      settle(if (resultCode == Activity.RESULT_OK) "ok" else "cancel")
    }
  }

  init {
    ctx.addActivityEventListener(results)
    ctx.addLifecycleEventListener(this)
    NativeEvents.attach(ctx)
  }

  override fun getName() = NAME

  override fun getConstants(): Map<String, Any?> = mapOf("flagAtStart" to flag.atStart())

  /** SP-1: the state lane writes it whenever the lock is turned on or off, and clears it with a sign-out. */
  @ReactMethod
  fun setFlag(on: Boolean, promise: Promise) {
    flag.set(on)
    promise.resolve(null)
  }

  private fun keyguard() = ctx.getSystemService(KeyguardManager::class.java)
  private fun deviceSecure() = keyguard()?.isDeviceSecure == true
  private fun code() = BiometricManager.from(ctx).canAuthenticate(AppLockPolicy.authenticators(Build.VERSION.SDK_INT))

  @ReactMethod
  fun canAuthenticate(promise: Promise) {
    promise.resolve(AppLockPolicy.canAuthenticate(code(), deviceSecure(), Build.VERSION.SDK_INT))
  }

  @ReactMethod
  fun authenticate(texts: ReadableMap, promise: Promise) {
    val title = texts.getString("title") ?: ""
    val activity = ctx.currentActivity as? FragmentActivity ?: return promise.resolve("error")
    if (!deviceSecure()) return promise.resolve("error")
    if (pending != null) return promise.resolve("error")
    pending = promise
    val sdk = Build.VERSION.SDK_INT
    val code = code()
    UiThreadUtil.runOnUiThread {
      if (AppLockPolicy.useKeyguardFallback(code, true, sdk)) {
        @Suppress("DEPRECATION")
        val intent = keyguard()?.createConfirmDeviceCredentialIntent(title, null)
        @Suppress("DEPRECATION")
        if (intent == null) settle("error") else activity.startActivityForResult(intent, REQ_KEYGUARD)
        return@runOnUiThread
      }
      val info = BiometricPrompt.PromptInfo.Builder()
        .setTitle(title)
        .setAllowedAuthenticators(AppLockPolicy.authenticators(sdk))
        .setConfirmationRequired(false)
        .build()
      val prompt = BiometricPrompt(activity, ContextCompat.getMainExecutor(ctx), object : BiometricPrompt.AuthenticationCallback() {
        override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) = settle("ok")
        override fun onAuthenticationError(errorCode: Int, errString: CharSequence) = settle(AppLockPolicy.promptError(errorCode))
        // A failed attempt (wrong finger) keeps the prompt open; it is not an answer.
        override fun onAuthenticationFailed() {}
      })
      try { prompt.authenticate(info) } catch (e: RuntimeException) { settle("error") }
    }
  }

  private fun settle(answer: String) {
    val p = pending ?: return
    pending = null
    p.resolve(answer)
  }

  /** The lock timer clock: it keeps counting in deep sleep and ignores the wall clock. */
  @ReactMethod(isBlockingSynchronousMethod = true)
  fun elapsedRealtime(): Double = SystemClock.elapsedRealtime().toDouble()

  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  // RA-22: the watch reports a removal once, to whichever observation sees it; the pause must say so as well.
  private fun observeDeviceLock() {
    if (watch.observe(deviceSecure())) NativeEvents.emit("deviceLockRemoved", emptyMap())
  }

  override fun onHostResume() { observeDeviceLock() }
  override fun onHostPause() { observeDeviceLock() }
  override fun onHostDestroy() {}

  override fun invalidate() {
    ctx.removeActivityEventListener(results)
    ctx.removeLifecycleEventListener(this)
    settle("error")
    super.invalidate()
  }

  companion object {
    const val NAME = "KokonadaAppLock"
    private const val REQ_KEYGUARD = 0x4b4c
    private const val KEY_SECURE = "deviceSecure"
    private const val KEY_FLAG = "on"
  }
}

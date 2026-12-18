package com.kokonadahealth.security

import android.app.Activity
import android.os.Build
import android.view.WindowManager
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

/** N-03 for JS ("KokonadaSecure", src/native/secure.ts). The rule is SecurePolicy's; the state outlives the activity. */
class SecureModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = NAME

  @ReactMethod
  fun setSecure(on: Boolean) {
    SecureState.process.screenSecure = on
    UiThreadUtil.runOnUiThread { apply(ctx.currentActivity) }
  }

  @ReactMethod
  fun setRecentsHidden(on: Boolean) {
    SecureState.process.recentsHidden = on
    UiThreadUtil.runOnUiThread { apply(ctx.currentActivity) }
  }

  companion object {
    const val NAME = "KokonadaSecure"

    /** Applies the process state to an activity's window. MainActivity calls it on create, so a recreated window is covered. */
    fun apply(activity: Activity?) {
      val a = activity ?: return
      val w = SecureState.process.window(Build.VERSION.SDK_INT)
      if (w.flagSecure) a.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else a.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
      if (Build.VERSION.SDK_INT >= 33) a.setRecentsScreenshotEnabled(w.recentsScreenshotEnabled)
    }
  }
}

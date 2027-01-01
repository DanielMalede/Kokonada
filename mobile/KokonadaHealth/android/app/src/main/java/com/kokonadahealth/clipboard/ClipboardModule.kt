package com.kokonadahealth.clipboard

import android.content.ClipData
import android.content.ClipboardManager
import android.os.Build
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * "KokonadaClipboard" (src/native/clipboard.ts, MB-787): puts plain text on the clipboard when the person pressed "copy".
 * Write only: nothing here reads the clipboard or listens to it. The texts hold no identifier, so the clip is not marked
 * sensitive; one that could must be (ClipDescription.EXTRA_IS_SENSITIVE).
 */
class ClipboardModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = NAME

  /** "shown": Android 13 and up confirms the copy on the screen by itself; "copied": it does not. */
  @ReactMethod
  fun copyText(text: String, promise: Promise) {
    val clipboard = ctx.getSystemService(ClipboardManager::class.java)
      ?: return promise.reject("unsupported", "no clipboard service")
    try {
      clipboard.setPrimaryClip(ClipData.newPlainText("Kokonada", text))
    } catch (e: RuntimeException) {
      return promise.reject("failed", "not copied")
    }
    promise.resolve(if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) "shown" else "copied")
  }

  companion object { const val NAME = "KokonadaClipboard" }
}

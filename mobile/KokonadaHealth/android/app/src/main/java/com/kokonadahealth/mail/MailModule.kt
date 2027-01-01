package com.kokonadahealth.mail

import android.content.Intent
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * "KokonadaMail" (src/native/mail.ts, N-14): opens the inbox of the phone's own mail app, as its icon does, for the person who
 * waits for a code. Nothing is handed to it. The manifest's one intent query (MAIN, APP_EMAIL) lets the app see that one exists.
 */
class MailModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = NAME

  private fun inbox(): Intent =
    Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_EMAIL).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

  @ReactMethod
  fun inboxAvailable(promise: Promise) = promise.resolve(inbox().resolveActivity(ctx.packageManager) != null)

  /** False: no mail app took it. */
  @ReactMethod
  fun openInbox(promise: Promise) {
    val opened = try {
      ctx.startActivity(inbox())
      true
    } catch (e: RuntimeException) { // ActivityNotFoundException, SecurityException
      false
    }
    promise.resolve(opened)
  }

  companion object { const val NAME = "KokonadaMail" }
}

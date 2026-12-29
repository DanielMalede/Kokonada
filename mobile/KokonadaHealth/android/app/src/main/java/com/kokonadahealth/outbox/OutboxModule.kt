package com.kokonadahealth.outbox

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.kokonadahealth.BuildConfig
import com.kokonadahealth.background.NativeEvents

/**
 * N-02 for JS ("KokonadaOutbox", src/native/outbox.ts). The erase token is stored here, encrypted, and never
 * handed back to JS. A sign-out (by the user or remote) never clears a queued withdrawal or its token (spec r19);
 * it clears the signed-in marker ([setSignedIn]), which account_delete needs (security review of #381, F1).
 */
class OutboxModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  init { NativeEvents.attach(ctx) }

  override fun getName() = NAME

  /** The API base the worker sends to (BACKEND_URL). https only; plain http only in a debug build. */
  @ReactMethod
  fun configure(apiBase: String, promise: Promise) {
    if (ApiBasePolicy.allowed(apiBase, BuildConfig.DEBUG)) Outbox.setApiBase(ctx, apiBase)
    promise.resolve(null)
  }

  @ReactMethod
  fun enqueue(map: ReadableMap, promise: Promise) {
    val item = OutboxItem.fromMap(map.toHashMap()) ?: return promise.resolve(refused())
    val intake = OutboxIntake(Outbox.store(ctx), installedAtMs = {
      runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).firstInstallTime }.getOrDefault(Long.MAX_VALUE)
    }, nowMs = System::currentTimeMillis)
    try {
      if (!intake.enqueue(item)) return promise.resolve(refused())
      Outbox.schedule(ctx, item.accountId)
      promise.resolve(Arguments.createMap().apply { putBoolean("queued", true) })
    } catch (e: Exception) {
      promise.resolve(refused())
    }
  }

  /** A fresh token re-arms an account whose items waited for a sign-in. */
  @ReactMethod
  fun setEraseToken(accountId: String, token: String, expiresAt: String, promise: Promise) {
    // RA-8: a store failure resolves like the facade's fallback, never a rejection nobody reads.
    try {
      val store = Outbox.store(ctx)
      store.setToken(accountId, token, expiresAt)
      store.setAllStates(accountId, OutboxState.QUEUED)
      if (store.items(accountId).isNotEmpty()) Outbox.schedule(ctx, accountId)
      promise.resolve(null)
    } catch (e: Exception) {
      promise.resolve(null)
    }
  }

  /** When the account's erase token ends, or null while this phone holds none. The token itself is never handed back. */
  @ReactMethod
  fun eraseTokenExpiry(accountId: String, promise: Promise) {
    promise.resolve(try { Outbox.store(ctx).token(accountId)?.expiresAt?.ifEmpty { null } } catch (e: Exception) { null })
  }

  /** F1: the account the app is signed in as; null on every sign-out (the user's or remote). */
  @ReactMethod
  fun setSignedIn(accountId: String?, promise: Promise) {
    try {
      Outbox.store(ctx).setSignedIn(accountId?.ifEmpty { null })
    } catch (e: Exception) {
      // RA-8: resolve as the facade's fallback does
    }
    promise.resolve(null)
  }

  /** F6: forget the account's erase token (and marker); false, nothing deleted, while anything of it is queued. */
  @ReactMethod
  fun forgetAccount(accountId: String, promise: Promise) {
    promise.resolve(try { Outbox.store(ctx).forgetAccount(accountId) } catch (e: Exception) { false }) // RA-8
  }

  /** MB-716: true only when this account's queued deletion was still waiting and is now gone from the queue; a failure is false. */
  @ReactMethod
  fun cancel(accountId: String, id: String, promise: Promise) {
    promise.resolve(try { Outbox.store(ctx).cancel(accountId, id) } catch (e: Exception) { false })
  }

  /** MB-744: whether the server confirmed this deletion to the worker, also while the app was closed. */
  @ReactMethod
  fun deletionConfirmed(accountId: String, id: String, promise: Promise) {
    promise.resolve(try { Outbox.store(ctx).deletionConfirmed(accountId, id) } catch (e: Exception) { false })
  }

  /** F3: one account's items; without an account, none. */
  @ReactMethod
  fun list(accountId: String?, promise: Promise) {
    val out = Arguments.createArray()
    try {
      for (item in Outbox.store(ctx).listFor(accountId)) out.pushMap(toWritable(item.toMap()))
    } catch (e: Exception) {
      return promise.reject("OUTBOX_UNREAD", "the queue could not be read") // MB-860: not an empty queue; the facade answers every rejection (RA-8)
    }
    promise.resolve(out)
  }

  /**
   * RA-17, MB-432: the signed-in account's unreadable reports (its id, or `*`) made while no React instance could hear the
   * event, each handed over once; none while signed out. JS calls it when it attaches, and after each outboxUnreadable event.
   */
  @ReactMethod
  fun takeUnreadable(promise: Promise) {
    val out = Arguments.createArray()
    try {
      for (id in Outbox.store(ctx).takeUnreadable()) out.pushString(id)
    } catch (e: Exception) {
      return promise.resolve(Arguments.createArray()) // RA-8: the facade's fallback is []
    }
    promise.resolve(out)
  }

  @ReactMethod fun addListener(@Suppress("UNUSED_PARAMETER") eventName: String) {}
  @ReactMethod fun removeListeners(@Suppress("UNUSED_PARAMETER") count: Double) {}

  private fun refused() = Arguments.createMap().apply { putBoolean("queued", false); putString("reason", "not_allowed") }

  private fun toWritable(m: Map<String, Any>): WritableMap = Arguments.createMap().apply {
    for ((k, v) in m) when (v) {
      is Boolean -> putBoolean(k, v)
      else -> putString(k, v.toString())
    }
  }

  companion object { const val NAME = "KokonadaOutbox" }
}

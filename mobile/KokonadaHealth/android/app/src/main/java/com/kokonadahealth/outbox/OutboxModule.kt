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
 * handed back to JS. A sign-out (by the user or remote) never clears a queued withdrawal or its token (spec r19).
 */
class OutboxModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  init { NativeEvents.attach(ctx) }

  override fun getName() = NAME

  /** The API base the worker sends to (BACKEND_URL). https only; plain http only in a debug build. */
  @ReactMethod
  fun configure(apiBase: String, promise: Promise) {
    if (apiBase.startsWith("https://") || (BuildConfig.DEBUG && apiBase.startsWith("http://"))) Outbox.setApiBase(ctx, apiBase)
    promise.resolve(null)
  }

  @ReactMethod
  fun enqueue(map: ReadableMap, promise: Promise) {
    val item = OutboxItem.fromMap(map.toHashMap()) ?: return promise.resolve(refused())
    val store = Outbox.store(ctx)
    if (item.kind == OutboxKind.ACCOUNT_DELETE) {
      val installedAt = runCatching { ctx.packageManager.getPackageInfo(ctx.packageName, 0).firstInstallTime }.getOrDefault(Long.MAX_VALUE)
      if (!OutboxPolicy.mayQueueAccountDelete(installedAt, System.currentTimeMillis(), store.token(item.accountId) != null)) {
        return promise.resolve(refused())
      }
    }
    try {
      store.add(item)
      Outbox.schedule(ctx, item.accountId)
      promise.resolve(Arguments.createMap().apply { putBoolean("queued", true) })
    } catch (e: Exception) {
      promise.resolve(refused())
    }
  }

  /** A fresh token re-arms an account whose items waited for a sign-in. */
  @ReactMethod
  fun setEraseToken(accountId: String, token: String, expiresAt: String, promise: Promise) {
    val store = Outbox.store(ctx)
    store.setToken(accountId, token, expiresAt)
    store.setAllStates(accountId, OutboxState.QUEUED)
    if (store.items(accountId).isNotEmpty()) Outbox.schedule(ctx, accountId)
    promise.resolve(null)
  }

  @ReactMethod
  fun list(accountId: String?, promise: Promise) {
    val store = Outbox.store(ctx)
    val accounts = if (accountId != null) listOf(accountId) else store.accounts().toList()
    val out = Arguments.createArray()
    for (acc in accounts) for (item in store.items(acc)) out.pushMap(toWritable(item.toMap()))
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

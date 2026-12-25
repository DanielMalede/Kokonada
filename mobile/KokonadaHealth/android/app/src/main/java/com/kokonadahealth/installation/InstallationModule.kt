package com.kokonadahealth.installation

import android.os.Build
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * N-10 for JS ("KokonadaInstallation", src/native/installation.ts). The private key never reaches JS; a phone whose key
 * store fails answers null, never an error text. Nothing here is logged.
 */
class InstallationModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val worker = Executors.newSingleThreadExecutor()
  private val installation by lazy { Installation(KeystoreVault(ctx)) }

  override fun getName() = NAME

  /** { installationId, publicKey, model, sig } over the server's nonce for one purpose and account, or null. */
  @ReactMethod
  fun sign(purpose: String, account: String, nonce: String, promise: Promise) = work(promise) {
    val s = installation.sign(purpose, account, nonce)
    Arguments.createMap().apply {
      putString("installationId", s.installationId)
      putString("publicKey", s.publicKey)
      putString("model", Installation.modelName(Build.MODEL))
      putString("sig", s.sig)
    }
  }

  /** The id of this installation, or null while it has none. */
  @ReactMethod
  fun installationId(promise: Promise) = work(promise) { installation.id() }

  /** A key store call can take a second (StrongBox), so it never runs on the caller's thread. */
  private fun work(promise: Promise, run: () -> Any?) {
    try {
      worker.execute { promise.resolve(try { run() } catch (e: Exception) { null }) }
    } catch (e: RejectedExecutionException) {
      promise.resolve(null)
    }
  }

  override fun invalidate() {
    worker.shutdown()
    super.invalidate()
  }

  companion object { const val NAME = "KokonadaInstallation" }
}

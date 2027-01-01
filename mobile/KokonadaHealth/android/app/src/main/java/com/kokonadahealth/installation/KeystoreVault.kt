package com.kokonadahealth.installation

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.PrivateKey
import java.security.UnrecoverableKeyException
import java.security.spec.ECGenParameterSpec

/**
 * AndroidKeyStore: the private key is made inside it and cannot leave it. In StrongBox when the phone has one. No screen
 * lock is asked for, because a sign-in and the offline withdrawal must work on a phone without one.
 */
class KeystoreVault(ctx: Context) : InstallationVault {
  override val strongBox = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
    ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)

  private fun store() = KeyStore.getInstance(STORE).apply { load(null) }

  override fun aliases(): List<String> = store().aliases().toList()

  override fun open(alias: String): KeyPair? {
    val ks = store()
    val key = try { ks.getKey(alias, null) as? PrivateKey } catch (e: UnrecoverableKeyException) { null }
    val public = ks.getCertificate(alias)?.publicKey
    return if (key != null && public != null) KeyPair(public, key) else null
  }

  override fun create(alias: String, strongBox: Boolean): KeyPair {
    val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_SIGN)
      .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
      .setDigests(KeyProperties.DIGEST_SHA256)
    if (strongBox && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) spec.setIsStrongBoxBacked(true)
    return KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, STORE).apply { initialize(spec.build()) }.generateKeyPair()
  }

  override fun delete(alias: String) = store().deleteEntry(alias)

  private companion object { const val STORE = "AndroidKeyStore" }
}

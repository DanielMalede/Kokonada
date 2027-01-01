package com.kokonadahealth.installation

import java.security.GeneralSecurityException
import java.security.KeyPair
import java.security.ProviderException
import java.security.Signature
import java.util.Base64
import java.util.UUID

/** Where the installation key lives: AndroidKeyStore on the phone ([KeystoreVault]), software keys in the JVM tests. */
interface InstallationVault {
  val strongBox: Boolean

  fun aliases(): List<String>

  /** The entry's keys, or null when its key can never be used again. A store that fails for now throws. */
  fun open(alias: String): KeyPair?

  fun create(alias: String, strongBox: Boolean): KeyPair

  fun delete(alias: String)
}

/** What the server checks (backend/app/services/auth/devices.js): SPKI DER and a DER ECDSA signature, both in plain base64. */
class Signed(val installationId: String, val publicKey: String, val sig: String)

/**
 * This installation's id and its key (http.md `Installation`, data-model.md D-11). The id is part of the key's own name in
 * the key store, so the two are made, kept and lost together: an id can never be sent with another key, which the server
 * would refuse. Both outlive a sign-out; clearing the app's data or removing the app ends both. Nothing here is logged.
 */
class Installation(
  private val vault: InstallationVault,
  private val newId: () -> String = { UUID.randomUUID().toString() },
) {
  /** Signs [message] with ECDSA P-256 over SHA-256, making the key at the first call. */
  @Throws(GeneralSecurityException::class)
  fun sign(purpose: String, account: String, nonce: String): Signed {
    val text = message(purpose, account, nonce)
    return synchronized(LOCK) {
      val held = held()
      if (held != null) signed(held.first, held.second, text) else fresh(text)
    }
  }

  /** The id, or null while this phone has none; it makes nothing. */
  fun id(): String? = synchronized(LOCK) { held()?.first }

  private fun ours() = vault.aliases().filter { it.startsWith(ALIAS_PREFIX) }

  private fun held(): Pair<String, KeyPair>? = ours().sorted().firstNotNullOfOrNull { alias ->
    val id = alias.removePrefix(ALIAS_PREFIX)
    if (UUID_TEXT.matches(id)) vault.open(alias)?.let { id to it } else null
  }

  /** The first signature proves the new key, so a StrongBox that makes a key it cannot use falls back as well. */
  private fun fresh(text: String): Signed {
    ours().forEach(vault::delete)
    val id = newId()
    val alias = ALIAS_PREFIX + id
    if (vault.strongBox) {
      try {
        return signed(id, vault.create(alias, strongBox = true), text)
      } catch (e: GeneralSecurityException) {
        vault.delete(alias)
      } catch (e: ProviderException) {
        vault.delete(alias)
      }
    }
    return signed(id, vault.create(alias, strongBox = false), text)
  }

  private fun signed(id: String, keys: KeyPair, text: String): Signed {
    val sig = Signature.getInstance("SHA256withECDSA").run {
      initSign(keys.private)
      update(text.toByteArray(Charsets.UTF_8))
      sign()
    }
    val b64 = Base64.getEncoder()
    return Signed(id, b64.encodeToString(keys.public.encoded), b64.encodeToString(sig))
  }

  companion object {
    const val ALIAS_PREFIX = "kokonada.installation.v1."

    /** The server refuses a longer nonce or model name. */
    private const val MAX_NONCE = 256
    private const val MAX_MODEL = 64

    /** The longest is `password:` and an address of 254 characters. */
    private const val MAX_ACCOUNT = 320
    private val PURPOSES = setOf("sign_in", "erase_token", "sign_out_others", "google_link")
    private val UUID_TEXT = Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")
    private val LOCK = Any()

    /**
     * What is signed, the same text as devices.js `signedText`: the server's nonce with what it is for and for which
     * account, so a signature is of no use for another account or purpose, and this key signs nothing but this form.
     */
    fun message(purpose: String, account: String, nonce: String): String {
      require(purpose in PURPOSES) { "not a purpose" }
      require(account.length in 1..MAX_ACCOUNT && account.none(Char::isISOControl)) { "not an account" }
      require(nonce.length in 1..MAX_NONCE && nonce.none(Char::isISOControl)) { "not a nonce" }
      return "kokonada:installation:v2\n$purpose\n$account\n$nonce"
    }

    fun modelName(model: String?): String = model.orEmpty().trim().take(MAX_MODEL)
  }
}

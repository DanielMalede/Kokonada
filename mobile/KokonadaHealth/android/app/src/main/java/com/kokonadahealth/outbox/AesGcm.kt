package com.kokonadahealth.outbox

import java.security.GeneralSecurityException
import javax.crypto.AEADBadTagException
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * AES-256-GCM for the outbox files: a fresh 12-byte IV per write, stored before the ciphertext, a 128-bit tag.
 * The key comes from [key]: an AndroidKeyStore key on the phone (KeystoreKey), never exported; a software key
 * in the JVM tests. A file that fails its tag, or is too short to hold one, is refused (null), never read as some other
 * queue. Nothing else is "unreadable" (RA-B5): a key store that fails for a moment (it cannot give the key, it is busy)
 * throws, so the caller retries and the file stays where it is; only a wrong tag says the file or the key is really lost.
 */
class AesGcm(private val key: () -> SecretKey) {
  private val random = SecureRandom()

  fun seal(plain: ByteArray, aad: ByteArray): ByteArray {
    val c = Cipher.getInstance(TRANSFORM)
    // AndroidKeyStore keys generate their own IV (randomized encryption is required there); software keys take ours.
    try {
      val iv = ByteArray(IV).also { random.nextBytes(it) }
      c.init(Cipher.ENCRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, iv))
    } catch (_: GeneralSecurityException) {
      c.init(Cipher.ENCRYPT_MODE, key())
    }
    c.updateAAD(aad)
    val body = c.doFinal(plain)
    val iv = c.iv
    require(iv.size == IV) { "unexpected IV size" }
    return iv + body
  }

  /** The plain text, or null for a file that is too short or whose tag fails. Any other failure is thrown, never null. */
  fun open(sealed: ByteArray, aad: ByteArray): ByteArray? {
    if (sealed.size < IV + TAG_BITS / 8) return null
    val c = Cipher.getInstance(TRANSFORM)
    c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(TAG_BITS, sealed.copyOfRange(0, IV)))
    c.updateAAD(aad)
    return try {
      c.doFinal(sealed, IV, sealed.size - IV)
    } catch (_: AEADBadTagException) {
      null
    }
  }

  private companion object {
    const val TRANSFORM = "AES/GCM/NoPadding"
    const val IV = 12
    const val TAG_BITS = 128
  }
}

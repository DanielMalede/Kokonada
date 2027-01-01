package com.kokonadahealth.installation

import java.io.File
import java.security.GeneralSecurityException
import java.security.KeyFactory
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.ProviderException
import java.security.Signature
import java.security.spec.ECGenParameterSpec
import java.security.spec.X509EncodedKeySpec
import java.util.Base64
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

/** H-34, H-51 and D-11: the phone's installation id and key, in the encodings backend/app/services/auth/devices.js reads. */
class InstallationTest {
  /** A key store that keeps real EC keys: what is created stays until it is deleted, as AndroidKeyStore does. */
  private class Vault(override val strongBox: Boolean = false) : InstallationVault {
    val keys = linkedMapOf<String, KeyPair?>()
    val made = mutableListOf<Boolean>()
    var strongBoxFails = false
    var busy = false

    override fun aliases(): List<String> {
      if (busy) throw GeneralSecurityException("busy")
      return keys.keys.toList()
    }

    override fun open(alias: String): KeyPair? = keys[alias]

    override fun create(alias: String, strongBox: Boolean): KeyPair {
      made += strongBox
      if (strongBox && strongBoxFails) throw ProviderException("no StrongBox")
      val pair = KeyPairGenerator.getInstance("EC").apply { initialize(ECGenParameterSpec("secp256r1")) }.generateKeyPair()
      keys[alias] = pair
      return pair
    }

    override fun delete(alias: String) { keys.remove(alias) }
  }

  private val nonce = "eyJuIjoiYWJjIiwiZSI6MTc5OTk5OTk5OX0.c2lnLV8"
  private val account = "google:117"
  private val text = "kokonada:installation:v2\nsign_in\ngoogle:117\n$nonce"
  private val uuid = Regex("[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}")

  // SubjectPublicKeyInfo of an uncompressed point on the named curve prime256v1: this header, then 64 bytes.
  private val spkiHeader = "3059301306072a8648ce3d020106082a8648ce3d03010703420004"

  private fun hexStart(der: ByteArray) = der.take(27).joinToString("") { "%02x".format(it) }

  private fun verifies(s: Signed, text: String): Boolean {
    val key = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(Base64.getDecoder().decode(s.publicKey)))
    return Signature.getInstance("SHA256withECDSA").run {
      initVerify(key)
      update(text.toByteArray(Charsets.UTF_8))
      verify(Base64.getDecoder().decode(s.sig))
    }
  }

  @Test fun signsThePurposeTheAccountAndTheNonce_overAP256KeyAsSpkiDer_inPlainBase64() {
    val s = Installation(Vault()).sign("sign_in", account, nonce)
    assertTrue(uuid.matches(s.installationId))
    assertTrue(verifies(s, text))
    for (other in listOf(nonce, "$text ", text.replace("sign_in", "erase_token"), text.replace(":117", ":118"))) assertFalse(other, verifies(s, other))
    val spki = Base64.getDecoder().decode(s.publicKey)
    assertEquals(spkiHeader, hexStart(spki))
    assertEquals(91, spki.size)
    assertEquals(0x30, Base64.getDecoder().decode(s.sig)[0].toInt()) // a DER sequence, not raw r and s
    for (text in listOf(s.publicKey, s.sig)) assertTrue(text, Regex("[A-Za-z0-9+/]+={0,2}").matches(text))
  }

  @Test fun eachPurposeTheServerKnowsIsSignedAsItself() {
    for (p in listOf("sign_in", "erase_token", "sign_out_others", "google_link")) {
      assertTrue(p, verifies(Installation(Vault()).sign(p, account, nonce), "kokonada:installation:v2\n$p\n$account\n$nonce"))
    }
  }

  @Test fun theSamePhoneKeepsItsIdAndKey_acrossStarts() {
    val vault = Vault()
    val first = Installation(vault).sign("sign_in", account, nonce)
    val later = Installation(vault).sign("sign_in", account, "another")
    assertEquals(first.installationId to first.publicKey, later.installationId to later.publicKey)
    assertEquals(first.installationId, Installation(vault).id())
    assertEquals(1, vault.made.size)
  }

  @Test fun afterAWipe_theIdAndTheKeyAreBothNew() {
    val vault = Vault()
    val first = Installation(vault).sign("sign_in", account, nonce)
    vault.keys.clear()
    assertNull(Installation(vault).id())
    val second = Installation(vault).sign("sign_in", account, nonce)
    assertNotEquals(first.installationId, second.installationId)
    assertNotEquals(first.publicKey, second.publicKey)
  }

  @Test fun anEntryWhoseKeyIsGone_isReplacedWithItsId_neverPairedWithAnotherKey() {
    val vault = Vault()
    val first = Installation(vault).sign("sign_in", account, nonce)
    vault.keys.keys.toList().forEach { vault.keys[it] = null }
    val second = Installation(vault).sign("sign_in", account, nonce)
    assertNotEquals(first.installationId, second.installationId)
    assertEquals(1, vault.keys.size)
  }

  @Test fun aStoreThatCannotBeReadNow_failsAndChangesNothing() {
    val vault = Vault()
    val first = Installation(vault).sign("sign_in", account, nonce)
    vault.busy = true
    assertThrows(GeneralSecurityException::class.java) { Installation(vault).sign("sign_in", account, nonce) }
    vault.busy = false
    assertEquals(first.installationId, Installation(vault).sign("sign_in", account, nonce).installationId)
  }

  @Test fun strongBoxIsUsedWhenThePhoneHasOne_andFallsBackCleanly() {
    val good = Vault(strongBox = true)
    Installation(good).sign("sign_in", account, nonce)
    assertEquals(listOf(true), good.made)
    val bad = Vault(strongBox = true).apply { strongBoxFails = true }
    assertTrue(verifies(Installation(bad).sign("sign_in", account, nonce), text))
    assertEquals(listOf(true, false), bad.made)
    assertEquals(1, bad.keys.size)
  }

  @Test fun otherEntriesOfTheKeyStoreAreNeverTouched() {
    val vault = Vault()
    vault.create("kokonada.outbox.v1", false)
    vault.create(Installation.ALIAS_PREFIX + "not-a-uuid", false)
    assertTrue(uuid.matches(Installation(vault).sign("sign_in", account, nonce).installationId))
    assertTrue("kokonada.outbox.v1" in vault.keys)
  }

  @Test fun onlyAKnownPurposeAnAccountAndANonceAreSigned_andNoPartCanAddALine() {
    val vault = Vault()
    val bad = listOf(
      Triple("sign_in", account, ""), Triple("sign_in", account, "x".repeat(257)), Triple("sign_in", account, "a\nb"),
      Triple("sign_in", "", nonce), Triple("sign_in", "x".repeat(321), nonce), Triple("sign_in", "google:1\n2", nonce),
      Triple("", account, nonce), Triple("delete", account, nonce),
    )
    for ((p, a, n) in bad) assertThrows(IllegalArgumentException::class.java) { Installation(vault).sign(p, a, n) }
    assertEquals(0, vault.made.size)
  }

  @Test fun theModelIsTheVisibleName_atMost64Characters() {
    assertEquals("Pixel 8", Installation.modelName(" Pixel 8 "))
    assertEquals("", Installation.modelName(null))
    assertEquals(64, Installation.modelName("x".repeat(80)).length)
  }

  /** backend/tests/auth.installationNative.test.js checks that the filed signature is over the filed text, and takes it through devices.js. */
  @Test fun theFileTheServersOwnTestReads_hasTheFormatThisClassMakes() {
    val o = JSONObject(File("../../../../backend/tests/fixtures/installation-native.json").readText())
    val fresh = Installation(Vault()).sign("sign_in", account, nonce)
    assertEquals(o.getString("text"), Installation.message(o.getString("purpose"), o.getString("account"), "<nonce>"))
    val filedKey = Base64.getDecoder().decode(o.getString("publicKey"))
    assertEquals(fresh.publicKey.length, o.getString("publicKey").length)
    assertEquals(spkiHeader, hexStart(filedKey))
    KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(filedKey)) // a point on the curve
    assertEquals(0x30, Base64.getDecoder().decode(o.getString("sig"))[0].toInt())
    assertTrue(uuid.matches(o.getString("installationId")))
  }
}

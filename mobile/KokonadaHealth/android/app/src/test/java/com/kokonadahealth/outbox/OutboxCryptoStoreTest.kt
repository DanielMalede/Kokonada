package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-02 store: an AES-GCM file per account under a directory (noBackupFilesDir on the phone; its key lives in
 * AndroidKeyStore there, a software AES key here, the same cipher). Real encryption: the file never holds the
 * plain text, a flipped byte is refused, and one account's file never shows another account's items.
 */
class OutboxCryptoStoreTest {
  private val dir: File = Files.createTempDirectory("outbox").toFile()
  private val key: SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val store = OutboxStore(dir, AesGcm { key })

  @After fun clean() { dir.deleteRecursively() }

  private fun withdraw(acc: String, id: String) = OutboxItem.consentWithdraw(id, acc, "grant-7", "2026-12-17T10:00:00.000Z", "dev-1")
  private fun moment(acc: String, id: String) = OutboxItem.momentDelete(id, acc, "m-$id", true, "2026-12-17T10:00:00.000Z", "dev-1")

  @Test fun roundTrip_perAccount() {
    store.add(moment("acc-A", "1"))
    store.add(withdraw("acc-A", "2"))
    store.add(moment("acc-B", "3"))
    assertEquals(listOf("1", "2"), store.items("acc-A").map { it.id })
    assertEquals(listOf("3"), store.items("acc-B").map { it.id })
    assertEquals(setOf("acc-A", "acc-B"), store.accounts())
  }

  @Test fun addingTheSameIdTwice_keepsOneItem() {
    store.add(moment("acc-A", "1"))
    store.add(moment("acc-A", "1"))
    assertEquals(1, store.items("acc-A").size)
  }

  @Test fun theFileHoldsNoPlainText_andNoAccountIdInItsName() {
    store.add(withdraw("acc-SECRET-ID", "idem-xyz"))
    val files = dir.walkTopDown().filter { it.isFile }.toList()
    assertTrue(files.isNotEmpty())
    for (f in files) {
      assertFalse(f.name.contains("acc-SECRET-ID"))
      val raw = f.readBytes().toString(Charsets.ISO_8859_1)
      assertFalse(raw.contains("idem-xyz"))
      assertFalse(raw.contains("grant-7"))
    }
  }

  @Test fun aTamperedFile_isRefused_neverReadAsAnotherQueue() {
    store.add(withdraw("acc-A", "1"))
    val f = dir.walkTopDown().first { it.isFile && it.name.startsWith("q-") }
    val bytes = f.readBytes()
    bytes[bytes.size - 1] = (bytes[bytes.size - 1].toInt() xor 1).toByte()
    f.writeBytes(bytes)
    assertEquals(emptyList<OutboxItem>(), OutboxStore(dir, AesGcm { key }).items("acc-A"))
  }

  @Test fun removeAndState() {
    store.add(withdraw("acc-A", "1"))
    store.add(moment("acc-A", "2"))
    store.setState("acc-A", "2", OutboxState.NEEDS_SIGN_IN)
    assertEquals(OutboxState.NEEDS_SIGN_IN, store.items("acc-A").first { it.id == "2" }.state)
    store.remove("acc-A", "1")
    assertEquals(listOf("2"), store.items("acc-A").map { it.id })
    store.remove("acc-A", "2")
    assertEquals(emptySet<String>(), store.accounts())
  }

  @Test fun eraseTokens_arePerAccount_encrypted_andSurviveANewStoreInstance() {
    store.setToken("acc-A", "erase.jwt.A", "2027-01-16T00:00:00.000Z")
    val again = OutboxStore(dir, AesGcm { key })
    assertEquals(EraseToken("erase.jwt.A", "2027-01-16T00:00:00.000Z"), again.token("acc-A"))
    assertNull(again.token("acc-B"))
    for (f in dir.walkTopDown().filter { it.isFile }) assertFalse(f.readBytes().toString(Charsets.ISO_8859_1).contains("erase.jwt.A"))
  }

  @Test fun itemsSurviveANewStoreInstance_withEveryField() {
    val item = OutboxItem.momentDelete("9", "acc-A", "m-9", false, "2026-12-17T11:00:00.000Z", "dev-2")
    store.add(item)
    assertEquals(listOf(item), OutboxStore(dir, AesGcm { key }).items("acc-A"))
  }
}

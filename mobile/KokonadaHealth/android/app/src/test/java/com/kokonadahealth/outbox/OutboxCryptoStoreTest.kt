package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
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

  @Test fun aTamperedFile_isRefused_neverReadAsAnotherQueue_andReportedUnreadable() {
    store.setSignedIn("acc-A")
    store.add(withdraw("acc-A", "1"))
    val f = dir.walkTopDown().first { it.isFile && it.name.startsWith("q-") }
    val bytes = f.readBytes()
    bytes[bytes.size - 1] = (bytes[bytes.size - 1].toInt() xor 1).toByte()
    f.writeBytes(bytes)
    val reported = mutableListOf<String>()
    assertEquals(QueueRead.Unreadable, OutboxStore(dir, AesGcm { key }) { reported += it }.queue("acc-A"))
    assertEquals(listOf("acc-A"), reported)
  }

  // Security review of #381, F2: a queue that fails to decrypt (here: the Keystore key replaced after a write) is
  // reported unreadable, never read as empty, and the next write never overwrites it: it is moved aside, intact.
  @Test fun aQueueUnderAnotherKey_isUnreadable_notEmpty_andTheNextAddKeepsTheOldFile() {
    store.add(withdraw("acc-A", "old-withdrawal"))
    val f = dir.listFiles()!!.single { it.name.startsWith("q-") }
    val original = f.readBytes()
    val newKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    val reported = mutableListOf<String>()
    val swapped = OutboxStore(dir, AesGcm { newKey }) { reported += it }
    swapped.setSignedIn("acc-A")

    assertEquals(QueueRead.Unreadable, swapped.queue("acc-A"))
    swapped.add(withdraw("acc-A", "new-withdrawal"))

    val aside = dir.listFiles()!!.filter { it.name.startsWith(f.name + ".unreadable") }
    assertEquals(1, aside.size)
    assertTrue(aside.single().readBytes().contentEquals(original))
    assertEquals(listOf("new-withdrawal"), swapped.items("acc-A").map { it.id })
    // the queue is reported once, when found; the accounts index sealed under the old key is unreadable too (RA-11)
    assertEquals(listOf("acc-A", OutboxStore.INDEX_UNREADABLE), reported)
  }

  @Test fun anAbsentQueue_isEmpty_notUnreadable() {
    val reported = mutableListOf<String>()
    assertEquals(QueueRead.Items(emptyList()), OutboxStore(dir, AesGcm { key }) { reported += it }.queue("acc-none"))
    assertEquals(emptyList<String>(), reported)
  }

  @Test fun anUnreadableToken_isMovedAside_beforeANewTokenIsWritten() {
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z")
    val newKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    val swapped = OutboxStore(dir, AesGcm { newKey })
    swapped.setToken("acc-A", "erase-A2", "2027-02-01T00:00:00.000Z")
    assertEquals(1, dir.listFiles()!!.count { it.name.startsWith("t-") && it.name.contains(".unreadable") })
    assertEquals("erase-A2", swapped.token("acc-A")?.token)
  }

  @Test fun writesReplaceInPlace_andLeaveNoTempFile() {
    store.add(moment("acc-A", "1"))
    store.add(moment("acc-A", "2"))
    store.setToken("acc-A", "t1", "2027-01-01T00:00:00.000Z")
    store.setToken("acc-A", "t2", "2027-01-01T00:00:00.000Z")
    assertEquals(listOf("1", "2"), store.items("acc-A").map { it.id })
    assertEquals("t2", store.token("acc-A")?.token)
    assertTrue(dir.listFiles()!!.none { it.name.endsWith(".tmp") })
  }

  // F3: list needs an account; without one it is empty, never every account's items.
  @Test fun listFor_isOneAccountsItems_andNothingWithoutAnAccount() {
    store.add(moment("acc-A", "1"))
    store.add(moment("acc-B", "2"))
    assertEquals(listOf("2"), store.listFor("acc-B").map { it.id })
    assertTrue(store.listFor("acc-B").none { it.accountId == "acc-A" })
    assertEquals(emptyList<OutboxItem>(), store.listFor(null))
  }

  @Test fun theSignedInMarker_persists_isEncrypted_andIsClearedBySignOut() {
    store.setSignedIn("acc-SECRET-ID")
    assertEquals("acc-SECRET-ID", OutboxStore(dir, AesGcm { key }).signedIn())
    assertTrue(dir.listFiles()!!.none { String(it.readBytes(), Charsets.ISO_8859_1).contains("acc-SECRET-ID") || it.name.contains("acc-SECRET-ID") })
    store.setSignedIn(null)
    assertNull(OutboxStore(dir, AesGcm { key }).signedIn())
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

  // RA-11: an accounts index that fails to decrypt maps no work key back to an account, so the worker would end
  // the work as a success and strand the queue. It is reported (with a sentinel account: the index belongs to no
  // account), and a key that is unknown while its queue file exists is a retry, never a silent success.
  @Test fun anUnreadableAccountsIndex_isReportedWithTheSentinel_andItsQueueIsNotForgotten() {
    store.add(withdraw("acc-A", "1"))
    val k = store.keyOf("acc-A")
    val newKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
    val reported = mutableListOf<String>()
    val reopened = OutboxStore(dir, AesGcm { newKey }) { reported += it }
    reopened.setSignedIn("acc-A")
    assertNull(reopened.accountForKey(k))
    assertEquals(listOf(OutboxStore.INDEX_UNREADABLE), reported)
    assertTrue(reopened.hasQueueFile(k))
    assertEquals(OutboxWork.Target.Unresolved, OutboxWork.target(reopened, k))
  }

  // RA-17: the first reader of an unreadable queue is often WorkManager's cold-start worker, with no React
  // instance to hear an event. The report must outlive that process and reach JS exactly once, when it takes it.
  private fun otherKey(): SecretKey = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()

  @Test fun anUnreadableReport_madeWithNoListener_survivesANewStore_andIsTakenExactlyOnce() {
    store.add(withdraw("acc-A", "1"))
    val newKey = otherKey()
    val noListener = OutboxStore(dir, AesGcm { newKey }) // the default listener drops the event, as NativeEvents does with no React
    assertEquals(QueueRead.Unreadable, noListener.queue("acc-A"))
    // the process dies; a new one starts and JS attaches
    val next = OutboxStore(dir, AesGcm { newKey })
    next.setSignedIn("acc-A")
    assertEquals(listOf("acc-A"), next.takeUnreadable())
    assertEquals(emptyList<String>(), next.takeUnreadable())
    assertEquals(emptyList<String>(), OutboxStore(dir, AesGcm { newKey }).takeUnreadable())
  }

  @Test fun anUnreadableAccountsIndex_isKeptForJsToo_asTheSentinel() {
    store.add(withdraw("acc-A", "1"))
    val newKey = otherKey()
    OutboxStore(dir, AesGcm { newKey }).accountForKey(store.keyOf("acc-A"))
    OutboxStore(dir, AesGcm { newKey }).setSignedIn("acc-A")
    assertEquals(listOf(OutboxStore.INDEX_UNREADABLE), OutboxStore(dir, AesGcm { newKey }).takeUnreadable())
  }

  // MB-432: the auditor's case. B's session never hears of A's queue, and A's report is still there for A.
  @Test fun takeUnreadable_handsOnlyTheSignedInAccountsReport_andKeepsTheOthers() {
    store.add(withdraw("acc-A", "1"))
    store.add(withdraw("acc-B", "2"))
    val newKey = otherKey()
    val heard = mutableListOf<String>()
    val swapped = OutboxStore(dir, AesGcm { newKey }) { heard += it }
    swapped.setSignedIn("acc-B")
    swapped.queue("acc-B")
    swapped.queue("acc-A")
    assertEquals(listOf("acc-B"), heard)
    assertEquals(listOf("acc-B"), OutboxStore(dir, AesGcm { newKey }).takeUnreadable())
    assertEquals(emptyList<String>(), swapped.takeUnreadable())
    swapped.setSignedIn("acc-A") // told when A is back, as JS looked before
    assertEquals(listOf("acc-B", "acc-A"), heard)
    assertEquals(listOf("acc-A"), swapped.takeUnreadable())
  }

  @Test fun signedOut_nothingIsToldOrTaken_andTheReportWaits() {
    store.add(withdraw("acc-A", "1"))
    val newKey = otherKey()
    val heard = mutableListOf<String>()
    val swapped = OutboxStore(dir, AesGcm { newKey }) { heard += it }
    swapped.queue("acc-A")
    swapped.accounts() // the index under the old key: its own report, for whoever signs in next
    assertEquals(emptyList<String>(), swapped.takeUnreadable())
    assertEquals(emptyList<String>(), heard)
    swapped.setSignedIn("acc-A")
    assertEquals(listOf(OutboxStore.INDEX_UNREADABLE, "acc-A"), swapped.takeUnreadable())
  }

  @Test fun forgettingAnAccount_dropsItsReports_andNoOthers() {
    store.add(withdraw("acc-A", "1"))
    store.add(withdraw("acc-B", "2"))
    val newKey = otherKey()
    val swapped = OutboxStore(dir, AesGcm { newKey })
    swapped.queue("acc-A")
    swapped.queue("acc-B")
    assertTrue(swapped.forgetAccount("acc-A")) // its queue was moved aside: nothing of it is queued
    swapped.setSignedIn("acc-A")
    assertEquals(emptyList<String>(), swapped.takeUnreadable())
    swapped.setSignedIn("acc-B")
    assertEquals(listOf("acc-B"), swapped.takeUnreadable())
  }

  @Test fun reports_madeAfterATake_arriveWithTheNextTake() {
    store.add(withdraw("acc-A", "1"))
    store.add(withdraw("acc-B", "2"))
    val newKey = otherKey()
    val swapped = OutboxStore(dir, AesGcm { newKey })
    swapped.setSignedIn("acc-A")
    swapped.queue("acc-A")
    assertEquals(listOf("acc-A"), swapped.takeUnreadable())
    swapped.setSignedIn("acc-B")
    swapped.queue("acc-B")
    assertEquals(listOf("acc-B"), swapped.takeUnreadable())
  }

  @Test fun theReportFile_holdsNoPlainAccountId_andIsNotNamedByIt() {
    store.add(withdraw("acc-SECRET-ID", "1"))
    val swapped = OutboxStore(dir, AesGcm { otherKey() })
    swapped.queue("acc-SECRET-ID")
    val files = dir.listFiles()!!.filter { it.isFile }
    assertTrue(files.none { it.name.contains("SECRET") })
    assertTrue(files.none { String(it.readBytes(), Charsets.ISO_8859_1).contains("acc-SECRET-ID") })
  }

  @Test fun aReportFileThatCannotBeRead_isNotLost_itBecomesTheSentinel() {
    store.add(withdraw("acc-A", "1"))
    val k1 = otherKey()
    OutboxStore(dir, AesGcm { k1 }).queue("acc-A") // reported under k1
    val k2 = otherKey()
    OutboxStore(dir, AesGcm { k2 }).setSignedIn("acc-A")
    assertEquals(listOf(OutboxStore.INDEX_UNREADABLE), OutboxStore(dir, AesGcm { k2 }).takeUnreadable())
  }

  @Test fun nothingUnreadable_nothingToTake() {
    store.setSignedIn("acc-A")
    store.add(withdraw("acc-A", "1"))
    assertEquals(emptyList<String>(), store.takeUnreadable())
  }

  @Test fun theWorkTarget_isTheAccount_orNothing_orUnresolvedWhenAQueueFileExists() {
    store.add(withdraw("acc-A", "1"))
    val k = store.keyOf("acc-A")
    assertEquals(OutboxWork.Target.Account("acc-A"), OutboxWork.target(store, k))
    assertEquals(OutboxWork.Target.Nothing, OutboxWork.target(store, "0000"))
    assertEquals(OutboxWork.Target.Nothing, OutboxWork.target(store, null))
    store.remove("acc-A", "1")
    assertEquals(OutboxWork.Target.Nothing, OutboxWork.target(store, k)) // queue emptied: nothing left to send
  }

  // RA-B5 (T2): a key store that fails for a moment is not a damaged file. Nothing is moved aside, nothing is reported, the
  // call throws (the worker retries), and the queue is whole once the key store is back.
  @Test fun aKeyStoreThatFailsForAMoment_losesNothing() {
    store.add(withdraw("acc-A", "1"))
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z")
    var down = true
    val reported = mutableListOf<String>()
    val s = OutboxStore(dir, AesGcm { if (down) throw java.security.KeyStoreException("busy") else key }) { reported += it }
    assertThrows(java.security.KeyStoreException::class.java) { s.queue("acc-A") }
    assertThrows(java.security.KeyStoreException::class.java) { s.accounts() }
    assertThrows(java.security.KeyStoreException::class.java) { s.token("acc-A") }
    down = false
    assertEquals(listOf("1"), s.items("acc-A").map { it.id })
    assertEquals(setOf("acc-A"), s.accounts())
    assertTrue(dir.listFiles()!!.none { it.name.contains(".unreadable") })
    assertEquals(emptyList<String>(), reported)
    assertEquals(emptyList<String>(), s.takeUnreadable())
  }

  @Test fun aKeyStoreThatFailsWhileWriting_keepsTheOldFile_andThrows() {
    store.add(withdraw("acc-A", "1"))
    val before = dir.listFiles()!!.filter { it.isFile }.associate { it.name to it.readBytes().toList() }
    val s = OutboxStore(dir, AesGcm { throw java.security.UnrecoverableKeyException("gone for now") })
    assertThrows(java.security.UnrecoverableKeyException::class.java) { s.add(withdraw("acc-A", "2")) }
    assertEquals(before, dir.listFiles()!!.filter { it.isFile }.associate { it.name to it.readBytes().toList() })
  }

  @Test fun aWrongTag_andAFileTooShort_areStillUnreadable() {
    val aes = AesGcm { key }
    val sealed = aes.seal("x".toByteArray(), "aad".toByteArray())
    assertNull(aes.open(sealed, "other-aad".toByteArray())) // the tag fails
    assertNull(aes.open(sealed.copyOfRange(0, 12), "aad".toByteArray())) // no room for a tag
    assertNull(aes.open(ByteArray(0), "aad".toByteArray()))
    assertEquals("x", aes.open(sealed, "aad".toByteArray())!!.toString(Charsets.UTF_8))
  }

  // RA-B5: the erase token's file was moved aside with no report at all.
  @Test fun anUnreadableToken_isReported_forTheApp() {
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z")
    val k = otherKey()
    val reported = mutableListOf<String>()
    OutboxStore(dir, AesGcm { k }).setSignedIn("acc-A")
    assertNull(OutboxStore(dir, AesGcm { k }) { reported += it }.token("acc-A"))
    assertEquals(listOf("acc-A"), reported)
    assertTrue(dir.listFiles()!!.any { it.name.startsWith("t-") && it.name.contains(".unreadable") })
    assertEquals(listOf("acc-A"), OutboxStore(dir, AesGcm { k }).takeUnreadable())
  }

  // RA-B13: the bytes are fsynced before the rename; a pin on the source (the disk cannot be asked here), and the plain
  // behaviour: no temp file is left, and the file reads back whole.
  @Test fun aWriteIsSyncedBeforeTheRename_andLeavesNoTempFile() {
    store.add(withdraw("acc-A", "1"))
    assertTrue(dir.listFiles()!!.none { it.name.endsWith(".tmp") })
    val src = File("src/main/java/com/kokonadahealth/outbox/OutboxStore.kt").readText()
    val sync = src.indexOf("out.fd.sync()")
    assertTrue("no fd.sync() in OutboxStore.write", sync > 0)
    assertTrue("the rename must come after the sync", src.indexOf("Files.move(tmp.toPath()") > sync)
  }
}

package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** The security review of #381 (F1, F5, F6) against the real encrypted store and a real local HTTP server. */
class OutboxSecurityTest {
  private val dir: File = Files.createTempDirectory("outbox").toFile()
  private val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val store = OutboxStore(dir, AesGcm { key })
  private val day = 24L * 60 * 60 * 1000
  private val now = 1_800_000_000_000L // 2027-01-15
  private val intake = OutboxIntake(store, installedAtMs = { now - 30 * day }, nowMs = { now })

  @After fun clean() { dir.deleteRecursively() }

  private fun accountDelete(acc: String, id: String) = OutboxItem.accountDelete(id, acc, "2027-01-15T00:00:00.000Z", "dev-1")
  private fun withdraw(acc: String, id: String) = OutboxItem.consentWithdraw(id, acc, "grant-7", "2027-01-15T00:00:00.000Z", "dev-1")

  // F1: the erase token survives a sign-out (spec r19), so it cannot be the "signed in" test for account_delete.
  @Test fun afterSignOut_accountDeleteIsRefused_butTheWithdrawalIsStillQueued() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.setSignedIn("acc-A")
    assertTrue(intake.enqueue(accountDelete("acc-A", "d1")))

    store.setSignedIn(null) // sign-out
    assertFalse(intake.enqueue(accountDelete("acc-A", "d2")))
    assertTrue(intake.enqueue(withdraw("acc-A", "w1")))
    assertNotNull(store.token("acc-A")) // r19: the token stays for the queued withdrawal
    assertEquals(listOf("d1", "w1"), store.items("acc-A").map { it.id })
  }

  @Test fun signedInAsAnotherAccount_refusesThisAccountsDeletion() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.setSignedIn("acc-B")
    assertFalse(intake.enqueue(accountDelete("acc-A", "d1")))
  }

  @Test fun aNewPhone_refusesTheDeletion_evenSignedIn() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.setSignedIn("acc-A")
    assertFalse(OutboxIntake(store, { now - day + 1 }, { now }).enqueue(accountDelete("acc-A", "d1")))
  }

  // F5: WorkManager's unique work name and input data carry the store's hashed key, never the account id.
  @Test fun theWorkSpec_carriesTheHashedKey_neverTheAccountId() {
    val acc = "acc-RAW-ID-42"
    store.add(withdraw(acc, "w1"))
    val spec = OutboxWork.spec(store, acc)
    assertFalse(spec.name.contains(acc))
    assertTrue(spec.input.keys.none { it.contains(acc) } && spec.input.values.none { it.contains(acc) })
    assertEquals(acc, store.accountForKey(spec.input.getValue(OutboxWork.KEY)))
    assertNull(store.accountForKey("not-a-key"))
  }

  // F6: an expired token with nothing left to send is deleted, not kept.
  @Test fun anExpiredTokenWithAnEmptyQueue_leavesNoTokenFile_afterARun() {
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z") // before `now`
    assertEquals(RunResult.DONE, OutboxRunner(store, JdkHttp, { "https://unused.invalid" }, { now }) { _, _, _ -> }.run("acc-A"))
    assertTrue(dir.listFiles()!!.none { it.name.startsWith("t-") })
  }

  @Test fun anExpiredTokenWithItemsWaiting_isKept_untilANewOne() {
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z")
    store.add(withdraw("acc-A", "w1"))
    assertEquals(RunResult.NEEDS_SIGN_IN, OutboxRunner(store, JdkHttp, { "https://unused.invalid" }, { now }) { _, _, _ -> }.run("acc-A"))
    assertEquals(listOf("w1"), store.items("acc-A").map { it.id })
  }

  @Test fun forgetAccount_deletesTheTokenAndTheMarker_onlyWhenNothingIsQueued() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.setSignedIn("acc-A")
    store.add(withdraw("acc-A", "w1"))
    assertFalse(store.forgetAccount("acc-A")) // r19: a queued withdrawal keeps its token
    assertNotNull(store.token("acc-A"))

    store.remove("acc-A", "w1")
    assertTrue(store.forgetAccount("acc-A"))
    assertNull(store.token("acc-A"))
    assertNull(store.signedIn())
    assertTrue(dir.listFiles()!!.none { it.name.startsWith("t-") })
  }
}

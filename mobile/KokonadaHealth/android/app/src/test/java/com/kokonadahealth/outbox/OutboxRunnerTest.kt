package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * N-02 sending, against a real local HTTP server and the real encrypted store: the withdrawal goes before
 * anything else of its account; each item is sent with that account's erase token and its Idempotency-Key;
 * 2xx (or 404 for a deletion) is done and removed; 401 is needs_sign_in; a 5xx or no network is a retry.
 */
class OutboxRunnerTest {
  private val dir: File = Files.createTempDirectory("outbox").toFile()
  private val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val store = OutboxStore(dir, AesGcm { key })
  private val server = TestServer()
  private val sent = mutableListOf<Triple<String, String, String>>()
  private val now = { 1_800_000_000_000L } // 2027-01-15

  @After fun clean() { server.close(); dir.deleteRecursively() }

  private fun runner() = OutboxRunner(store, JdkHttp, { server.base }, now) { id, kind, result -> sent += Triple(id, kind, result) }

  private val withdraw = OutboxItem.consentWithdraw("w1", "acc-A", "grant-7", "2026-12-17T10:00:00.000Z", "dev-1")
  private val moment = OutboxItem.momentDelete("m1", "acc-A", "mom 1", false, "2026-12-17T10:01:00.000Z", "dev-1")
  private val account = OutboxItem.accountDelete("a1", "acc-A", "2026-12-17T10:02:00.000Z", "dev-1")

  @Test fun theWithdrawalGoesFirst_thenTheRestInOrder_eachWithTokenAndIdempotencyKey() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(moment); store.add(account); store.add(withdraw)
    server.reply(200, """{"status":"withdrawn"}""")
    assertEquals(RunResult.DONE, runner().run("acc-A"))

    val reqs = server.requests
    assertEquals(listOf("POST /api/consent/withdraw", "DELETE /api/moments/mom%201?forget=false", "DELETE /api/auth/account"),
      reqs.map { "${it.method} ${it.rawPath}" })
    assertTrue(reqs.all { it.headers["authorization"] == "Bearer erase-A" })
    assertEquals(listOf("w1", "m1", "a1"), reqs.map { it.headers["idempotency-key"] })
    val w = JSONObject(reqs[0].body)
    assertEquals("grant-7", w.getString("grantId"))
    assertEquals("2026-12-17T10:00:00.000Z", w.getString("clientAt"))
    assertEquals("dev-1", w.getString("deviceId"))
    assertEquals("2026-12-17T10:02:00.000Z", JSONObject(reqs[2].body).getString("clientAt"))
    assertEquals(emptyList<OutboxItem>(), store.items("acc-A"))
    assertEquals(listOf(Triple("w1", "consent_withdraw", "done"), Triple("m1", "moment_delete", "done"), Triple("a1", "account_delete", "done")), sent)
  }

  @Test fun theWithdrawalNamesItsPurpose_orTheServerRefusesIt() {
    val spec = OutboxRunner.request("http://127.0.0.1", withdraw, "erase-A")
    assertEquals("health_biometric_processing", JSONObject(spec.body!!).getString("purpose"))
  }

  // MB-716: `tried` is the phone's own note of whether an item can still be cancelled; nothing of it goes out.
  @Test fun theRequestOfEachKind_isExactlyThese_andNeverSaysTried() {
    fun keys(item: OutboxItem) = OutboxRunner.request("http://127.0.0.1", item.copy(tried = true), "erase-A").let { s ->
      assertEquals(setOf("Authorization", "Idempotency-Key", "Content-Type"), s.headers.keys)
      assertTrue(listOf(s.url, s.body ?: "", s.headers.toString()).none { it.contains("tried") })
      s.body?.let { JSONObject(it).keys().asSequence().toSet() }
    }
    assertEquals(setOf("purpose", "grantId", "clientAt", "deviceId"), keys(withdraw))
    assertEquals(null, keys(moment))
    assertEquals(setOf("clientAt"), keys(account))
  }

  @Test fun aFailedWithdrawal_holdsBackEverythingElseOfTheAccount() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(moment); store.add(withdraw)
    server.reply(503, """{"code":"MAINTENANCE"}""")
    assertEquals(RunResult.RETRY, runner().run("acc-A"))
    assertEquals(listOf("/api/consent/withdraw"), server.requests.map { it.rawPath })
    assertEquals(setOf("w1", "m1"), store.items("acc-A").map { it.id }.toSet())
  }

  @Test fun a404OnADeletion_isDone() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(moment)
    server.reply(404, """{"code":"NOT_FOUND"}""")
    assertEquals(RunResult.DONE, runner().run("acc-A"))
    assertEquals(listOf(Triple("m1", "moment_delete", "not_found")), sent)
    assertEquals(emptyList<OutboxItem>(), store.items("acc-A"))
  }

  // BE-483: the account is gone on the server (this deletion went through and its answer was lost, or another phone deleted it).
  @Test fun anAccountThatIsGone_settlesEverythingOfIt_andTheDeletionIsConfirmed() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(withdraw); store.add(moment); store.add(account)
    server.reply(404, """{"code":"ACCOUNT_GONE"}""")
    assertEquals(RunResult.DONE, runner().run("acc-A"))
    assertEquals(1, server.requests.size)
    assertEquals(emptyList<OutboxItem>(), store.items("acc-A"))
    assertEquals(setOf(Triple("w1", "consent_withdraw", "done"), Triple("m1", "moment_delete", "not_found"), Triple("a1", "account_delete", "done")), sent.toSet())
    assertTrue(store.deletionConfirmed("acc-A", "a1"))
  }

  @Test fun aRetriedAccountDeletion_isDoneAndConfirmed_whenTheAccountIsGone() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(account)
    server.reply(404, """{"code":"ACCOUNT_GONE"}""")
    assertEquals(RunResult.DONE, runner().run("acc-A"))
    assertEquals(listOf(Triple("a1", "account_delete", "done")), sent)
    assertTrue(store.deletionConfirmed("acc-A", "a1"))
  }

  // Any other 404 says nothing of the account: a wrong address, a proxy.
  @Test fun aPlain404_confirmsNoDeletion_andSettlesNoWithdrawal() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(account)
    server.reply(404, "{}")
    runner().run("acc-A")
    assertEquals(false, store.deletionConfirmed("acc-A", "a1"))
    store.add(withdraw)
    assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A"))
    assertEquals(listOf("w1"), store.items("acc-A").map { it.id })
  }

  @Test fun a401_marksTheAccountNeedsSignIn_andStops_withoutRetry() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(withdraw); store.add(moment)
    server.reply(401, """{"code":"UNAUTHENTICATED"}""")
    assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A"))
    assertEquals(1, server.requests.size)
    assertTrue(store.items("acc-A").all { it.state == OutboxState.NEEDS_SIGN_IN })
    assertEquals(listOf(Triple("w1", "consent_withdraw", "needs_sign_in")), sent)
  }

  @Test fun noToken_orAnExpiredOne_isNeedsSignIn_withNothingSent() {
    store.add(withdraw)
    assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A"))
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z") // before now
    assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A"))
    assertEquals(0, server.requests.size)
  }

  // MB-837: the app hears of it when the item stops going by itself, not at every run of the worker.
  @Test fun noToken_orAnExpiredOne_isToldOncePerItem_andAgainOnlyAfterANewTokenArmedIt() {
    val told = listOf(Triple("w1", "consent_withdraw", "needs_sign_in"), Triple("m1", "moment_delete", "needs_sign_in"))
    store.add(withdraw); store.add(moment)
    repeat(3) { assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A")) }
    assertEquals(told, sent)
    store.add(account) // queued later: only this one is news
    runner().run("acc-A")
    assertEquals(told + Triple("a1", "account_delete", "needs_sign_in"), sent)

    sent.clear()
    store.setToken("acc-A", "erase-A", "2027-01-01T00:00:00.000Z") // before now
    store.setAllStates("acc-A", OutboxState.QUEUED) // as setEraseToken does
    repeat(3) { runner().run("acc-A") }
    assertEquals(listOf("w1", "m1", "a1"), sent.map { it.first })
    assertEquals(0, server.requests.size)
  }

  @Test fun anEmptyQueueWithNoToken_tellsNothing() {
    assertEquals(RunResult.DONE, runner().run("acc-A"))
    assertEquals(emptyList<Triple<String, String, String>>(), sent)
  }

  @Test fun noNetwork_isRetry_andKeepsTheItem() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(withdraw)
    val offline = OutboxRunner(store, JdkHttp, { "http://127.0.0.1:9" }, now) { _, _, _ -> }
    assertEquals(RunResult.RETRY, offline.run("acc-A"))
    assertEquals(listOf("w1"), store.items("acc-A").map { it.id })
  }

  @Test fun anotherAccountsItems_areSentWithThatAccountsToken_andNeverTouched_byThisRun() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.setToken("acc-B", "erase-B", "2027-02-01T00:00:00.000Z")
    store.add(withdraw)
    store.add(OutboxItem.consentWithdraw("wB", "acc-B", "grant-B", "c", "d"))
    server.reply(200, "{}")
    runner().run("acc-B")
    assertEquals(listOf("Bearer erase-B"), server.requests.map { it.headers["authorization"] })
    assertEquals(listOf("w1"), store.items("acc-A").map { it.id })
  }

  // RA-7: a store that throws (a Keystore hiccup, a full disk) is a retry, never a failed work that WorkManager
  // would drop; the item is still queued after it.
  @Test fun aThrowingStore_isRetry_andTheItemStaysQueued() {
    store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z")
    store.add(withdraw)
    var broken = false
    val flaky = OutboxStore(dir, AesGcm { if (broken) throw IllegalStateException("keystore unavailable") else key })
    val r = OutboxRunner(flaky, JdkHttp, { server.base }, now) { id, kind, result -> sent += Triple(id, kind, result) }
    broken = true
    assertEquals(RunResult.RETRY, r.runOrRetry("acc-A"))
    broken = false
    assertEquals(listOf("w1"), store.items("acc-A").map { it.id })
    assertEquals(0, server.requests.size)
  }

  // RA-12: an expiry we cannot read is an expired token (the safe side): sign in again, never send with it.
  @Test fun anUnparseableExpiry_isNeedsSignIn_withNothingSent() {
    store.setToken("acc-A", "erase-A", "not-a-date")
    store.add(withdraw)
    assertEquals(RunResult.NEEDS_SIGN_IN, runner().run("acc-A"))
    assertEquals(0, server.requests.size)
    assertEquals(OutboxState.NEEDS_SIGN_IN, store.items("acc-A").single().state)
  }
}

package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * MB-716 (N-02 cancel): a queued account deletion is taken back only while it certainly never left the phone. MB-744:
 * one the server confirmed is remembered for the app that was closed then. Over the real encrypted store and a real local
 * HTTP server; an answer that never comes is scripted, as a socket cannot be.
 */
class OutboxCancelTest {
  private val dir: File = Files.createTempDirectory("outbox").toFile()
  private val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val store = OutboxStore(dir, AesGcm { key })
  private val server = TestServer()
  private val now = { 1_800_000_000_000L } // 2027-01-15
  private val account = OutboxItem.accountDelete("a1", "acc-A", "2026-12-17T10:02:00.000Z", "dev-1")

  @After fun clean() { server.close(); dir.deleteRecursively() }

  private fun queued() { store.setToken("acc-A", "erase-A", "2027-02-01T00:00:00.000Z"); store.add(account) }
  private fun run(http: HttpExecutor, base: String = server.base) = OutboxRunner(store, http, { base }, now) { _, _, _ -> }.run("acc-A")

  @Test fun aWaitingDeletion_isTakenBack_andNeverSent() {
    queued()
    assertTrue(store.cancel("acc-A", "a1"))
    assertEquals(RunResult.DONE, run(JdkHttp))
    assertEquals(0, server.requests.size)
    assertFalse(store.cancel("acc-A", "a1")) // it is not there any more: nothing is claimed twice
  }

  @Test fun onlyItsOwnAccountAndId_andOnlyADeletionOfTheAccount() {
    queued()
    store.add(OutboxItem.consentWithdraw("w1", "acc-A", "grant-7", "c", "d"))
    assertFalse(store.cancel("acc-B", "a1"))
    assertFalse(store.cancel("acc-A", "other"))
    assertFalse(store.cancel("acc-A", "w1"))
    assertEquals(listOf("a1", "w1"), store.items("acc-A").map { it.id })
  }

  @Test fun whileItsRequestIsOut_itIsNotTakenBack() {
    queued()
    var answer: Boolean? = null
    run({ answer = store.cancel("acc-A", "a1"); HttpResult(202, "{}") })
    assertEquals(false, answer)
  }

  @Test fun aRequestThatGotNoAnswer_mayHaveArrived_soItIsNotTakenBack_evenAfterARestart() {
    queued()
    assertEquals(RunResult.RETRY, run({ HttpResult(-1, null) }))
    assertEquals(OutboxState.QUEUED, store.items("acc-A").single().state)
    assertFalse(OutboxStore(dir, AesGcm { key }).cancel("acc-A", "a1"))
    store.setAllStates("acc-A", OutboxState.QUEUED) // a new erase token arms the queue again: still not known
    assertFalse(store.cancel("acc-A", "a1"))
  }

  @Test fun aServerErrorIsNotAnAnswerEither() {
    queued()
    server.reply(500, "")
    run(JdkHttp)
    assertFalse(store.cancel("acc-A", "a1"))
  }

  @Test fun neverConnected_orRefusedByTheServer_itStillWaits_andIsTakenBack() {
    queued()
    assertEquals(RunResult.RETRY, run(JdkHttp, "http://127.0.0.1:9")) // nobody listens: nothing left the phone
    assertTrue(store.cancel("acc-A", "a1"))
    store.add(account)
    server.reply(429, "")
    run(JdkHttp)
    assertTrue(store.cancel("acc-A", "a1"))
    store.add(account)
    server.reply(403, """{"code":"NOT_ALLOWED"}""")
    assertEquals(RunResult.NEEDS_SIGN_IN, run(JdkHttp))
    assertTrue(store.cancel("acc-A", "a1"))
  }

  @Test fun aRefusalAfterAnUnansweredTry_doesNotMakeItKnown() {
    queued()
    run({ HttpResult(-1, null) })
    server.reply(429, "")
    run(JdkHttp)
    assertFalse(store.cancel("acc-A", "a1"))
  }

  @Test fun takenBackBetweenTheWorkersReadAndItsSend_theWorkerCannotTakeIt() {
    queued()
    assertTrue(store.cancel("acc-A", "a1"))
    assertFalse(store.claim("acc-A", "a1"))
    assertEquals(emptyList<OutboxItem>(), store.items("acc-A"))
  }

  // The app queues a deletion again at each start (MB-428). One that is not in the queue any more may have been sent.
  @Test fun queuedAgain_itIsTakenBackOnlyIfTheFirstOneWasStillThere() {
    val again = OutboxItem.fromMap(mapOf("kind" to "account_delete", "id" to "a1", "accountId" to "acc-A", "clientAt" to "c", "deviceId" to "d", "tried" to true))!!
    queued()
    store.add(again)
    assertTrue(store.cancel("acc-A", "a1"))
    store.add(again)
    assertFalse(store.cancel("acc-A", "a1"))
  }

  @Test fun aConfirmedDeletion_isRememberedForTheNextStart_untilTheAccountIsForgotten() {
    queued()
    assertFalse(store.deletionConfirmed("acc-A", "a1"))
    server.reply(202, """{"receipt":"kdr_x"}""")
    assertEquals(RunResult.DONE, run(JdkHttp))
    val next = OutboxStore(dir, AesGcm { key })
    assertTrue(next.deletionConfirmed("acc-A", "a1"))
    assertFalse(next.deletionConfirmed("acc-A", "a2")) // another request of the same account
    assertFalse(next.deletionConfirmed("acc-B", "a1"))
    assertTrue(next.forgetAccount("acc-A"))
    assertFalse(next.deletionConfirmed("acc-A", "a1"))
  }

  @Test fun a404_isNoConfirmationThatTheAccountIsGone() {
    queued()
    server.reply(404, "") // an unmounted route or a proxy answers this too
    run(JdkHttp)
    assertFalse(store.deletionConfirmed("acc-A", "a1"))
  }
}

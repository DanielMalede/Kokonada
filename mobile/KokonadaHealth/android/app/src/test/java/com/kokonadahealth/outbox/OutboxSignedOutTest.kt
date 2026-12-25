package com.kokonadahealth.outbox

import java.io.File
import java.nio.file.Files
import javax.crypto.KeyGenerator
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * MB-740, MB-741: a withdrawal owed at a sign-out is sent by the worker with no session, in the form H-25 takes from an
 * erase token, and the token does not stay on the phone once nothing needs it. Real store, real local HTTP server.
 */
class OutboxSignedOutTest {
  private val dir: File = Files.createTempDirectory("outbox").toFile()
  private val key = KeyGenerator.getInstance("AES").apply { init(256) }.generateKey()
  private val store = OutboxStore(dir, AesGcm { key })
  private val server = TestServer()
  private val sent = mutableListOf<Pair<String, String>>()
  private var now = 1_800_000_000_000L // 2027-01-15

  @After fun clean() { server.close(); dir.deleteRecursively() }

  private fun run(acc: String = "acc-A", base: String = server.base) =
    OutboxRunner(store, JdkHttp, { base }, { now }) { id, _, result -> sent += id to result }.run(acc)

  private fun owed(acc: String = "acc-A") {
    store.setToken(acc, "erase-$acc", "2027-02-10T00:00:00.000Z")
    store.setSignedIn(acc)
    store.add(OutboxItem.consentWithdraw("wd-g7", acc, "g7", "2026-12-17T10:00:00.000Z", "dev-1"))
    store.setSignedIn(null) // the sign-out
  }

  @Test fun itNamesThePurpose_andTheTokenGoesWithTheLastItem() {
    owed()
    server.reply(200, """{"status":"withdrawn"}""")
    assertEquals(RunResult.DONE, run())
    val body = JSONObject(server.requests.single().body)
    assertEquals("health_biometric_processing", body.getString("purpose"))
    assertEquals("g7", body.getString("grantId"))
    assertEquals(listOf("wd-g7" to "done"), sent)
    assertNull(store.token("acc-A"))
  }

  @Test fun aDayWithNoNetwork_keepsIt_andThenItGoes() {
    owed()
    repeat(24) {
      assertEquals(RunResult.RETRY, run(base = "http://127.0.0.1:9"))
      now += 60 * 60 * 1000
    }
    assertEquals(listOf("wd-g7"), OutboxStore(dir, AesGcm { key }).items("acc-A").map { it.id })
    server.reply(200, "{}")
    assertEquals(RunResult.DONE, run())
    assertEquals(1, server.requests.size)
  }

  @Test fun onlyTheServersOwnAnswerThatItHoldsNoSuchGrant_settlesIt() {
    owed()
    server.reply(404, """{"code":"GRANT_NOT_FOUND"}""")
    assertEquals(RunResult.DONE, run())
    assertEquals(listOf("wd-g7" to "done"), sent)
    for (other in listOf("", """{"code":"NOT_FOUND"}""", "<html>")) {
      owed()
      server.reply(404, other)
      assertEquals(RunResult.NEEDS_SIGN_IN, run())
      assertEquals(listOf("wd-g7"), store.items("acc-A").map { it.id })
      store.remove("acc-A", "wd-g7")
    }
  }

  @Test fun whileTheAccountIsSignedIn_theTokenStays_andAnotherAccountsIsNeverTouched() {
    owed("acc-B")
    owed("acc-A")
    store.setSignedIn("acc-A")
    server.reply(200, "{}")
    run("acc-A")
    assertNotNull(store.token("acc-A"))
    assertNotNull(store.token("acc-B"))
    assertEquals(listOf("wd-g7"), store.items("acc-B").map { it.id })
  }

  @Test fun aTokenThatCameWhileItWasSending_isNotTheOneThatGoes() {
    owed()
    val http = HttpExecutor { store.setToken("acc-A", "erase-new", "2027-02-11T00:00:00.000Z"); HttpResult(200, "{}") }
    OutboxRunner(store, http, { server.base }, { now }) { _, _, _ -> }.run("acc-A")
    assertEquals("erase-new", store.token("acc-A")?.token)
  }
}

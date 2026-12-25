package com.kokonadahealth.outbox

import java.net.URLEncoder
import java.time.Instant
import org.json.JSONObject

enum class RunResult { DONE, RETRY, NEEDS_SIGN_IN }

/**
 * Sends one account's queue (N-02) with that account's erase token (H-45): H-25 for a withdrawal (bound to the
 * grant it carries, D-08), H-08 for a moment, H-47 for the account. The withdrawal goes first and, until the
 * server confirmed it, nothing else of the account is sent. 2xx is done; 404 on a deletion is done
 * (`not_found`); 404 ACCOUNT_GONE (BE-483) settles everything of the account; 401 or 403 means the token no longer works: every item of the account waits as needs_sign_in
 * and the run stops without a retry (a new token re-arms it). No answer, a 5xx or a 429 is a retry, with
 * WorkManager's backoff. Any other 4xx is kept as needs_sign_in too: nothing queued is ever dropped silently.
 * MB-716: an item counts as tried from its claim on; only a request that never left the phone, or one the server refused
 * (a 4xx), puts that back. No answer and a 5xx do not say whether it was carried out.
 */
class OutboxRunner(
  private val store: OutboxStore,
  private val http: HttpExecutor,
  private val apiBase: () -> String?,
  private val nowMs: () -> Long,
  private val onSent: (id: String, kind: String, result: String) -> Unit,
) {
  /** [run], where a failure of the store or the network layer is a retry (RA-7): nothing queued is lost by it. */
  fun runOrRetry(accountId: String): RunResult = try {
    run(accountId)
  } catch (e: Exception) {
    RunResult.RETRY
  }

  fun run(accountId: String): RunResult {
    val token = store.token(accountId)
    if (token == null || expired(token.expiresAt)) {
      // MB-837: an open page must not go on saying that it goes by itself. Told once per item: a later run moves nothing.
      store.setAllStates(accountId, OutboxState.NEEDS_SIGN_IN).forEach { onSent(it.id, it.kind.wire, "needs_sign_in") }
      if (store.items(accountId).isNotEmpty()) return RunResult.NEEDS_SIGN_IN
      if (token != null) store.deleteToken(accountId) // F6: expired, and nothing left to send with it
      return RunResult.DONE
    }
    val base = apiBase() ?: return RunResult.RETRY
    while (true) {
      val item = OutboxPolicy.next(store.items(accountId)) ?: return done(accountId, token)
      if (!store.claim(accountId, item.id)) continue
      val r = http.execute(request(base, item, token.token))
      val deletion = item.kind != OutboxKind.CONSENT_WITHDRAW
      when {
        r.status == 404 && codeOf(r.body) == "ACCOUNT_GONE" -> store.items(accountId).forEach { settleGone(accountId, it) }
        r.status in 200..299 -> {
          // A phone that cannot keep the note still counts it as sent; the app then says it is not known.
          if (item.kind == OutboxKind.ACCOUNT_DELETE) runCatching { store.confirmDeletion(accountId, item.id) }
          store.remove(accountId, item.id)
          onSent(item.id, item.kind.wire, "done")
        }
        // H-25: the server holds no such grant, so nothing is left to withdraw. A 404 without that code proves nothing.
        r.status == 404 && !deletion && codeOf(r.body) == "GRANT_NOT_FOUND" -> { store.remove(accountId, item.id); onSent(item.id, item.kind.wire, "done") }
        r.status == 404 && deletion -> { store.remove(accountId, item.id); onSent(item.id, item.kind.wire, "not_found") }
        r.status == -1 || r.status >= 500 || r.status == 429 -> {
          store.setState(accountId, item.id, OutboxState.QUEUED, tried = if (r.left && r.status != 429) true else item.tried)
          return RunResult.RETRY
        }
        else -> {
          store.setAllStates(accountId, OutboxState.NEEDS_SIGN_IN)
          store.setState(accountId, item.id, OutboxState.NEEDS_SIGN_IN, tried = item.tried)
          onSent(item.id, item.kind.wire, "needs_sign_in")
          return RunResult.NEEDS_SIGN_IN
        }
      }
    }
  }

  /** BE-483: the account is not on the server any more: its deletion happened, and there is nothing left to withdraw or to delete. */
  private fun settleGone(accountId: String, item: OutboxItem) {
    if (item.kind == OutboxKind.ACCOUNT_DELETE) runCatching { store.confirmDeletion(accountId, item.id) }
    store.remove(accountId, item.id)
    onSent(item.id, item.kind.wire, if (item.kind == OutboxKind.MOMENT_DELETE) "not_found" else "done")
  }

  /** MB-740: nothing waits any more. On a phone signed out of the account, the token it was sent with is of no further use. */
  private fun done(accountId: String, used: EraseToken): RunResult {
    if (store.signedIn() != accountId && store.items(accountId).isEmpty() && store.token(accountId) == used) store.deleteToken(accountId)
    return RunResult.DONE
  }

  private fun codeOf(body: String?): String? = runCatching { JSONObject(body ?: "").optString("code") }.getOrNull()

  private fun expired(iso: String): Boolean =
    runCatching { Instant.parse(iso).toEpochMilli() <= nowMs() }.getOrDefault(true) // RA-12: unreadable = expired

  companion object {
    /** The one purpose an erase token may withdraw; the server refuses a body without it (H-25). */
    private const val HEALTH_PURPOSE = "health_biometric_processing"

    fun request(base: String, item: OutboxItem, token: String): HttpSpec {
      val root = base.trimEnd('/')
      val h = mapOf("Authorization" to "Bearer $token", "Idempotency-Key" to item.id, "Content-Type" to "application/json")
      return when (item.kind) {
        OutboxKind.CONSENT_WITHDRAW -> HttpSpec(
          "POST", "$root/api/consent/withdraw", h,
          JSONObject().put("purpose", HEALTH_PURPOSE).put("grantId", item.grantId).put("clientAt", item.clientAt).put("deviceId", item.deviceId).toString(),
        )
        OutboxKind.MOMENT_DELETE -> HttpSpec(
          "DELETE", "$root/api/moments/" + URLEncoder.encode(item.momentId, "UTF-8").replace("+", "%20") + "?forget=" + (item.forget == true),
          h, null,
        )
        OutboxKind.ACCOUNT_DELETE -> HttpSpec("DELETE", "$root/api/auth/account", h, JSONObject().put("clientAt", item.clientAt).toString())
      }
    }
  }
}

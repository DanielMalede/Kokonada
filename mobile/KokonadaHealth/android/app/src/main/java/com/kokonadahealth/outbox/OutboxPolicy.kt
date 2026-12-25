package com.kokonadahealth.outbox

/** N-02 rules that need no I/O. */
object OutboxPolicy {
  private const val DAY_MS = 24L * 60 * 60 * 1000

  /**
   * spec r11, r12: an account deletion is never queued on a phone that is new (< 24 h since install), or signed
   * out of that account (the signed-in marker, which a sign-out clears; the erase token outlives a sign-out, so it
   * cannot tell: security review of #381, F1), or without the account's erase token. JS checks first; this is the
   * native floor.
   */
  fun mayQueueAccountDelete(installedAtMs: Long, nowMs: Long, hasEraseToken: Boolean, signedInAsThatAccount: Boolean): Boolean =
    hasEraseToken && signedInAsThatAccount && nowMs - installedAtMs >= DAY_MS

  /** The withdrawal goes before anything else of the account (spec r20); then the oldest. Items waiting for a sign-in wait. */
  fun next(items: List<OutboxItem>): OutboxItem? {
    val ready = items.filter { it.state != OutboxState.NEEDS_SIGN_IN }
    return ready.firstOrNull { it.kind == OutboxKind.CONSENT_WITHDRAW } ?: ready.firstOrNull()
  }

  /** Unique work per account, named by the store's hashed key, never the account id (F5). */
  fun workName(accountKey: String) = "outbox-$accountKey"
}

/** What JS hands to the outbox: every item is queued, except an account deletion that [OutboxPolicy] refuses. */
class OutboxIntake(private val store: OutboxStore, private val installedAtMs: () -> Long, private val nowMs: () -> Long) {
  fun enqueue(item: OutboxItem): Boolean {
    if (item.kind == OutboxKind.ACCOUNT_DELETE && !OutboxPolicy.mayQueueAccountDelete(
        installedAtMs(), nowMs(), hasEraseToken = store.token(item.accountId) != null,
        signedInAsThatAccount = store.signedIn() == item.accountId,
      )) return false
    store.add(item)
    return true
  }
}

/** The WorkManager request's name and input for an account: the hashed key only (F5). */
object OutboxWork {
  const val KEY = "accountKey"

  data class Spec(val name: String, val input: Map<String, String>)

  /** What a worker with [key] has to do (RA-11): an account's queue, nothing, or a queue it cannot attribute. */
  sealed class Target {
    data class Account(val accountId: String) : Target()
    object Nothing : Target()
    /** The key maps to no account but its queue file exists (an unreadable index): never a silent success. */
    object Unresolved : Target()
  }

  fun target(store: OutboxStore, key: String?): Target {
    if (key == null) return Target.Nothing
    val account = store.accountForKey(key)
    return when {
      account != null -> Target.Account(account)
      store.hasQueueFile(key) -> Target.Unresolved
      else -> Target.Nothing
    }
  }

  fun spec(store: OutboxStore, accountId: String): Spec {
    val key = store.keyOf(accountId)
    return Spec(OutboxPolicy.workName(key), mapOf(KEY to key))
  }
}

/** The API base the native layer sends tokens to (F4): https with a host, or http with a host in a debug build. */
object ApiBasePolicy {
  fun allowed(url: String?, debug: Boolean): Boolean {
    val u = runCatching { java.net.URI(url ?: return false) }.getOrNull() ?: return false
    if (u.host.isNullOrEmpty()) return false
    return when (u.scheme) {
      "https" -> true
      "http" -> debug
      else -> false
    }
  }
}

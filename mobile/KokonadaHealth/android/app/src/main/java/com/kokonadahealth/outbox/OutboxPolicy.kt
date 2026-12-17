package com.kokonadahealth.outbox

/** N-02 rules that need no I/O. */
object OutboxPolicy {
  private const val DAY_MS = 24L * 60 * 60 * 1000

  /**
   * spec r11, r12: an account deletion is never queued on a phone that is new (< 24 h since install) or signed
   * out (no erase token for the account). JS checks first; this is the native floor.
   */
  fun mayQueueAccountDelete(installedAtMs: Long, nowMs: Long, hasEraseToken: Boolean): Boolean =
    hasEraseToken && nowMs - installedAtMs >= DAY_MS

  /** The withdrawal goes before anything else of the account (spec r20); then the oldest. Items waiting for a sign-in wait. */
  fun next(items: List<OutboxItem>): OutboxItem? {
    val ready = items.filter { it.state != OutboxState.NEEDS_SIGN_IN }
    return ready.firstOrNull { it.kind == OutboxKind.CONSENT_WITHDRAW } ?: ready.firstOrNull()
  }

  fun workName(accountId: String) = "outbox-$accountId"
}

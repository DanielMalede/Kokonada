package com.kokonadahealth.background

enum class Settle { SETTLED, LATE, STALE }

/**
 * One answer per startSetService, given only once the service really entered the foreground or failed to
 * (compliance review of #381, C1): startForeground can throw inside the service after startForegroundService
 * returned. A start answered already (the timeout, a teardown) whose service then comes up is LATE: the service
 * stops itself, since JS was told it did not start. A start replaced by a newer one is answered not_allowed at
 * once, and its service's report is STALE (the newer start's own report answers the newer call).
 */
class StartLatch {
  private var attempt = 0L
  private var pending: ((String) -> Unit)? = null

  @Synchronized fun begin(answer: (String) -> Unit): Long {
    pending?.invoke(StartDecision.NOT_ALLOWED.wire)
    pending = answer
    return ++attempt
  }

  @Synchronized fun settle(id: Long, result: String): Settle {
    if (id != attempt) return Settle.STALE
    val p = pending ?: return Settle.LATE
    pending = null
    p(result)
    return Settle.SETTLED
  }

  /** A teardown while a start is pending: it did not start. */
  @Synchronized fun cancel() {
    pending?.invoke(StartDecision.NOT_ALLOWED.wire)
    pending = null
  }
}

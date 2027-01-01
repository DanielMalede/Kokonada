package com.kokonadahealth.background

/**
 * Stops the set's service by the start id of the command being handled (RA-1, resilience review of #381). A
 * bare stopSelf() ends the service even when a START is already queued behind a STOP; that START then never
 * reaches startForeground and Android kills the app (ForegroundServiceDidNotStartInTimeException).
 * Service.stopSelfResult(startId) stops only when no newer start request exists. The strap-loss timer has no
 * command of its own, so it stops with the latest id seen.
 */
class ServiceStopper(private val stopSelfResult: (startId: Int) -> Boolean) {
  @Volatile private var lastStartId = 0

  /** Every onStartCommand notes its id first. */
  fun noteStart(startId: Int) { lastStartId = startId }

  /** True when the service stopped; false when a newer start request keeps it alive. */
  fun stop(startId: Int = lastStartId): Boolean = stopSelfResult(startId)
}

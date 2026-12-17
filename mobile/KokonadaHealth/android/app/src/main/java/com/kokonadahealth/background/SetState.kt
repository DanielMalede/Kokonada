package com.kokonadahealth.background

/**
 * The running set, for the process: the service, the receiver and the module read and write it. Nothing here
 * is persisted: a process death ends the set's notification (the service is START_NOT_STICKY), and the offer
 * token lives no longer than the set (P-22).
 */
object SetState {
  @Volatile var setId: String? = null
  @Volatile var offerToken: String? = null
  @Volatile var apiBase: String? = null
  @Volatile var texts: NotifTexts? = null
  @Volatile var appLockOn: Boolean = false
  @Volatile var playing: Boolean = true
  @Volatile var running: Boolean = false
  @Volatile var offersStopped: Boolean = false
  @Volatile var notif: NotifState = NotifState.Idle
  /** An offer posted with the screen off: reported (H-20) when the screen turns on, if still posted. */
  @Volatile var waitingForScreen: String? = null

  /** The pending startSetService answer (C1): not reset with the set, so a teardown can answer it. */
  val start = StartLatch()

  fun currentOfferId(): String? = (notif as? NotifState.Offer)?.offerId

  fun reset() {
    setId = null; offerToken = null; apiBase = null; texts = null; appLockOn = false; playing = true
    running = false; offersStopped = false; notif = NotifState.Idle; waitingForScreen = null
  }
}

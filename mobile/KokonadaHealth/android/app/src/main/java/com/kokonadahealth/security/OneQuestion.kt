package com.kokonadahealth.security

/**
 * "One question at a time" for the Kokonada lock (RA-B4). `authenticate` records the caller's promise here, then opens the
 * system's prompt later, on the UI thread. If the prompt never opens, the question must not stay recorded: every later call
 * would be refused and the lock would be shut until the app was killed.
 *
 * biometric 1.1.0 does exactly that to a caller: BiometricPrompt.authenticateInternal logs "Called after onSaveInstanceState()"
 * and returns, with no exception and no callback, when the activity's FragmentManager has saved its state (read from the
 * library's bytecode in the Gradle cache). So the caller checks that the prompt is really on screen ([opened]) and otherwise
 * answers the question itself ([settle]). A question recorded but not on screen is also stale: a new call answers it with an
 * error and takes its place, instead of being refused.
 *
 * A turn number tells the UI thread's deferred work whether it still belongs to the current question.
 */
class OneQuestion {
  private var pending: ((String) -> Unit)? = null
  private var onScreen = false
  private var turn = 0L

  /**
   * Records [answer] as the one open question and returns its turn, or 0 when a question is on screen already (refused).
   * A question that was recorded but never put on screen is answered "error" first and replaced.
   */
  @Synchronized fun begin(answer: (String) -> Unit): Long {
    val old = pending
    if (old != null) {
      if (onScreen) return 0L
      pending = null
      old("error")
    }
    pending = answer
    onScreen = false
    return ++turn
  }

  /** True while [turn] is the open question: false once it was answered or replaced. */
  @Synchronized fun isCurrent(turn: Long): Boolean = pending != null && turn == this.turn

  /** The prompt of [turn] is on screen: from now on a new call is refused. False when the question is no longer current. */
  @Synchronized fun opened(turn: Long): Boolean {
    if (!isCurrent(turn)) return false
    onScreen = true
    return true
  }

  /** Answers the open question, once; nothing happens when there is none. */
  @Synchronized fun settle(answer: String) {
    val p = pending ?: return
    pending = null
    onScreen = false
    p(answer)
  }

  /** Answers [turn] only if it is still the open question (a late failure of an old prompt must not answer a new one). */
  @Synchronized fun settle(turn: Long, answer: String) {
    if (isCurrent(turn)) settle(answer)
  }
}

package com.kokonadahealth.background

/**
 * At most one JS task, held between [hold] and [release] (MB-720). A second [hold] on the same host keeps the task it
 * has; on another host (JS was reloaded) the old task ends and the new host gets its own. A host that refuses holds
 * nothing. Main thread only.
 */
class JsTaskHold<C : Any>(
  private val start: (C) -> Int,
  private val finish: (C, Int) -> Unit,
  private val running: (C, Int) -> Boolean,
) {
  private var host: C? = null
  private var task = 0

  fun hold(now: C?) {
    val held = host
    if (held != null && held === now && running(held, task)) return
    release()
    if (now == null) return
    val id = runCatching { start(now) }.getOrNull() ?: return
    host = now
    task = id
  }

  fun release() {
    val held = host ?: return
    host = null
    runCatching { finish(held, task) }
  }
}

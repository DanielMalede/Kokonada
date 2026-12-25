package com.kokonadahealth.background

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext

/**
 * The headless JS task of a playing set (MB-720, RA-B2). React Native fires JS timers only while the activity is
 * resumed or a headless task is active (JavaTimerManager.onHostPause, clearFrameCallback), so without one the strap's
 * relink wait, the socket's reconnect waits and the player's start check all stand still once the screen is off.
 *
 * The task does no work of its own: JS registers [KEY] in src/native/background.ts with a promise that never settles,
 * and [SetService] ends it here. It has no time limit because the service bounds it: a pause, the set's end, the strap
 * lost, a teardown and the system's own stop all release it. It is allowed in the foreground because the service
 * starts from the visible app. It takes no wake lock and starts nothing in Android.
 */
object SetJsTask {
  const val KEY = "KokonadaSet"
  private const val NO_TIME_LIMIT = 0L

  fun create() = JsTaskHold<ReactApplicationContext>(
    start = { ctx ->
      HeadlessJsTaskContext.getInstance(ctx)
        .startTask(HeadlessJsTaskConfig(KEY, Arguments.createMap(), NO_TIME_LIMIT, true))
    },
    finish = { ctx, id -> HeadlessJsTaskContext.getInstance(ctx).finishTask(id) },
    running = { ctx, id -> HeadlessJsTaskContext.getInstance(ctx).isTaskRunning(id) },
  )
}

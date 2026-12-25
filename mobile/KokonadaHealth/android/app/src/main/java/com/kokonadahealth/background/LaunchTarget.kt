package com.kokonadahealth.background

import android.app.PendingIntent
import android.content.Context
import android.content.Intent

/**
 * Where a notification tap should land inside the app (N-01 tap target): the set that is playing, the board, or
 * genesis ("הסט מוכן": the set waits there for the press).
 * The launch intent carries one extra, `open`, with one of these three words; anything else is dropped. The app
 * reads and consumes it once ([BackgroundModule.takeLaunchTarget] and the `launchTarget` event), and applies it
 * only after Kokonada lock is open.
 */
object LaunchTarget {
  const val EXTRA = "open"
  const val SESSION = "session"
  const val PLAYING = "playing"
  const val GENESIS = "genesis"

  /** The target an intent's extra names, or null for a missing or foreign value (a spoofed intent opens nothing). */
  fun parse(raw: String?): String? = when (raw) {
    SESSION, PLAYING, GENESIS -> raw
    else -> null
  }

  /** A PendingIntent that opens the app with [target]; null when the launcher intent cannot be found. */
  fun pendingIntent(c: Context, target: String, requestCode: Int): PendingIntent? {
    val launch = c.packageManager.getLaunchIntentForPackage(c.packageName) ?: return null
    launch.putExtra(EXTRA, target)
    return PendingIntent.getActivity(c, requestCode, launch, OfferActions.pendingIntentFlags())
  }

  fun of(intent: Intent?): String? = parse(intent?.getStringExtra(EXTRA))
}

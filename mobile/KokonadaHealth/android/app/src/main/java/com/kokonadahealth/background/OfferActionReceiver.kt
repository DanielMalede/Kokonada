package com.kokonadahealth.background

import android.app.KeyguardManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.kokonadahealth.outbox.JdkHttp
import java.util.UUID

/**
 * N-01 action receiver (exported="false", no intent filter: only the app's own immutable PendingIntents reach
 * it). Answers go over H-21 with the offer token, so they work with the screen off and the JS host paused.
 * A tap that no longer matches the posted offer of the running set, or any answer while Kokonada lock is on,
 * is ignored. "לעצור את ההצעות" (or a swipe on Android 14+) stops screen-off offers for this set.
 */
class OfferActionReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    val action = intent.action ?: return
    if (action == OfferActions.REMINDER_OFF) { reminderOff(context); return }
    val setId = intent.getStringExtra(OfferActions.EXTRA_SET_ID) ?: return
    if (setId != SetState.setId) return
    when (action) {
      OfferActions.STOP_OFFERS -> {
        SetState.offersStopped = true
        NativeEvents.emit("offersStopped", mapOf("setId" to setId))
        SetService.command(context, SetService.ACTION_STOP, "user")
      }
      OfferActions.MATCH_BODY -> {
        if (!SetState.appLockOn) NativeEvents.emit("matchBodyRequested", mapOf("setId" to setId))
      }
      OfferActions.OFFER_ACCEPT, OfferActions.OFFER_KEEP -> answer(context, intent, setId, OfferActions.acceptOf(action)!!)
    }
  }

  /** The reminder's own button: off for good until the person turns it on again; the app hears of it. */
  private fun reminderOff(context: Context) {
    ReminderStore.turnOffFromNotification(context)
    ReminderScheduler.cancel(context)
    androidx.core.app.NotificationManagerCompat.from(context).cancel(ReminderNotification.ID)
    NativeEvents.emit("reminderOff", emptyMap())
  }

  private fun answer(context: Context, intent: Intent, setId: String, accept: Boolean) {
    val offerId = intent.getStringExtra(OfferActions.EXTRA_OFFER_ID) ?: return
    if (SetState.appLockOn || SetState.currentOfferId() != offerId) return
    val token = SetState.offerToken ?: return
    val base = SetState.apiBase ?: return
    val locked = context.getSystemService(KeyguardManager::class.java)?.isKeyguardLocked == true
    val surface = if (locked) Surface.LOCK else Surface.NOTIF
    val pending = goAsync()
    Thread {
      try {
        val r = JdkHttp.execute(OfferHttp.answer(base, setId, offerId, accept, surface, token, UUID.randomUUID().toString()))
        val outcome = OfferHttp.answerOutcome(r.status, r.body)
        if (SetState.currentOfferId() == offerId) {
          SetState.notif = when (outcome.result) {
            "ok" -> NotifState.Answered(if (accept) outcome.appliesFrom else null)
            "expired" -> NotifState.Expired
            else -> NotifState.Idle
          }
          SetService.command(context, SetService.ACTION_REFRESH)
        }
        NativeEvents.emit("offerAnswered", mapOf("offerId" to offerId, "accept" to accept, "surface" to surface.wire, "result" to outcome.result))
      } finally {
        pending.finish()
      }
    }.start()
  }
}

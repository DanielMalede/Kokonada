package com.kokonadahealth.background

import android.Manifest
import android.app.Notification
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.time.ZoneId

/** Posts the reminder when [ReminderPlan] says so, then plans the next one. Never retries: a missed day is a missed day. */
class ReminderWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    val c = applicationContext
    try {
      val now = System.currentTimeMillis()
      val zone = ZoneId.systemDefault()
      val decision = ReminderPlan.decide(
        now, zone, ReminderStore.cfg(c), ReminderStore.setActive(c, now), ReminderStore.lastSetDay(c), ReminderStore.lastPostedDay(c),
      )
      if (decision == ReminderDecision.Post && post(c)) ReminderStore.notePosted(c, ReminderPlan.dayKey(now, zone))
      if (decision != ReminderDecision.Off) ReminderScheduler.schedule(c, now, zone)
    } catch (e: Exception) {
      // The next day tries again; a reminder is never worth a crash loop.
      runCatching { ReminderScheduler.schedule(c) }
    }
    return Result.success()
  }

  private fun post(c: Context): Boolean {
    val words = ReminderStore.words(c) ?: return false
    if (Build.VERSION.SDK_INT >= 33 &&
      ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false
    NotificationChannels.ensure(c)
    if (NotificationChannels.blocked(c)["reminder"] == true) return false
    val n = ReminderNotification.build(c, words, ReminderStore.appLockOn(c))
    return runCatching { NotificationManagerCompat.from(c).notify(ReminderNotification.ID, n); true }.getOrDefault(false)
  }
}

object ReminderNotification {
  const val ID = 0x5e8

  /** Quiet, one tap opens the board, one button turns the reminder off ([QuietNotice]). */
  fun build(c: Context, words: ReminderStore.Words, appLockOn: Boolean): Notification {
    val off = Intent(c, OfferActionReceiver::class.java).setAction(OfferActions.REMINDER_OFF)
    val offIntent = android.app.PendingIntent.getBroadcast(
      c, OfferActions.requestCode(OfferActions.REMINDER_OFF, null), off, OfferActions.pendingIntentFlags(),
    )
    return QuietNotice.build(
      c, NotificationChannels.REMINDER, words.title, words.body, appLockOn, NotificationCompat.CATEGORY_REMINDER,
      OfferActions.requestCode(OfferActions.REMINDER_OFF, null) + 1, words.off to offIntent,
    )
  }
}

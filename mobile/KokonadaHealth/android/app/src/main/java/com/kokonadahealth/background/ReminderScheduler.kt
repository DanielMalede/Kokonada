package com.kokonadahealth.background

import android.content.Context
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import java.time.ZoneId
import java.util.concurrent.TimeUnit

/**
 * The reminder's schedule: one unique WorkManager job at a time, inexact by nature (no exact alarm, no alarm
 * permission, no new manifest entry). WorkManager keeps it across a reboot; a timezone change or a late wake is
 * absorbed by [ReminderPlan.decide], which posts only inside the slot's window; the app re-plans it from the
 * phone's current zone every time it comes to the front ([schedule] replaces the job).
 */
object ReminderScheduler {
  const val WORK_NAME = "kokonada.reminder"

  fun schedule(c: Context, nowMs: Long = System.currentTimeMillis(), zone: ZoneId = ZoneId.systemDefault()) {
    val cfg = ReminderStore.cfg(c)
    val wm = WorkManager.getInstance(c.applicationContext)
    if (!cfg.enabled) { wm.cancelUniqueWork(WORK_NAME); return }
    val req = OneTimeWorkRequestBuilder<ReminderWorker>()
      .setInitialDelay(ReminderPlan.delayMs(nowMs, zone, cfg.slot), TimeUnit.MILLISECONDS)
      .build()
    wm.enqueueUniqueWork(WORK_NAME, ExistingWorkPolicy.REPLACE, req)
  }

  fun cancel(c: Context) { WorkManager.getInstance(c.applicationContext).cancelUniqueWork(WORK_NAME) }
}

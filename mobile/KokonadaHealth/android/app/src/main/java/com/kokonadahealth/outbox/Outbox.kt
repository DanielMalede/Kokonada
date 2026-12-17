package com.kokonadahealth.outbox

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import java.io.File
import java.util.concurrent.TimeUnit

/** The process-wide outbox: the store under noBackupFilesDir, the API base, and the WorkManager scheduling. */
object Outbox {
  private const val PREFS = "kokonada.outbox"
  private const val KEY_API_BASE = "apiBase"
  @Volatile private var store: OutboxStore? = null

  fun store(c: Context): OutboxStore = store ?: synchronized(this) {
    store ?: OutboxStore(File(c.applicationContext.noBackupFilesDir, "outbox"), AesGcm { KeystoreKey.get() }).also { store = it }
  }

  fun apiBase(c: Context): String? = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_API_BASE, null)

  fun setApiBase(c: Context, base: String) {
    c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_API_BASE, base).apply()
  }

  /** Unique work `outbox-<accountId>`, network required, exponential backoff from 30 s (N-02). */
  fun schedule(c: Context, accountId: String) {
    val req = OneTimeWorkRequestBuilder<OutboxWorker>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
      .setInputData(workDataOf(OutboxWorker.KEY_ACCOUNT to accountId))
      .build()
    WorkManager.getInstance(c.applicationContext)
      .enqueueUniqueWork(OutboxPolicy.workName(accountId), ExistingWorkPolicy.APPEND_OR_REPLACE, req)
  }
}

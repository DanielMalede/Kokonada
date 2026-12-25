package com.kokonadahealth.outbox

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.workDataOf
import com.kokonadahealth.background.NativeEvents
import java.io.File
import java.util.concurrent.TimeUnit

/** The process-wide outbox: the store under noBackupFilesDir, the API base, and the WorkManager scheduling. */
object Outbox {
  private const val PREFS = "kokonada.outbox"
  private const val KEY_API_BASE = "apiBase"
  @Volatile private var store: OutboxStore? = null

  fun store(c: Context): OutboxStore = store ?: synchronized(this) {
    store ?: OutboxStore(File(c.applicationContext.noBackupFilesDir, "outbox"), AesGcm { KeystoreKey.get() }) { accountId ->
      // F2: a queue that failed to decrypt was moved aside; the app re-queues what it still needs. Only the
      // signed-in account's own is told (MB-432).
      NativeEvents.emit("outboxUnreadable", mapOf("accountId" to accountId))
    }.also { store = it }
  }

  fun apiBase(c: Context): String? = c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY_API_BASE, null)

  fun setApiBase(c: Context, base: String) {
    c.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY_API_BASE, base).apply()
  }

  /**
   * Unique work per account, network required, exponential backoff from 30 s (N-02). Its name and input carry the
   * store's hashed key, never the account id (F5); the worker maps the key back through the encrypted index.
   */
  fun schedule(c: Context, accountId: String) {
    val spec = OutboxWork.spec(store(c), accountId)
    val req = OneTimeWorkRequestBuilder<OutboxWorker>()
      .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
      .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
      .setInputData(workDataOf(*spec.input.toList().toTypedArray()))
      .build()
    WorkManager.getInstance(c.applicationContext)
      .enqueueUniqueWork(spec.name, ExistingWorkPolicy.APPEND_OR_REPLACE, req)
  }
}

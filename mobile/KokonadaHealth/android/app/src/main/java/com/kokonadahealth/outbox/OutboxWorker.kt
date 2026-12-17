package com.kokonadahealth.outbox

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.kokonadahealth.background.NativeEvents

/** Sends one account's queue in the background (N-02); the rules are OutboxRunner's. */
class OutboxWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    val accountId = inputData.getString(KEY_ACCOUNT) ?: return Result.success()
    val runner = OutboxRunner(Outbox.store(applicationContext), JdkHttp, { Outbox.apiBase(applicationContext) }, System::currentTimeMillis) { id, kind, result ->
      NativeEvents.emit("outboxSent", mapOf("id" to id, "kind" to kind, "result" to result))
    }
    return when (runner.run(accountId)) {
      RunResult.RETRY -> Result.retry()
      RunResult.DONE, RunResult.NEEDS_SIGN_IN -> Result.success()
    }
  }

  companion object { const val KEY_ACCOUNT = "accountId" }
}

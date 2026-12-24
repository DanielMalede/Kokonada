package com.kokonadahealth.outbox

import android.content.Context
import androidx.work.Worker
import androidx.work.WorkerParameters
import com.kokonadahealth.background.NativeEvents
import com.kokonadahealth.background.RequestDoneNotice

/** Sends one account's queue in the background (N-02); the rules are OutboxRunner's. */
class OutboxWorker(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result = try {
    val store = Outbox.store(applicationContext)
    when (val target = OutboxWork.target(store, inputData.getString(OutboxWork.KEY))) {
      OutboxWork.Target.Nothing -> Result.success()
      // RA-11: a queue with no known account (an unreadable index): retry, never a success that strands it.
      OutboxWork.Target.Unresolved -> Result.retry()
      is OutboxWork.Target.Account -> {
        val runner = OutboxRunner(store, JdkHttp, { Outbox.apiBase(applicationContext) }, System::currentTimeMillis) { id, kind, result ->
          NativeEvents.emit("outboxSent", mapOf("id" to id, "kind" to kind, "result" to result))
          // Only after the server confirmed, and only if the person asked for it and the app is not on screen.
          RequestDoneNotice.maybePost(applicationContext, result)
        }
        when (runner.runOrRetry(target.accountId)) {
          RunResult.RETRY -> Result.retry()
          RunResult.DONE, RunResult.NEEDS_SIGN_IN -> Result.success()
        }
      }
    }
  } catch (e: Exception) {
    // RA-7: an exception (the Keystore, the disk) is a retry; WorkManager would otherwise fail the work for good.
    Result.retry()
  }

}

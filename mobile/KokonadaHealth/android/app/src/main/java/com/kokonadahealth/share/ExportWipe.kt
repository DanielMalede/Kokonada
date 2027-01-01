package com.kokonadahealth.share

import android.content.Context
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit

/** Ends the 24 hours of a waiting export on a phone where the app is not opened again ([ShareFileProvider] does it at a resume). */
class ExportWipe(context: Context, params: WorkerParameters) : Worker(context, params) {
  override fun doWork(): Result {
    ExportFiles(applicationContext.noBackupFilesDir, applicationContext.cacheDir).wipeStale()
    PickedFolder.saving(applicationContext).recover()
    return Result.success()
  }

  companion object {
    private const val WORK_NAME = "kokonada.export-wipe"

    /** One job at a time; a newer export replaces it. A minute late, so that the file is past its age and not at it. */
    fun schedule(c: Context) {
      val req = OneTimeWorkRequestBuilder<ExportWipe>()
        .setInitialDelay(ExportFiles.KEPT_MS + 60_000L, TimeUnit.MILLISECONDS)
        .build()
      WorkManager.getInstance(c.applicationContext).enqueueUniqueWork(WORK_NAME, ExistingWorkPolicy.REPLACE, req)
    }
  }
}

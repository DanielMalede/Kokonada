package com.kokonadahealth.share

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * N-11 for JS ("KokonadaExport", src/native/exportFile.ts): the copy of the person's data, saved in the folder they pick in the
 * system's own picker ([ExportSaving]), or handed to the share sheet. No storage permission, and none is kept on the folder once
 * the save ended. The picker makes no file: one that is open when the process ends leaves nothing
 * behind. Nothing here is logged or sent by the app.
 */
class ExportModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val files = ExportFiles(ctx.noBackupFilesDir, ctx.cacheDir)
  private val worker = Executors.newSingleThreadExecutor()

  private class Saving(val handle: String, val journal: String, val rows: String, val promise: Promise)

  /** The save whose picker is open. Touched on the UI thread only. */
  private var saving: Saving? = null

  private val results = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_FOLDER) return
      val s = saving ?: return
      saving = null
      val folder = data?.data
      if (resultCode != Activity.RESULT_OK || folder == null) s.promise.resolve("cancelled")
      else work(s.promise) { files.whole(s.handle, s.journal, s.rows)?.let { PickedFolder.saving(ctx).save(folder.toString(), it) } ?: "gone" }
    }
  }

  init { ctx.addActivityEventListener(results) }

  override fun getName() = NAME

  /** Keeps the two files on this phone: { handle, size } with the bytes of both, or null when it could not. */
  @ReactMethod
  fun keep(json: String, html: String, promise: Promise) = work(promise) {
    try {
      val kept = files.keep(json, html)
      ExportWipe.schedule(ctx)
      Arguments.createMap().apply {
        putString("handle", kept.handle)
        putDouble("size", kept.size.toDouble())
      }
    } catch (e: Exception) {
      files.wipe() // never a copy that nobody was told of, nor one without its end
      null
    }
  }

  /** "ok", "cancelled", "no_space", "gone" (the waiting copy was removed), "failed" or "left_behind" ([ExportSaving.save]). */
  @ReactMethod
  fun save(handle: String, journal: String, rows: String, promise: Promise) = work(promise) {
    if (files.whole(handle, journal, rows) == null) {
      "gone"
    } else {
      UiThreadUtil.runOnUiThread { openPicker(Saving(handle, journal, rows, promise)) }
      LATER
    }
  }

  /** "ok" once the share sheet opened, "no_space", "gone" or "failed". */
  @ReactMethod
  fun share(handle: String, journal: String, rows: String, title: String, promise: Promise) = work(promise) {
    val parts = files.whole(handle, journal, rows)
    if (parts == null) {
      "gone"
    } else if (ctx.cacheDir.usableSpace < parts.sumOf { it.bytes.size.toLong() }) {
      "no_space"
    } else {
      val uris = files.shareable(parts).map { FileProvider.getUriForFile(ctx, "${ctx.packageName}.share", it) }
      UiThreadUtil.runOnUiThread {
        promise.resolve(if (ShareSheet.open(ctx.currentActivity, uris, "*/*", title)) "ok" else "failed")
      }
      LATER
    }
  }

  private fun openPicker(next: Saving) {
    val activity = ctx.currentActivity
    if (activity == null || saving != null) return next.promise.resolve("failed")
    saving = next
    try {
      activity.startActivityForResult(Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), REQ_FOLDER)
    } catch (e: ActivityNotFoundException) {
      saving = null
      next.promise.resolve("failed")
    }
  }

  /** Runs off the caller's thread and answers with what [run] returns; [LATER] means the promise is answered elsewhere. */
  private fun work(promise: Promise, run: () -> Any?) {
    try {
      worker.execute {
        val answer = try { run() } catch (e: Exception) { if (PickedFolder.noRoom(e)) "no_space" else "failed" }
        if (answer !== LATER) promise.resolve(answer)
      }
    } catch (e: RejectedExecutionException) {
      promise.resolve("failed")
    }
  }

  override fun invalidate() {
    ctx.removeActivityEventListener(results)
    UiThreadUtil.runOnUiThread {
      saving?.promise?.resolve("cancelled")
      saving = null
    }
    worker.shutdown()
    super.invalidate()
  }

  companion object {
    const val NAME = "KokonadaExport"
    private const val REQ_FOLDER = 0x4b45
    private val LATER = Any()
  }
}

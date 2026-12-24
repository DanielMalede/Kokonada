package com.kokonadahealth.share

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.provider.DocumentsContract
import android.system.ErrnoException
import android.system.OsConstants
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.BaseActivityEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * N-11 for JS ("KokonadaExport", src/native/exportFile.ts): the copy of the person's data, saved where they choose in the
 * system's own document picker, or handed to the share sheet. No storage permission. Nothing here is logged or sent by the app.
 */
class ExportModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val files = ExportFiles(ctx.cacheDir)
  private val worker = Executors.newSingleThreadExecutor()

  private class Saving(val handle: String, val journal: String, val promise: Promise)

  /** The save whose picker is open. Touched on the UI thread only. */
  private var saving: Saving? = null

  private val results = object : BaseActivityEventListener() {
    override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
      if (requestCode != REQ_CREATE) return
      val s = saving ?: return
      saving = null
      val place = data?.data
      if (resultCode != Activity.RESULT_OK || place == null) s.promise.resolve("cancelled")
      else work(s.promise) { writeTo(place, s) }
    }
  }

  init { ctx.addActivityEventListener(results) }

  override fun getName() = NAME

  /** Keeps the server's answer on this phone: { handle, size } with the size in bytes, or null when it could not. */
  @ReactMethod
  fun keep(json: String, promise: Promise) = work(promise) {
    try {
      val kept = files.keep(json)
      Arguments.createMap().apply {
        putString("handle", kept.handle)
        putDouble("size", kept.size.toDouble())
      }
    } catch (e: Exception) {
      null
    }
  }

  /** "ok", "cancelled", "no_space", "gone" (the waiting copy was removed) or "failed". */
  @ReactMethod
  fun save(handle: String, journal: String, promise: Promise) = work(promise) {
    if (files.whole(handle, journal) == null) {
      "gone"
    } else {
      UiThreadUtil.runOnUiThread { openPicker(Saving(handle, journal, promise)) }
      LATER
    }
  }

  /** "ok" once the share sheet opened, "no_space", "gone" or "failed". */
  @ReactMethod
  fun share(handle: String, journal: String, title: String, promise: Promise) = work(promise) {
    val whole = files.whole(handle, journal)
    if (whole == null) {
      "gone"
    } else {
      val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.share", files.shareable(whole))
      UiThreadUtil.runOnUiThread {
        promise.resolve(if (ShareSheet.open(ctx.currentActivity, uri, MIME, title)) "ok" else "failed")
      }
      LATER
    }
  }

  private fun openPicker(next: Saving) {
    val activity = ctx.currentActivity
    if (activity == null || saving != null) return next.promise.resolve("failed")
    val create = Intent(Intent.ACTION_CREATE_DOCUMENT).apply {
      addCategory(Intent.CATEGORY_OPENABLE)
      type = MIME
      putExtra(Intent.EXTRA_TITLE, ExportFiles.FILE_NAME)
    }
    saving = next
    try {
      activity.startActivityForResult(create, REQ_CREATE)
    } catch (e: ActivityNotFoundException) {
      saving = null
      next.promise.resolve("failed")
    }
  }

  /** The picker made an empty document; one that could not be filled is removed again. */
  private fun writeTo(place: Uri, s: Saving): String {
    var whole = false
    try {
      val bytes = files.whole(s.handle, s.journal) ?: return "gone"
      ctx.contentResolver.openOutputStream(place, "wt")?.use { it.write(bytes) } ?: return "failed"
      whole = true
      return "ok"
    } finally {
      if (!whole) runCatching { DocumentsContract.deleteDocument(ctx.contentResolver, place) }
    }
  }

  /** Runs off the caller's thread and answers with what [run] returns; [LATER] means the promise is answered elsewhere. */
  private fun work(promise: Promise, run: () -> Any?) {
    try {
      worker.execute {
        val answer = try { run() } catch (e: Exception) { if (noRoom(e)) "no_space" else "failed" }
        if (answer !== LATER) promise.resolve(answer)
      }
    } catch (e: RejectedExecutionException) {
      promise.resolve("failed")
    }
  }

  private fun noRoom(e: Throwable): Boolean = e is IOException &&
    generateSequence<Throwable>(e) { it.cause }.take(8).any { it is ErrnoException && (it.errno == OsConstants.ENOSPC || it.errno == OsConstants.EDQUOT) }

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
    private const val MIME = "application/json"
    private const val REQ_CREATE = 0x4b45
    private val LATER = Any()
  }
}

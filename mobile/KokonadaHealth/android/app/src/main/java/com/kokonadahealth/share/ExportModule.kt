package com.kokonadahealth.share

import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.system.ErrnoException
import android.system.Os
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
 * N-11 for JS ("KokonadaExport", src/native/exportFile.ts): the copy of the person's data, saved in the folder they pick in the
 * system's own picker, or handed to the share sheet. No storage permission, and none is kept on the folder. Nothing here is
 * logged or sent by the app.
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
      else work(s.promise) { files.whole(s.handle, s.journal, s.rows)?.let { writeTo(folder, it) } ?: "gone" }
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

  /** "ok", "cancelled", "no_space", "gone" (the waiting copy was removed) or "failed". */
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

  /** Writes both files in the folder, or leaves neither: half a file, or one file of two, would look like the export. */
  private fun writeTo(tree: Uri, parts: List<ExportFiles.Part>): String {
    val resolver = ctx.contentResolver
    val folder = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree))
    val made = ArrayList<Uri>()
    var whole = false
    try {
      var left = parts.sumOf { it.bytes.size.toLong() }
      for (part in parts) {
        val place = DocumentsContract.createDocument(resolver, folder, part.mime, part.name) ?: return "failed"
        made += place
        val opened = resolver.openFileDescriptor(place, "w") ?: return "failed"
        ParcelFileDescriptor.AutoCloseOutputStream(opened).use {
          if (freeAt(opened) < left) return "no_space"
          it.write(part.bytes)
        }
        left -= part.bytes.size
      }
      whole = true
      return "ok"
    } finally {
      if (!whole) made.forEach { remove(it) }
    }
  }

  /** The room where the file lies. A folder that is not on a disk of this phone does not say, and then the write finds out. */
  private fun freeAt(opened: ParcelFileDescriptor): Long = try {
    Os.fstatvfs(opened.fileDescriptor).let { if (it.f_blocks > 0) it.f_bavail * it.f_frsize else Long.MAX_VALUE }
  } catch (e: ErrnoException) {
    Long.MAX_VALUE
  }

  /** Deletes the document; where the folder's owner refuses that, at least empties it. */
  private fun remove(place: Uri) {
    val gone = runCatching { DocumentsContract.deleteDocument(ctx.contentResolver, place) }.getOrDefault(false)
    if (!gone) runCatching { ctx.contentResolver.openOutputStream(place, "wt")?.close() }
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
    private const val REQ_FOLDER = 0x4b45
    private val LATER = Any()
  }
}

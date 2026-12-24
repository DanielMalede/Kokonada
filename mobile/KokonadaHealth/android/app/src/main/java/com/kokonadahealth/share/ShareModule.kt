package com.kokonadahealth.share

import android.annotation.TargetApi
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil
import java.io.IOException
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException

/**
 * The picture of a moment for JS ("KokonadaShare", src/native/share.ts): saved to the phone's photos, or handed to the
 * system share sheet. It receives the PNG and nothing about the moment. Nothing here is logged, and nothing is sent by
 * the app: the person picks the receiving app in the system's own sheet.
 */
class ShareModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val files = ShareFiles(ctx.cacheDir)
  private val worker = Executors.newSingleThreadExecutor()

  override fun getName() = NAME

  /**
   * "ok", "denied" (the phone refused to store it) or "failed". Android 10 and up needs no permission for the app's own
   * photos; below that it would, the app asks for none, and JS never calls this there (canSave).
   */
  @ReactMethod
  fun saveImage(pngBase64: String, promise: Promise) = work(promise) {
    val png = PngCleaner.fromBase64(pngBase64)
    promise.resolve(if (png == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) "failed" else savePhoto(png))
  }

  /** "ok" once the share sheet opened, or "failed". A new share removes the file of the one before it. */
  @ReactMethod
  fun shareImage(pngBase64: String, title: String, promise: Promise) = work(promise) {
    val png = PngCleaner.fromBase64(pngBase64)
    if (png == null) {
      promise.resolve("failed")
    } else {
      val uri = FileProvider.getUriForFile(ctx, "${ctx.packageName}.share", files.write(png))
      UiThreadUtil.runOnUiThread {
        val opened = openShareSheet(uri, title)
        if (!opened) work(promise) { files.wipe(); promise.resolve("failed") } else promise.resolve("ok")
      }
    }
  }

  /** Removes the shared file now: sign-out and account deletion. */
  @ReactMethod
  fun clearShared(promise: Promise) = work(promise) {
    files.wipe()
    promise.resolve(null)
  }

  private fun work(promise: Promise, run: () -> Unit) {
    try {
      worker.execute { try { run() } catch (e: Exception) { promise.resolve("failed") } }
    } catch (e: RejectedExecutionException) {
      promise.resolve("failed")
    }
  }

  private fun openShareSheet(uri: Uri, title: String): Boolean {
    val activity = ctx.currentActivity ?: return false
    val send = Intent(Intent.ACTION_SEND).apply {
      type = MIME
      putExtra(Intent.EXTRA_STREAM, uri)
      // The read grant follows the clip; the share sheet draws its preview from it.
      clipData = ClipData.newRawUri(null, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    return try {
      activity.startActivity(Intent.createChooser(send, title))
      true
    } catch (e: RuntimeException) {
      false
    }
  }

  @TargetApi(Build.VERSION_CODES.Q)
  private fun savePhoto(png: ByteArray): String {
    for (name in ShareFiles.photoNames()) {
      try {
        if (storePhoto(name, png)) return "ok"
      } catch (e: SecurityException) {
        return "denied"
      } catch (e: IOException) {
        return "failed" // no room, or the volume is gone: another name would not help
      } catch (e: RuntimeException) {
        // The name was refused: the next one is tried.
      }
    }
    return "failed"
  }

  /** Writes one photo in Pictures/Kokonada, hidden from other apps until it is whole. False when it was not taken in. */
  @TargetApi(Build.VERSION_CODES.Q)
  private fun storePhoto(name: String, png: ByteArray): Boolean {
    val resolver = ctx.contentResolver
    val values = ContentValues().apply {
      put(MediaStore.MediaColumns.DISPLAY_NAME, name)
      put(MediaStore.MediaColumns.MIME_TYPE, MIME)
      put(MediaStore.MediaColumns.RELATIVE_PATH, "${Environment.DIRECTORY_PICTURES}/Kokonada")
      put(MediaStore.MediaColumns.IS_PENDING, 1)
    }
    val photo = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values) ?: return false
    var whole = false
    try {
      resolver.openOutputStream(photo)?.use { it.write(png) } ?: throw IOException("the photo cannot be written")
      val shown = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
      whole = resolver.update(photo, shown, null, null) == 1
      return whole
    } finally {
      if (!whole) runCatching { resolver.delete(photo, null, null) }
    }
  }

  override fun invalidate() {
    worker.shutdown()
    super.invalidate()
  }

  companion object {
    const val NAME = "KokonadaShare"
    private const val MIME = "image/png"
  }
}

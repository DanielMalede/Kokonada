package com.kokonadahealth.glass

import android.graphics.Bitmap
import android.graphics.Rect
import android.os.Handler
import android.os.HandlerThread
import android.view.PixelCopy
import android.view.Window
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.UiThreadUtil

/**
 * N-15 for JS ("KokonadaFrost", src/native/frostCopy.ts, MB-886). The screen behind a sheet, a dialog or a toast, for its glass:
 * PixelCopy reads this app's own window as last drawn and scales it on the GPU into a bitmap of the frost's grid (one cell is
 * 4 dp, some 20 000 cells). The window and its size are read on the main thread, where a view may be touched; the copy is asked
 * for on the module's own thread, because on API 26 to 33 PixelCopy.request waits for the readback in the thread that calls it
 * (RA-A34), and its answer comes on that thread too. The cells go back as ints in memory and the bitmap is recycled at once: no
 * file, no base64, nothing kept, nothing logged. Only our own activity's window, no permission. On any failure it answers null
 * and JS pictures the screen the old way. A reload that drops the thread may leave a call unanswered; JS's wait covers that.
 */
class FrostModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val thread = HandlerThread("KokonadaFrost").apply { start() }
  private val handler = Handler(thread.looper)

  override fun getName() = NAME

  override fun invalidate() {
    thread.quitSafely()
    super.invalidate()
  }

  @ReactMethod
  fun copyWindow(x: Double, y: Double, width: Double, height: Double, cols: Double, rows: Double, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      try {
        val window = ctx.currentActivity?.window ?: return@runOnUiThread promise.resolve(null)
        val decor = window.peekDecorView() ?: return@runOnUiThread promise.resolve(null)
        val grid = FrostGrid.of(x, y, width, height, cols, rows, ctx.resources.displayMetrics.density, decor.width, decor.height)
          ?: return@runOnUiThread promise.resolve(null)
        if (!handler.post { copy(window, grid, promise) }) promise.resolve(null)
      } catch (e: RuntimeException) {
        promise.resolve(null)
      }
    }
  }

  /** On the module's own thread. */
  private fun copy(window: Window, grid: FrostGrid, promise: Promise) {
    val bitmap = try {
      Bitmap.createBitmap(grid.cols, grid.rows, Bitmap.Config.ARGB_8888)
    } catch (e: RuntimeException) {
      return promise.resolve(null)
    }
    try {
      PixelCopy.request(window, Rect(grid.left, grid.top, grid.right, grid.bottom), bitmap, { result ->
        try {
          if (result != PixelCopy.SUCCESS) {
            promise.resolve(null)
          } else {
            val cells = IntArray(grid.cols * grid.rows)
            bitmap.getPixels(cells, 0, grid.cols, 0, 0, grid.cols, grid.rows)
            promise.resolve(Arguments.createArray().apply { cells.forEach { pushInt(it) } })
          }
        } catch (e: RuntimeException) {
          promise.resolve(null)
        } finally {
          bitmap.recycle()
        }
      }, handler)
    } catch (e: RuntimeException) {
      // A window with no surface yet, or one already gone: PixelCopy refuses at once and the listener never runs.
      bitmap.recycle()
      promise.resolve(null)
    }
  }

  companion object { const val NAME = "KokonadaFrost" }
}

package com.kokonadahealth.glass

import kotlin.math.roundToInt

/**
 * MB-886. What JS asks to copy, checked before anything is drawn: a box in dp from measureInWindow, the grid it wants back, the
 * screen's density and the window's size in px. measureInWindow already counts from the window's corner (RootViewUtil under edge to
 * edge), so the box is only scaled, never moved by the root's place again (RA-A35). Null on anything that is not a real, small,
 * in-window request, and JS then pictures the screen as before.
 */
data class FrostGrid(val left: Int, val top: Int, val right: Int, val bottom: Int, val cols: Int, val rows: Int) {
  companion object {
    /** Twice the cells of a 4 dp grid on a large tablet; anything bigger is not a frost grid. */
    const val MAX_CELLS = 1 shl 18

    fun of(
      x: Double, y: Double, width: Double, height: Double, cols: Double, rows: Double,
      density: Float, windowWidth: Int, windowHeight: Int,
    ): FrostGrid? {
      if (!listOf(x, y, width, height, cols, rows).all { it.isFinite() }) return null
      if (!density.isFinite() || density <= 0f || width <= 0.0 || height <= 0.0) return null
      if (cols != Math.floor(cols) || rows != Math.floor(rows) || cols < 1.0 || rows < 1.0) return null
      if (cols * rows > MAX_CELLS) return null
      val left = (x * density).roundToInt()
      val top = (y * density).roundToInt()
      val right = ((x + width) * density).roundToInt()
      val bottom = ((y + height) * density).roundToInt()
      // A turned phone or a resized window: the box JS measured is no longer this window's.
      if (left < 0 || top < 0 || right > windowWidth || bottom > windowHeight || right <= left || bottom <= top) return null
      return FrostGrid(left, top, right, bottom, cols.toInt(), rows.toInt())
    }
  }
}

package com.kokonadahealth.glass

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/**
 * MB-886: the copy is asked for only a real, small box inside this window; anything else is null and JS takes the old way.
 * The box comes from measureInWindow, which already counts from the window's corner (RootViewUtil under edge to edge), so it is
 * only scaled to px, never moved again (RA-A35).
 */
class FrostGridTest {
  private fun grid(
    x: Double = 0.0, y: Double = 0.0, w: Double = 390.0, h: Double = 844.0, cols: Double = 98.0, rows: Double = 211.0,
    density: Float = 2.75f, ww: Int = 1073, wh: Int = 2321,
  ) = FrostGrid.of(x, y, w, h, cols, rows, density, ww, wh)

  @Test fun theWholeScreen_inPx() {
    assertEquals(FrostGrid(0, 0, 1073, 2321, 98, 211), grid())
  }

  @Test fun aBoxInTheWindow_isOnlyScaled_neverMovedAgain() {
    assertEquals(FrostGrid(28, 55, 138, 165, 10, 10), grid(x = 10.0, y = 20.0, w = 40.0, h = 40.0, cols = 10.0, rows = 10.0))
  }

  @Test fun aTurnedPhone_theBoxNoLongerFits() {
    assertNull(grid(ww = 2321, wh = 1073))
  }

  @Test fun nothingThatIsNotAGrid() {
    assertNull(grid(w = 0.0))
    assertNull(grid(h = -1.0))
    assertNull(grid(x = Double.NaN))
    assertNull(grid(w = Double.POSITIVE_INFINITY))
    assertNull(grid(cols = 0.0))
    assertNull(grid(rows = 2.5))
    assertNull(grid(density = 0f))
    assertNull(grid(x = -1.0))
  }

  @Test fun notMoreThanAFrostGrid() {
    assertNull(grid(cols = 1024.0, rows = 1024.0))
  }
}

package com.kokonadahealth.text

import android.content.Context
import android.graphics.Canvas
import com.facebook.react.views.text.ReactTextView

/**
 * React Native 0.88 draws underlines and strike-throughs (CanvasEffectSpan) only on ReactTextView.onDraw's
 * laid-out branch. When Android drops a TextView's layout (onConfigurationChanged on a dark-mode switch, a
 * rotation or a resize, and some setters), RN's fallback draws plain `super.onDraw` with no effect spans, and
 * RN never re-measures the view (ReactViewGroup swallows requestLayout). This view rebuilds the dropped layout
 * through measure at its own size, the path the mount used, so RN takes its normal branch and draws the spans.
 * UI-600 (UI-573, UI-529); __tests__/nativeTextUnderline.test.ts trips when the installed RN changes this.
 */
class KokonadaTextView(context: Context) : ReactTextView(context) {

  override fun onDraw(canvas: Canvas) {
    if (layout == null && spanned != null && width > 0 && height > 0) {
      // Without forceLayout, measure may serve its cache for unchanged specs and never rebuild the layout.
      // Not through TextView.onPreDraw: it would also scroll the text into view (bringTextIntoView). measure
      // itself may register the pre-draw listener (movable or overflowing text), exactly as Fabric's mount does.
      forceLayout()
      measure(
        MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
        MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY),
      )
      // Same bounds: clears the layout-required state; RN's onLayout is a no-op.
      layout(left, top, right, bottom)
    }
    super.onDraw(canvas)
  }
}

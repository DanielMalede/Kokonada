package com.kokonadahealth.text

import android.text.Spannable
import android.text.style.UnderlineSpan
import com.facebook.react.views.text.ReactTextViewManagerCallback
import com.facebook.react.views.text.internal.span.CanvasEffectSpan

/**
 * Swaps React Native's underline span for Android's own, as RN builds each Text's Spannable. RN 0.88 draws an
 * underline itself (TextDecorationStyle.kt's drawSpannedDecoration), running the first line from the text's start to
 * the line's right edge and the last line from the line's left edge to the text's end: in right-to-left text both are
 * zero-length, so a Hebrew link that wraps loses its underline. Android's UnderlineSpan is drawn per run by
 * Layout.draw, in either direction and on every draw path. It draws solid, in the text colour, which is why the app
 * uses no textDecorationColor or textDecorationStyle. RN's span class is internal, so it is matched by name.
 * UI-601; __tests__/nativeTextUnderline.test.ts trips when the installed RN changes any of this.
 */
object UnderlineSpanNormalizer : ReactTextViewManagerCallback {

  const val RN_UNDERLINE_SPAN: String = "com.facebook.react.views.text.internal.span.ReactUnderlineSpan"

  override fun onPostProcessSpannable(text: Spannable) {
    for (span in text.getSpans(0, text.length, CanvasEffectSpan::class.java)) {
      if (span.javaClass.name != RN_UNDERLINE_SPAN) continue
      val start = text.getSpanStart(span)
      val end = text.getSpanEnd(span)
      val flags = text.getSpanFlags(span)
      text.removeSpan(span)
      text.setSpan(UnderlineSpan(), start, end, flags)
    }
  }
}

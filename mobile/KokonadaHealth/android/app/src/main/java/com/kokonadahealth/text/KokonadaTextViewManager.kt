package com.kokonadahealth.text

import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.text.ReactTextView
import com.facebook.react.views.text.ReactTextViewManager

/**
 * RN's own RCTText manager in every respect but the view it creates (KokonadaTextView) and the callback it is built
 * with (UnderlineSpanNormalizer, UI-601).
 */
class KokonadaTextViewManager : ReactTextViewManager(UnderlineSpanNormalizer) {

  override fun createViewInstance(context: ThemedReactContext): ReactTextView = KokonadaTextView(context)
}

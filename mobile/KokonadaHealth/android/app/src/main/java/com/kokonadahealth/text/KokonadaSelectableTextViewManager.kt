package com.kokonadahealth.text

import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.views.text.ReactTextView
import com.facebook.react.views.text.ReactTextViewManager

/**
 * RN's SelectableTextViewManager with the app's view. RN's class is final, and all it does is rename a
 * ReactTextViewManager "RCTSelectableText", so this does the same. Used only while enablePreparedTextLayout is on,
 * when selectable Text mounts RCTSelectableText (still a TextView) instead of RCTText. Built with
 * UnderlineSpanNormalizer, as KokonadaTextViewManager is (UI-601).
 */
class KokonadaSelectableTextViewManager : ReactTextViewManager(UnderlineSpanNormalizer) {

  override fun getName(): String = REACT_CLASS

  override fun createViewInstance(context: ThemedReactContext): ReactTextView = KokonadaTextView(context)

  companion object {
    const val REACT_CLASS: String = "RCTSelectableText"
  }
}

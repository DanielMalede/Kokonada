package com.kokonadahealth.text

import com.facebook.react.ReactPackage
import com.facebook.react.ViewManagerOnDemandReactPackage
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.internal.featureflags.ReactNativeFeatureFlags
import com.facebook.react.uimanager.ViewManager

/**
 * Registers the app's text view under RN's text names. The bridgeless resolver asks the on-demand packages in list
 * order and keeps the first non-null answer, so this package sits at index 0 of MainApplication's list, ahead of
 * MainReactPackage.
 *
 * While enablePreparedTextLayout is off (RN's default), Text and selectable Text both mount "RCTText", and this
 * package answers it. While the flag is on, "RCTText" becomes RN's PreparedLayoutTextView, a ViewGroup with no
 * TextView layout to drop, so RN's own manager serves it; but selectable Text then mounts "RCTSelectableText",
 * still a ReactTextView with the defect, and this package answers that instead.
 */
class KokonadaTextPackage : ReactPackage, ViewManagerOnDemandReactPackage {

  // The resolver never asks an on-demand package for its eager list; a later package would win it anyway.
  override fun createViewManagers(
    reactContext: ReactApplicationContext,
  ): List<ViewManager<in Nothing, in Nothing>> = emptyList()

  override fun getViewManagerNames(reactContext: ReactApplicationContext): Collection<String> =
    if (preparedTextLayout()) listOf(KokonadaSelectableTextViewManager.REACT_CLASS) else listOf(RCT_TEXT)

  override fun createViewManager(
    reactContext: ReactApplicationContext,
    viewManagerName: String,
  ): ViewManager<in Nothing, in Nothing>? =
    when {
      viewManagerName == RCT_TEXT && !preparedTextLayout() -> KokonadaTextViewManager()
      viewManagerName == KokonadaSelectableTextViewManager.REACT_CLASS && preparedTextLayout() ->
        KokonadaSelectableTextViewManager()
      else -> null
    }

  private fun preparedTextLayout(): Boolean = ReactNativeFeatureFlags.enablePreparedTextLayout()

  private companion object {
    private const val RCT_TEXT = "RCTText"
  }
}

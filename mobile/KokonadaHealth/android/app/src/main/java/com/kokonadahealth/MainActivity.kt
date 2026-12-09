package com.kokonadahealth

import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import androidx.core.view.WindowInsetsControllerCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory
import com.zoontek.rnbootsplash.RNBootSplash
import dev.matinzd.healthconnect.permissions.HealthConnectPermissionDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "KokonadaHealth"

  override fun onCreate(savedInstanceState: Bundle?) {
    // LA (B1 P1 charter §2 Native): a launch from Recents re-delivers the intent the task was started with,
    // deep link included, so an old OAuth return (kokonada://integrations?...) would replay. Its data is
    // dropped before React Native reads it (super.onCreate, then Linking.getInitialURL).
    clearHistoryLaunchData(intent)
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    RNBootSplash.init(this, R.style.BootTheme)
    super.onCreate(savedInstanceState)
    // Required so Health Connect permission-contract results route back to RN.
    HealthConnectPermissionDelegate.setPermissionDelegate(this)
  }

  /**
   * The window is edge to edge (gradle.properties edgeToEdgeEnabled, UI-528), and the system-bar icons follow
   * the face. The theme (the styles.xml of each values directory) and React Native's enableEdgeToEdge set them once, at creation;
   * the manifest's configChanges includes uiMode, so a live light/dark switch never recreates this activity
   * and they would go stale. Re-apply them here from the new uiMode. The contrast scrim of three-button
   * navigation is left as the theme set it (enforceNavigationBarContrast, never false).
   */
  @Suppress("DEPRECATION") // Window.navigationBarColor, used below API 29 only
  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    val lightFace =
        (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) != Configuration.UI_MODE_NIGHT_YES
    WindowInsetsControllerCompat(window, window.decorView).run {
      isAppearanceLightStatusBars = lightFace
      isAppearanceLightNavigationBars = lightFace
    }
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      // Below API 29 there is no contrast scrim: enableEdgeToEdge paints the bar with a semi-opaque scrim
      // per face (React Native's WindowUtil.kt values), so it must turn with the icons.
      window.navigationBarColor = if (lightFace) LIGHT_NAV_SCRIM else DARK_NAV_SCRIM
    }
  }

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /** Drops a launch-from-history intent's data (its deep link); the launch itself goes on. */
  private fun clearHistoryLaunchData(launch: Intent?) {
    if (launch != null && launch.data != null && isHistoryLaunch(launch.flags)) {
      launch.data = null
      setIntent(launch)
    }
  }

  private companion object {
    /** The activity was started from Recents, not by a fresh intent. */
    fun isHistoryLaunch(flags: Int): Boolean = (flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0

    // React Native's own pre-API-29 navigation-bar scrims (WindowUtil.kt LightNavigationBarColor and
    // DarkNavigationBarColor), which are internal to it.
    val LIGHT_NAV_SCRIM: Int = Color.argb(0xe6, 0xFF, 0xFF, 0xFF)
    val DARK_NAV_SCRIM: Int = Color.argb(0x80, 0x1b, 0x1b, 0x1b)
  }
}

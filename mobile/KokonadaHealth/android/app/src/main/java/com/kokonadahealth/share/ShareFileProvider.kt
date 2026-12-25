package com.kokonadahealth.share

import android.app.Activity
import android.app.Application
import android.os.Bundle
import androidx.core.content.FileProvider
import kotlin.concurrent.thread

/**
 * Serves the one picture in cache/share and the two files of an export in cache/export to the app the person picked
 * (res/xml/share_paths.xml allows nothing else). A class of our own, so its manifest entry can never merge with a
 * library's FileProvider.
 *
 * It also keeps the time limits of [ShareFiles] and [ExportFiles]. Android creates it with every start of the process, before any
 * activity, so they hold even when JS never touches the share module.
 */
class ShareFileProvider : FileProvider() {
  override fun onCreate(): Boolean {
    val made = super.onCreate()
    (context?.applicationContext as? Application)?.registerActivityLifecycleCallbacks(OnResume)
    return made
  }

  private object OnResume : Application.ActivityLifecycleCallbacks {
    override fun onActivityResumed(activity: Activity) {
      val app = activity.applicationContext
      thread(name = "kokonada-share-wipe", isDaemon = true) {
        runCatching { ShareFiles(app.cacheDir).wipeStale() }
        runCatching { ExportFiles(app.noBackupFilesDir, app.cacheDir).wipeStale() }
        runCatching { PickedFolder.saving(app).recover() }
      }
    }

    override fun onActivityCreated(activity: Activity, savedInstanceState: Bundle?) {}
    override fun onActivityStarted(activity: Activity) {}
    override fun onActivityPaused(activity: Activity) {}
    override fun onActivityStopped(activity: Activity) {}
    override fun onActivitySaveInstanceState(activity: Activity, outState: Bundle) {}
    override fun onActivityDestroyed(activity: Activity) {}
  }
}

package com.kokonadahealth.share

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri

/** The system's own share sheet over one file of [ShareFileProvider]; the person picks the app that gets it. */
internal object ShareSheet {
  /** True once it opened. Call it on the UI thread. */
  fun open(activity: Activity?, uri: Uri, mime: String, title: String): Boolean {
    if (activity == null) return false
    val send = Intent(Intent.ACTION_SEND).apply {
      type = mime
      putExtra(Intent.EXTRA_STREAM, uri)
      // The read grant follows the clip; the share sheet draws its preview from it.
      clipData = ClipData.newRawUri(null, uri)
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    return try {
      activity.startActivity(Intent.createChooser(send, title))
      true
    } catch (e: RuntimeException) {
      false
    }
  }
}

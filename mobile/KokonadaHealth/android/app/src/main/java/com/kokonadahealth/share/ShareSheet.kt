package com.kokonadahealth.share

import android.app.Activity
import android.content.ClipData
import android.content.Intent
import android.net.Uri

/** The system's own share sheet over files of [ShareFileProvider]; the person picks the app that gets them. */
internal object ShareSheet {
  /** True once it opened. Call it on the UI thread. */
  fun open(activity: Activity?, uris: List<Uri>, mime: String, title: String): Boolean {
    if (activity == null) return false
    val send = Intent(if (uris.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
      type = mime
      if (uris.size == 1) putExtra(Intent.EXTRA_STREAM, uris[0]) else putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris))
      // The read grant follows the clip; the share sheet draws its preview from it.
      clipData = ClipData.newRawUri(null, uris[0]).apply { uris.drop(1).forEach { addItem(ClipData.Item(it)) } }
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

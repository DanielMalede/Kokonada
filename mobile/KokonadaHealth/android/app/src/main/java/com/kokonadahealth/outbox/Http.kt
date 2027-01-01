package com.kokonadahealth.outbox

import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL

data class HttpSpec(val method: String, val url: String, val headers: Map<String, String>, val body: String?)

/** status -1: no answer (no network, refused, timed out). [left] false: there was no connection, so nothing left the phone. Never throws. */
data class HttpResult(val status: Int, val body: String?, val left: Boolean = true)

fun interface HttpExecutor {
  fun execute(spec: HttpSpec): HttpResult
}

/**
 * The native layer's HTTP: HttpURLConnection, no redirects (a token never follows one), short timeouts, a body
 * read capped at 64 KiB. Used by the outbox worker and by the notification's offer answers, both of which must
 * work with the JS host paused or gone.
 */
object JdkHttp : HttpExecutor {
  private const val MAX_BODY = 64 * 1024

  override fun execute(spec: HttpSpec): HttpResult {
    var conn: HttpURLConnection? = null
    var left = false
    return try {
      conn = (URL(spec.url).openConnection() as HttpURLConnection).apply {
        requestMethod = spec.method
        instanceFollowRedirects = false
        connectTimeout = 15_000
        readTimeout = 20_000
        useCaches = false
        for ((k, v) in spec.headers) setRequestProperty(k, v)
      }
      if (spec.body != null) conn.doOutput = true
      conn.connect()
      left = true
      if (spec.body != null) {
        conn.outputStream.use { it.write(spec.body.toByteArray(Charsets.UTF_8)) }
      }
      val status = conn.responseCode
      val stream = if (status >= 400) conn.errorStream else conn.inputStream
      val text = stream?.use { s ->
        val buf = s.readNBytesCompat(MAX_BODY)
        String(buf, Charsets.UTF_8)
      }
      HttpResult(status, text)
    } catch (_: IOException) {
      HttpResult(-1, null, left)
    } catch (_: IllegalArgumentException) {
      HttpResult(-1, null, left)
    } finally {
      conn?.disconnect()
    }
  }

  private fun java.io.InputStream.readNBytesCompat(max: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream()
    val buf = ByteArray(8192)
    while (out.size() < max) {
      val n = read(buf, 0, minOf(buf.size, max - out.size()))
      if (n < 0) break
      out.write(buf, 0, n)
    }
    return out.toByteArray()
  }
}

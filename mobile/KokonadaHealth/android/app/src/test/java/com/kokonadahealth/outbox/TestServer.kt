package com.kokonadahealth.outbox

import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.SocketException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.LinkedBlockingQueue
import kotlin.concurrent.thread

/**
 * A real HTTP/1.1 server on 127.0.0.1 for the unit tests (the unit-test classpath has no com.sun.net.httpserver):
 * it reads each request off a real socket (request line, headers, a Content-Length body), records it (method,
 * raw path with query, lower-cased headers, body) and answers from a queue of scripted replies, the last one
 * repeating. Not a mock: the code under test opens a real connection and speaks real HTTP to it.
 */
class TestServer : AutoCloseable {
  data class Req(val method: String, val rawPath: String, val headers: Map<String, String>, val body: String)

  val requests = CopyOnWriteArrayList<Req>()
  private val replies = LinkedBlockingQueue<Pair<Int, String>>()
  @Volatile private var last: Pair<Int, String> = 500 to ""
  private val socket = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))

  init {
    thread(isDaemon = true, name = "test-http") {
      while (!socket.isClosed) {
        val client = try { socket.accept() } catch (_: SocketException) { break }
        client.use { c ->
          val input = BufferedInputStream(c.getInputStream())
          val head = readHead(input) ?: return@use
          val lines = head.split("\r\n")
          val (method, target) = lines[0].split(" ").let { it[0] to it[1] }
          val headers = lines.drop(1).filter { it.contains(':') }
            .associate { it.substringBefore(':').trim().lowercase() to it.substringAfter(':').trim() }
          val len = headers["content-length"]?.toIntOrNull() ?: 0
          val body = ByteArray(len).also { b -> var off = 0; while (off < len) { val n = input.read(b, off, len - off); if (n < 0) break; off += n } }
          requests += Req(method, target, headers, body.toString(Charsets.UTF_8))
          val (status, text) = replies.poll()?.also { last = it } ?: last
          val bytes = text.toByteArray(Charsets.UTF_8)
          val out = c.getOutputStream()
          out.write("HTTP/1.1 $status X\r\nContent-Type: application/json\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n".toByteArray())
          out.write(bytes)
          out.flush()
        }
      }
    }
  }

  private fun readHead(input: InputStream): String? {
    val buf = ByteArrayOutputStream()
    var matched = 0
    val end = byteArrayOf(13, 10, 13, 10)
    while (matched < 4) {
      val b = input.read()
      if (b < 0) return null
      buf.write(b)
      matched = if (b.toByte() == end[matched]) matched + 1 else if (b == 13) 1 else 0
    }
    return buf.toString(Charsets.ISO_8859_1.name()).trimEnd()
  }

  val base: String get() = "http://127.0.0.1:${socket.localPort}"

  fun reply(status: Int, body: String = "") { replies.add(status to body); last = status to body }

  override fun close() = socket.close()
}

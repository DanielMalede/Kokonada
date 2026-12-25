package com.kokonadahealth.outbox

import java.io.File
import java.io.FileOutputStream
import java.nio.file.Files
import java.nio.file.StandardCopyOption
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

/** One account's queue as read from disk: its items (an absent file is empty), or a file that failed to decrypt. */
sealed class QueueRead {
  data class Items(val items: List<OutboxItem>) : QueueRead()
  object Unreadable : QueueRead()
}

/**
 * N-02 store: one AES-GCM file per account for its queue (`q-<key>`) and one for its erase token (`t-<key>`),
 * plus the signed-in marker (`s`) and the accounts index, under [dir] (noBackupFilesDir on the phone, so none is
 * backed up or transferred). The key in a file name is a SHA-256 of the account id ([keyOf]), never the id; the
 * account id is also the AEAD's associated data, so one account's file can never be read as another's.
 *
 * A file that fails to decrypt (security review of #381, F2: a replaced Keystore key, a damaged file) is never
 * read as empty and never overwritten: it is moved aside to `<name>.unreadable-<n>`, intact, and a queue found
 * so is reported once through [onUnreadable] (the app re-queues what it still needs). Only a wrong tag or a file too
 * short to hold one counts (RA-B5): a key store that fails for a moment makes the call throw, nothing is moved or
 * reported, and the caller retries. Writes go to a temp file, fsynced, that atomically replaces the old one (RA-B13).
 *
 * RA-17: [onUnreadable] is a live event, and the first reader of an unreadable file is often WorkManager's
 * cold-start worker, with no React instance to hear it. So every report is also kept (encrypted, under [dir],
 * so never backed up) until JS takes it with [takeUnreadable].
 *
 * MB-432: a report is told and handed over only while its own account is the signed-in one ([signedIn]); any other waits
 * for that account's next sign-in, or goes with [forgetAccount].
 */
class OutboxStore(
  private val dir: File,
  private val crypto: AesGcm,
  private val onUnreadable: (accountId: String) -> Unit = {},
) {
  private val lock = Any()

  init { dir.mkdirs() }

  /** The file-name and work key of an account: a SHA-256 prefix, never the id. */
  fun keyOf(accountId: String): String =
    MessageDigest.getInstance("SHA-256").digest(accountId.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }.take(32)

  private fun qFile(acc: String) = File(dir, "q-" + keyOf(acc))
  private fun tFile(acc: String) = File(dir, "t-" + keyOf(acc))
  private fun dFile(acc: String) = File(dir, "d-" + keyOf(acc))
  private val index = File(dir, "accounts")
  private val signedInFile = File(dir, "s")
  private val reportsFile = File(dir, "unreadable-reports")

  private sealed class Raw {
    object Absent : Raw()
    object Unreadable : Raw()
    data class Text(val text: String) : Raw()
  }

  private fun open(f: File, aad: String): Raw {
    if (!f.isFile) return Raw.Absent
    val plain = crypto.open(f.readBytes(), aad.toByteArray(Charsets.UTF_8)) ?: return Raw.Unreadable
    return Raw.Text(plain.toString(Charsets.UTF_8))
  }

  /** Reads [f]; an unreadable file is moved aside (never left to be overwritten) and reads as unreadable once. */
  private fun read(f: File, aad: String): Raw {
    val r = open(f, aad)
    if (r is Raw.Unreadable) setAside(f)
    return r
  }

  private fun setAside(f: File) {
    var n = 1
    while (File(dir, "${f.name}.unreadable-$n").exists()) n++
    Files.move(f.toPath(), File(dir, "${f.name}.unreadable-$n").toPath(), StandardCopyOption.ATOMIC_MOVE)
  }

  private fun write(f: File, aad: String, text: String) {
    if (open(f, aad) is Raw.Unreadable) setAside(f)
    val tmp = File(dir, f.name + ".tmp")
    // RA-B13: the bytes are on the disk (fsync) before the rename makes them the file; a phone that loses power right
    // after would otherwise keep an empty file under the real name, which reads as unreadable (RA-B5).
    FileOutputStream(tmp).use { out ->
      out.write(crypto.seal(text.toByteArray(Charsets.UTF_8), aad.toByteArray(Charsets.UTF_8)))
      out.flush()
      out.fd.sync()
    }
    Files.move(tmp.toPath(), f.toPath(), StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING)
  }

  private fun textOf(r: Raw): String? = (r as? Raw.Text)?.text

  fun accounts(): Set<String> = synchronized(lock) { accountsRaw().filter { items(it).isNotEmpty() }.toSet() }

  private fun setAccounts(set: Set<String>) = write(index, "accounts", JSONArray(set.toList()).toString())

  private fun accountsRaw(): Set<String> {
    val read = read(index, "accounts")
    // RA-11: the index failed to decrypt (moved aside by read): no work key maps back to an account any more.
    // Report it with a sentinel, the index belonging to no account, so the app re-queues what it still needs.
    if (read is Raw.Unreadable) report(INDEX_UNREADABLE)
    val raw = textOf(read) ?: return emptySet()
    val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptySet()
    return (0 until arr.length()).map { arr.getString(it) }.toSet()
  }

  /** Keeps the report for JS (RA-17), then tells the live listener if it is the signed-in account's. A store that cannot keep it still tells it. */
  private fun report(accountId: String) {
    runCatching { keepReports(pendingReports() + accountId) }
    if (accountId in reportsFor(signedIn())) onUnreadable(accountId)
  }

  private fun keepReports(all: Set<String>) {
    if (all.isEmpty()) reportsFile.delete() else write(reportsFile, REPORTS_AAD, JSONArray(all.sorted()).toString())
  }

  /** What a session may hear of: its own account, and the index, read as that account's queue. Signed out: nothing. */
  private fun reportsFor(signedIn: String?): Set<String> = if (signedIn == null) emptySet() else setOf(signedIn, INDEX_UNREADABLE)

  private fun pendingReports(): Set<String> = when (val r = open(reportsFile, REPORTS_AAD)) {
    Raw.Absent -> emptySet()
    // The list itself failed to decrypt: whose queue it named is lost, so every account is to be re-queued.
    Raw.Unreadable -> setOf(INDEX_UNREADABLE)
    is Raw.Text -> runCatching { JSONArray(r.text).let { a -> (0 until a.length()).map { a.getString(it) }.toSet() } }
      .getOrDefault(setOf(INDEX_UNREADABLE))
  }

  /**
   * RA-17, MB-432: the signed-in account's unreadable reports (its id, or [INDEX_UNREADABLE]) not yet handed to JS, each
   * exactly once: they are cleared here. Another account's stay, and signed out there is nothing to take.
   */
  fun takeUnreadable(): List<String> = synchronized(lock) {
    val pending = pendingReports()
    val mine = pending intersect reportsFor(signedIn())
    if (mine.isNotEmpty()) keepReports(pending - mine)
    mine.sorted()
  }

  /** The account whose [keyOf] is [key], among the accounts with a queue (the worker's input carries only the key). */
  fun accountForKey(key: String): String? = synchronized(lock) { accountsRaw().firstOrNull { keyOf(it) == key } }

  /** True when the queue file for [key] exists, whether or not the index still names its account (RA-11). */
  fun hasQueueFile(key: String): Boolean = synchronized(lock) { File(dir, "q-$key").isFile }

  /** The account's queue, or Unreadable when its file failed to decrypt (moved aside and reported, once). */
  fun queue(accountId: String): QueueRead = synchronized(lock) {
    when (val r = read(qFile(accountId), "q:$accountId")) {
      Raw.Absent -> QueueRead.Items(emptyList())
      Raw.Unreadable -> { report(accountId); QueueRead.Unreadable }
      is Raw.Text -> {
        val arr = runCatching { JSONArray(r.text) }.getOrNull() ?: JSONArray()
        QueueRead.Items((0 until arr.length()).mapNotNull { runCatching { OutboxItem.fromJson(arr.getJSONObject(it)) }.getOrNull() }
          .filter { it.accountId == accountId })
      }
    }
  }

  /** The items to work on. An unreadable queue has been moved aside by [queue], so nothing of it is overwritten. */
  fun items(accountId: String): List<OutboxItem> = (queue(accountId) as? QueueRead.Items)?.items ?: emptyList()

  /** What JS may list (F3): one account's items; without an account, nothing. */
  fun listFor(accountId: String?): List<OutboxItem> = if (accountId == null) emptyList() else items(accountId)

  private fun save(accountId: String, list: List<OutboxItem>) {
    val known = accountsRaw()
    if (list.isEmpty()) {
      qFile(accountId).delete()
      setAccounts(known - accountId)
    } else {
      write(qFile(accountId), "q:$accountId", JSONArray(list.map { it.toJson() }).toString())
      if (accountId !in known) setAccounts(known + accountId)
    }
  }

  /** Adds the item; an item with the same id already queued is kept as it is (idempotent). */
  fun add(item: OutboxItem) = synchronized(lock) {
    val list = items(item.accountId)
    if (list.none { it.id == item.id }) save(item.accountId, list + item)
  }

  fun remove(accountId: String, id: String) = synchronized(lock) {
    save(accountId, items(accountId).filterNot { it.id == id })
  }

  /** [tried] null leaves it as it is. */
  fun setState(accountId: String, id: String, state: OutboxState, tried: Boolean? = null) = synchronized(lock) {
    save(accountId, items(accountId).map { if (it.id == id) it.copy(state = state, tried = tried ?: it.tried) else it })
  }

  /** The worker takes the item to send it; false when it is not queued any more (taken back meanwhile): send nothing. */
  fun claim(accountId: String, id: String): Boolean = synchronized(lock) {
    if (items(accountId).none { it.id == id }) return false
    setState(accountId, id, OutboxState.SENDING, tried = true)
    true
  }

  /**
   * MB-716: takes a queued account deletion back. True only when it was still waiting and no request of it can have
   * reached the server; under the same lock as [claim], so it is either cancelled or sent, never both.
   */
  fun cancel(accountId: String, id: String): Boolean = synchronized(lock) {
    val item = items(accountId).firstOrNull { it.id == id } ?: return false
    if (item.kind != OutboxKind.ACCOUNT_DELETE || item.tried || item.state == OutboxState.SENDING) return false
    remove(accountId, id)
    true
  }

  /** MB-744: the server confirmed this deletion. Kept (encrypted) for the app that was closed then, until [forgetAccount]. */
  fun confirmDeletion(accountId: String, id: String) = synchronized(lock) { write(dFile(accountId), "d:$accountId", id) }

  fun deletionConfirmed(accountId: String, id: String): Boolean = synchronized(lock) {
    textOf(read(dFile(accountId), "d:$accountId")) == id
  }

  /** The items this moved: those that were in another state. */
  fun setAllStates(accountId: String, state: OutboxState): List<OutboxItem> = synchronized(lock) {
    val list = items(accountId)
    if (list.isNotEmpty()) save(accountId, list.map { it.copy(state = state) })
    list.filter { it.state != state }
  }

  fun setToken(accountId: String, token: String, expiresAt: String) = synchronized(lock) {
    write(tFile(accountId), "t:$accountId", JSONObject().put("token", token).put("expiresAt", expiresAt).toString())
  }

  fun token(accountId: String): EraseToken? = synchronized(lock) {
    val raw = read(tFile(accountId), "t:$accountId")
    // RA-B5: the token file was moved aside with no report; the account's queued work may depend on it, so it is reported too.
    if (raw is Raw.Unreadable) report(accountId)
    val o = textOf(raw)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return null
    EraseToken(o.optString("token").ifEmpty { return null }, o.optString("expiresAt"))
  }

  /** F6: the token file goes when it is no longer of use (expired with nothing queued, or the account forgotten). */
  fun deleteToken(accountId: String) = synchronized(lock) { tFile(accountId).delete(); Unit }

  /**
   * The account the app is signed in as (F1), or null when signed out. Separate from the erase token, which
   * outlives a sign-out for the queued withdrawal (spec r19); account_delete needs both. A report that waited for this
   * account is told now (MB-432): JS looked for reports before it was named.
   */
  fun setSignedIn(accountId: String?) = synchronized(lock) {
    if (accountId == null) signedInFile.delete() else write(signedInFile, "signed-in", JSONObject().put("accountId", accountId).toString())
    (pendingReports() intersect reportsFor(accountId)).sorted().forEach(onUnreadable)
  }

  fun signedIn(): String? = synchronized(lock) {
    textOf(read(signedInFile, "signed-in"))?.let { runCatching { JSONObject(it).optString("accountId") }.getOrNull() }?.ifEmpty { null }
  }

  /**
   * F6: forget an account on this phone: its erase token, the note of its confirmed deletion, its unreadable reports (MB-432)
   * and, if it is the signed-in one, the marker. Refused
   * (false, nothing deleted) while anything of the account is still queued: a queued withdrawal keeps its token
   * (spec r19).
   */
  fun forgetAccount(accountId: String): Boolean = synchronized(lock) {
    if (queue(accountId) != QueueRead.Items(emptyList())) return false
    tFile(accountId).delete()
    dFile(accountId).delete()
    val pending = pendingReports()
    if (accountId in pending) keepReports(pending - accountId)
    if (signedIn() == accountId) signedInFile.delete()
    true
  }

  companion object {
    /** The `accountId` of an outboxUnreadable event for the accounts index itself, which belongs to no account. */
    const val INDEX_UNREADABLE = "*"
    private const val REPORTS_AAD = "unreadable-reports"
  }
}

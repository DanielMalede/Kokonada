package com.kokonadahealth.outbox

import java.io.File
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject

/**
 * N-02 store: one AES-GCM file per account for its queue (`q-<hash>`) and one for its erase token (`t-<hash>`),
 * under [dir] (noBackupFilesDir on the phone, so neither is backed up or transferred). File names carry a
 * SHA-256 of the account id, never the id; the account id is also the AEAD's associated data, so one account's
 * file can never be read as another's. Writes go to a temp file and are renamed into place.
 */
class OutboxStore(private val dir: File, private val crypto: AesGcm) {
  private val lock = Any()

  init { dir.mkdirs() }

  private fun hash(acc: String): String =
    MessageDigest.getInstance("SHA-256").digest(acc.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }.take(32)

  private fun qFile(acc: String) = File(dir, "q-" + hash(acc))
  private fun tFile(acc: String) = File(dir, "t-" + hash(acc))
  private val index = File(dir, "accounts")

  private fun read(f: File, aad: String): String? =
    if (!f.isFile) null else crypto.open(f.readBytes(), aad.toByteArray(Charsets.UTF_8))?.toString(Charsets.UTF_8)

  private fun write(f: File, aad: String, text: String) {
    val tmp = File(dir, f.name + ".tmp")
    tmp.writeBytes(crypto.seal(text.toByteArray(Charsets.UTF_8), aad.toByteArray(Charsets.UTF_8)))
    if (!tmp.renameTo(f)) { f.delete(); tmp.renameTo(f) }
  }

  fun accounts(): Set<String> = synchronized(lock) {
    val raw = read(index, "accounts") ?: return emptySet()
    val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptySet()
    (0 until arr.length()).map { arr.getString(it) }.filter { items(it).isNotEmpty() }.toSet()
  }

  private fun setAccounts(set: Set<String>) = write(index, "accounts", JSONArray(set.toList()).toString())

  fun items(accountId: String): List<OutboxItem> = synchronized(lock) {
    val raw = read(qFile(accountId), "q:$accountId") ?: return emptyList()
    val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptyList()
    (0 until arr.length()).mapNotNull { runCatching { OutboxItem.fromJson(arr.getJSONObject(it)) }.getOrNull() }
      .filter { it.accountId == accountId }
  }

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

  private fun accountsRaw(): Set<String> {
    val raw = read(index, "accounts") ?: return emptySet()
    val arr = runCatching { JSONArray(raw) }.getOrNull() ?: return emptySet()
    return (0 until arr.length()).map { arr.getString(it) }.toSet()
  }

  /** Adds the item; an item with the same id already queued is kept as it is (idempotent). */
  fun add(item: OutboxItem) = synchronized(lock) {
    val list = items(item.accountId)
    if (list.none { it.id == item.id }) save(item.accountId, list + item)
  }

  fun remove(accountId: String, id: String) = synchronized(lock) {
    save(accountId, items(accountId).filterNot { it.id == id })
  }

  fun setState(accountId: String, id: String, state: OutboxState) = synchronized(lock) {
    save(accountId, items(accountId).map { if (it.id == id) it.copy(state = state) else it })
  }

  fun setAllStates(accountId: String, state: OutboxState) = synchronized(lock) {
    val list = items(accountId)
    if (list.isNotEmpty()) save(accountId, list.map { it.copy(state = state) })
  }

  fun setToken(accountId: String, token: String, expiresAt: String) = synchronized(lock) {
    write(tFile(accountId), "t:$accountId", JSONObject().put("token", token).put("expiresAt", expiresAt).toString())
  }

  fun token(accountId: String): EraseToken? = synchronized(lock) {
    val o = read(tFile(accountId), "t:$accountId")?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return null
    EraseToken(o.optString("token").ifEmpty { return null }, o.optString("expiresAt"))
  }
}

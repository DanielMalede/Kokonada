package com.kokonadahealth.outbox

import org.json.JSONObject

enum class OutboxKind(val wire: String) {
  CONSENT_WITHDRAW("consent_withdraw"), MOMENT_DELETE("moment_delete"), ACCOUNT_DELETE("account_delete");
  companion object { fun of(w: String?) = entries.firstOrNull { it.wire == w } }
}

enum class OutboxState(val wire: String) {
  QUEUED("queued"), SENDING("sending"), NEEDS_SIGN_IN("needs_sign_in");
  companion object { fun of(w: String?) = entries.firstOrNull { it.wire == w } ?: QUEUED }
}

/**
 * N-02 `OutboxItem`. `id` is the Idempotency-Key. [tried]: a request of it may have reached the server, so it can no longer
 * be taken back (MB-716).
 */
data class OutboxItem(
  val kind: OutboxKind,
  val id: String,
  val accountId: String,
  val clientAt: String,
  val deviceId: String,
  val grantId: String? = null,
  val momentId: String? = null,
  val forget: Boolean? = null,
  val state: OutboxState = OutboxState.QUEUED,
  val tried: Boolean = false,
) {
  fun toJson(): JSONObject = JSONObject().apply {
    put("kind", kind.wire); put("id", id); put("accountId", accountId); put("clientAt", clientAt); put("deviceId", deviceId)
    grantId?.let { put("grantId", it) }
    momentId?.let { put("momentId", it) }
    forget?.let { put("forget", it) }
    put("state", state.wire)
    if (tried) put("tried", true)
  }

  /** The contract shape JS reads from list(). */
  fun toMap(): Map<String, Any> = buildMap {
    put("kind", kind.wire); put("id", id); put("accountId", accountId)
    grantId?.let { put("grantId", it) }
    momentId?.let { put("momentId", it) }
    forget?.let { put("forget", it) }
    put("clientAt", clientAt); put("deviceId", deviceId); put("state", state.wire)
  }

  companion object {
    fun consentWithdraw(id: String, accountId: String, grantId: String, clientAt: String, deviceId: String) =
      OutboxItem(OutboxKind.CONSENT_WITHDRAW, id, accountId, clientAt, deviceId, grantId = grantId)
    fun momentDelete(id: String, accountId: String, momentId: String, forget: Boolean, clientAt: String, deviceId: String) =
      OutboxItem(OutboxKind.MOMENT_DELETE, id, accountId, clientAt, deviceId, momentId = momentId, forget = forget)
    fun accountDelete(id: String, accountId: String, clientAt: String, deviceId: String) =
      OutboxItem(OutboxKind.ACCOUNT_DELETE, id, accountId, clientAt, deviceId)

    /** From JS (ReadableMap.toHashMap()). Null for an unknown kind or a missing field: nothing half-formed is queued. */
    fun fromMap(m: Map<String, Any?>): OutboxItem? {
      fun s(k: String) = (m[k] as? String)?.takeIf { it.isNotEmpty() }
      val kind = OutboxKind.of(m["kind"] as? String) ?: return null
      val id = s("id") ?: return null
      val acc = s("accountId") ?: return null
      val at = s("clientAt") ?: return null
      val dev = s("deviceId") ?: return null
      return when (kind) {
        OutboxKind.CONSENT_WITHDRAW -> consentWithdraw(id, acc, s("grantId") ?: return null, at, dev)
        OutboxKind.MOMENT_DELETE -> momentDelete(id, acc, s("momentId") ?: return null, m["forget"] as? Boolean ?: return null, at, dev)
        OutboxKind.ACCOUNT_DELETE -> accountDelete(id, acc, at, dev).copy(tried = m["tried"] == true)
      }
    }

    fun fromJson(o: JSONObject): OutboxItem? {
      val kind = OutboxKind.of(o.optString("kind")) ?: return null
      return OutboxItem(
        kind, o.getString("id"), o.getString("accountId"), o.getString("clientAt"), o.getString("deviceId"),
        grantId = if (o.has("grantId")) o.getString("grantId") else null,
        momentId = if (o.has("momentId")) o.getString("momentId") else null,
        forget = if (o.has("forget")) o.getBoolean("forget") else null,
        state = OutboxState.of(o.optString("state")),
        tried = o.optBoolean("tried"),
      )
    }
  }
}

data class EraseToken(val token: String, val expiresAt: String)

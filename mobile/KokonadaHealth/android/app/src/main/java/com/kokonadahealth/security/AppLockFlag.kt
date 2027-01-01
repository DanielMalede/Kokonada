package com.kokonadahealth.security

/**
 * SP-1: whether the Kokonada lock is on, as one boolean kept outside the encrypted store (plain native
 * SharedPreferences "kokonada.applock_flag", excluded from backup and device transfer by data_extraction_rules.xml),
 * so the first frame can know it before the store is open. It holds nothing but that boolean: no secret, no time,
 * no account. [load] and [save] are SharedPreferences on the phone. Null: never written, or unreadable.
 */
class AppLockFlag(private val load: () -> Boolean?, private val save: (Boolean) -> Unit) {
  fun atStart(): Boolean? = try { load() } catch (e: RuntimeException) { null }
  fun set(on: Boolean) = save(on)
}

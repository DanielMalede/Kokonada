package com.kokonadahealth.strap

import org.json.JSONObject

/**
 * Below API 33 CompanionDeviceManager names an association by its MAC address only (getAssociations()), so the
 * module hands JS a stable number per address. Numbers are never reused. API 33+ uses the system's own
 * AssociationInfo ids and this map is not consulted.
 */
class StrapRegistry private constructor(private val byId: MutableMap<Int, String>, private var nextId: Int) {
  constructor() : this(linkedMapOf(), 1)

  fun idFor(address: String): Int {
    val norm = address.uppercase()
    byId.entries.firstOrNull { it.value == norm }?.let { return it.key }
    val id = nextId++
    byId[id] = norm
    return id
  }

  fun addressOf(id: Int): String? = byId[id]

  fun forget(id: Int) { byId.remove(id) }

  fun retain(addresses: List<String>) {
    val keep = addresses.map { it.uppercase() }.toSet()
    byId.entries.removeAll { it.value !in keep }
  }

  fun ids(): List<Int> = byId.keys.sorted()

  fun serialize(): String = JSONObject().put("next", nextId).put("ids", JSONObject(byId.mapKeys { it.key.toString() })).toString()

  companion object {
    /** The Bluetooth Heart Rate Service (0x180D): any device that advertises it is a strap (DEC-211). */
    const val HR_SERVICE_UUID = "0000180d-0000-1000-8000-00805f9b34fb"

    fun parse(s: String?): StrapRegistry = runCatching {
      val o = JSONObject(s ?: "")
      val ids = o.getJSONObject("ids")
      val map = linkedMapOf<Int, String>()
      for (k in ids.keys()) map[k.toInt()] = ids.getString(k)
      StrapRegistry(map, maxOf(o.optInt("next", 1), (map.keys.maxOrNull() ?: 0) + 1))
    }.getOrElse { StrapRegistry() }
  }
}

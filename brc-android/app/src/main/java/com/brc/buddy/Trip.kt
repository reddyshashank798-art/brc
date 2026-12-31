package com.brc.buddy

import android.location.Location
import org.json.JSONArray
import org.json.JSONObject

/** What the ride card needs: how far, how long, how many stops, the road and the battery. Only in memory, only the last ride, and never sent anywhere. */
class Trip {
    private var code = ""; private var m = 0; private var roll = 0L; private var stops = 0; private var b0 = -1; private var b1 = -1; private var plug = false
    private val road = ArrayList<DoubleArray>(); private var step = 20f; private var end: Location? = null
    private var at = 0L; private var still = 0L; private var stood = false
    /** Going back to the same ride carries on with it. */
    fun begin(c: String) { at = 0; still = 0; if (c == code) return; code = c; base = 0; m = 0; roll = 0; stops = 0; b0 = -1; b1 = -1; plug = false; road.clear(); step = 20f; end = null; stood = false }
    private var base = 0
    /** The ride engine counts from zero again after going back, so what was ridden before is kept here. */
    fun pause() { base = m }
    fun add(l: Location, ridden: Int, now: Long, leapt: Int) {
        m = base + ridden; val dt = if (at == 0L) 0 else now - at; at = now; val go = l.speed > 1.5f
        if (go) { if (dt < 30_000) roll += dt; still = 0; stood = false } else { if (still == 0L) still = now; if (!stood && now - still > 180_000 && m > 300) { stood = true; stops++ } }
        if (leapt == 1) return // this place is probably wrong
        if (leapt == 2 && road.size < 5) { road.clear(); end = null } // it was right: the ride began with an old place
        if (l.accuracy > 50) return; val e = end; if (e != null && e.distanceTo(l) < step) return; end = Location(l); road += doubleArrayOf(l.latitude, l.longitude)
        // a long ride keeps its shape with fewer places: every second one goes
        if (road.size > 900) { step *= 2; val k = road.filterIndexed { i, _ -> i % 2 == 0 }; road.clear(); road += k }
    }
    fun power(b: Int, charging: Boolean) { if (b0 < 0) b0 = b; b1 = b; plug = plug || charging }
    fun json() = JSONObject().put("m", m).put("roll", roll).put("stops", stops).put("b0", b0).put("b1", b1).put("plug", plug).put("pts", JSONArray().also { a -> road.forEach { p -> a.put(JSONArray().put(Math.round(p[0] * 1e5) / 1e5).put(Math.round(p[1] * 1e5) / 1e5)) } })
}

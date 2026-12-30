package com.brc.buddy

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import kotlin.math.*

/**
 * Speed cameras and police that a rider marked, remembered on this phone. Cameras stay; police fade after 2 hours.
 * With each place goes the last kilometre of road that led to it. A warning comes only on that road and in that direction,
 * so the other side of a highway, crossing roads and the next bend of a hill road stay quiet.
 */
class Cams(private val file: File?, private val clock: () -> Long = System::currentTimeMillis) {
    /** ways: each a road that leads to the place, as latitude, longitude, latitude, … from the place backwards */
    class Place(val key: String, val m: String, var by: String, var at: Long, val ways: ArrayList<DoubleArray>) {
        val la get() = ways[0][0]; val lo get() = ways[0][1]
        fun json(me: String = ""): JSONObject = JSONObject().put("key", key).put("m", m).put("by", by.ifEmpty { me }).put("at", at).put("la", la).put("lo", lo).put("w", JSONArray(ways.map { w -> pack(w) }))
        fun brief(): JSONObject = JSONObject().put("key", key).put("m", m).put("by", by).put("at", at).put("la", la).put("lo", lo)
    }
    /** stage: 1 first warning, 2 last warning, 3 just passed, 0 on the way to it, -1 turned off before it */
    class Hit(val place: Place, val stage: Int, val metres: Int)
    private class Near(var stage: Int, var t: Long, var s: Double = -1.0, var miss: Int = 0, var hush: Long = 0, val odo: Double = 0.0)

    private val places = ArrayList<Place>(); private val gone = ArrayList<JSONObject>(); private val near = HashMap<String, Near>(); private val trail = ArrayList<DoubleArray>(); private var odo = 0.0 // metres ridden
    val size get() = places.size

    companion object {
        const val COPS = 7_200_000L; private const val SAME = 120.0; private const val SHORT = 150.0; private const val R = 111320.0; private val CHECK = doubleArrayOf(60.0, 100.0, 160.0, 220.0, 280.0, 380.0, 500.0, 650.0)
        fun far(a: Double, b: Double, c: Double, d: Double) = hypot((d - b) * cos((a + c) / 2 * PI / 180), c - a) * R
        private fun turn(a: Double, b: Double): Double { val x = abs(a - b) % 360; return if (x > 180) 360 - x else x }
        private fun course(la: Double, lo: Double, la2: Double, lo2: Double) = (atan2((lo2 - lo) * cos(la * PI / 180), la2 - la) * 180 / PI + 360) % 360
        /** whole numbers instead of coordinates: steps of 0.00001 degrees, about a metre */
        fun pack(w: DoubleArray) = JSONArray(w.indices.map { i -> if (i < 2) w[i] else ((w[i] - w[i % 2]) * 1e5).roundToInt() })
        fun open(a: JSONArray?): DoubleArray? { if (a == null || a.length() < 2 || a.length() > 100 || a.length() % 2 == 1) return null; val la = a.optDouble(0); val lo = a.optDouble(1)
            if (!(abs(la) <= 85 && abs(lo) <= 180) || la == 0.0 && lo == 0.0) return null; val w = DoubleArray(a.length()) { i -> if (i == 0) la else if (i == 1) lo else (if (i % 2 == 0) la else lo) + a.optInt(i, 99999) / 1e5 }
            return if ((2 until w.size step 2).all { far(la, lo, w[it], w[it + 1]) < 1500 }) w else null }
        private fun heading(w: DoubleArray): Double? { for (i in 2 until w.size step 2) if (far(w[0], w[1], w[i], w[i + 1]) >= 25) return course(w[i], w[i + 1], w[0], w[1]); return null }
        private fun length(w: DoubleArray): Double { var l = 0.0; for (i in 2 until w.size step 2) l += far(w[i - 2], w[i - 1], w[i], w[i + 1]); return l }
        /** 25 and 13 seconds before: time to hear it, think and brake gently */
        fun first(v: Double) = (25 * v).coerceIn(250.0, 800.0); fun last(v: Double) = (13 * v).coerceIn(100.0, 450.0)
    }

    init { try { file?.takeIf { it.exists() }?.let { f -> val o = JSONObject(f.readText()); val l = o.getJSONArray("places"); for (i in 0 until l.length()) read(l.getJSONObject(i))?.let { places += it }; val g = o.optJSONArray("gone"); if (g != null) for (i in 0 until g.length()) gone += g.getJSONObject(i) } } catch (_: Exception) {}; tidy() }
    private fun save() { val f = file ?: return; try { val t = File(f.path + ".new"); t.writeText(JSONObject().put("places", JSONArray(places.map { it.json() })).put("gone", JSONArray(gone)).toString()); t.renameTo(f) } catch (_: Exception) {} }
    private fun read(o: JSONObject): Place? { val m = o.optString("m"); val key = o.optString("key").take(20); if (m != "cam" && m != "cop" || key.isEmpty()) return null; val a = o.optJSONArray("w") ?: return null
        val w = (0 until min(a.length(), 4)).mapNotNull { open(a.optJSONArray(it)) }; return if (w.isEmpty()) null else Place(key, m, o.optString("by").take(20), min(o.optLong("at"), clock()), ArrayList(w)) }
    private fun tidy(): Boolean { val now = clock(); val n = places.size; places.removeAll { it.m == "cop" && now - it.at > COPS }; while (places.size > 1000) places.remove(places.minByOrNull { it.at }!!); while (gone.size > 100) gone.removeAt(0); return places.size != n }

    // the road behind this phone
    private fun step(la: Double, lo: Double) { val l = trail.lastOrNull(); val d = if (l == null) 1e9 else far(l[0], l[1], la, lo); if (d > 1500) trail.clear(); if (d < 15) return; if (d < 1500) odo += d; trail += doubleArrayOf(la, lo); if (trail.size > 160) trail.subList(0, 40).clear() }
    /** The last kilometre: a point every 40 metres, and one in every bend. Right after the start only the direction of travel is known: one point 30 metres back.
     *  A jump, as after a tunnel, ends it: nobody knows the road there, and the other phones refuse a point that far away. */
    fun way(la: Double, lo: Double, br: Double): DoubleArray { val o = arrayListOf(la, lo); var a = la; var b = lo; var all = 0.0; var dir: Double? = null
        for (i in trail.indices.reversed()) { val p = trail[i]; val d = far(a, b, p[0], p[1]); if (d < 15) continue; if (d > 400 || far(la, lo, p[0], p[1]) > 1400) break; val c = course(a, b, p[0], p[1]); if (d < 40 && (dir == null || turn(c, dir) < 20)) continue; o += p[0]; o += p[1]; a = p[0]; b = p[1]; dir = c; all += d; if (all > 1000 || o.size >= 98) break }
        if (o.size == 2 && br >= 0) { o += la - 30 * cos(br * PI / 180) / R; o += lo - 30 * sin(br * PI / 180) / (R * cos(la * PI / 180)) }; return o.toDoubleArray() }

    private fun at(m: String, la: Double, lo: Double, within: Double) = places.filter { it.m == m }.map { p -> p to p.ways.minOf { far(it[0], it[1], la, lo) } }.filter { it.second < within }.minByOrNull { it.second }?.first
    /** Somebody marked a place. True when it is new. mine: this phone is there now, so it needs no warning on the way out. */
    fun mark(key: String, m: String, by: String, at: Long, w: DoubleArray, mine: Boolean): Boolean { if (m != "cam" && m != "cop") return false; val fresh = add(Place(key, m, by, min(at, clock()), arrayListOf(w))); if (mine) at(m, w[0], w[1], SAME * 1.5)?.let { near[it.key] = Near(3, clock(), odo = odo) }; tidy(); save(); return fresh }
    private fun add(n: Place): Boolean {
        val p = at(n.m, n.la, n.lo, SAME); if (p == null) { if (places.none { it.key == n.key }) places += n; return true }
        if (n.at > p.at) { p.at = n.at; p.by = n.by }
        for (w in n.ways) { val h = heading(w); val i = p.ways.indexOfFirst { o -> val g = heading(o); g == null || h == null || turn(g, h) < 60 }; if (i < 0) { if (p.ways.size < 4) p.ways += w } else if (length(p.ways[i]) < 400 && length(w) > length(p.ways[i]) + 100) p.ways[i] = w }
        return false }
    /** Places from another rider's phone. How many were new. */
    fun merge(l: JSONArray, from: String): Int { var n = 0; for (i in 0 until min(l.length(), 60)) { val p = l.optJSONObject(i)?.let { read(it) } ?: continue; if (p.by.isEmpty()) p.by = from; if (p.m == "cop" && clock() - p.at > COPS || gone.any { it.optString("m") == p.m && it.optLong("at") >= p.at && far(it.optDouble("la"), it.optDouble("lo"), p.la, p.lo) < 150 }) continue; if (add(p)) n++ }; tidy(); save(); return n }
    fun find(key: String) = places.firstOrNull { it.key == key }
    /** Not there any more. */
    fun drop(m: String, la: Double, lo: Double): Boolean { val p = at(m, la, lo, 150.0); gone += JSONObject().put("m", m).put("la", la).put("lo", lo).put("at", clock()); if (p != null) { places -= p; near -= p.key }; tidy(); save(); return p != null }
    /** The rider took the sign back. */
    fun undo(key: String): Boolean { val p = find(key) ?: return false; places -= p; near -= key; save(); return true }
    fun still(m: String, la: Double, lo: Double) { at(m, la, lo, 150.0)?.let { it.at = clock(); save() } }
    fun list() = JSONArray(places.sortedByDescending { it.at }.map { it.brief() })
    fun since(t: Long, me: String, most: Int) = places.filter { it.at >= t }.sortedByDescending { it.at }.take(most).map { it.json(me) }
    fun wipe() { places.clear(); gone.clear(); near.clear(); save() }
    fun parked() { trail.clear(); near.clear() }

    /** How far along the road w it is from here to the place, or null when this is not that road or not that way. */
    private fun along(w: DoubleArray, la: Double, lo: Double, head: Double, tol: Double): Double? {
        val kx = cos(la * PI / 180) * R; val x = { i: Int -> (w[2 * i + 1] - lo) * kx }; val y = { i: Int -> (w[2 * i] - la) * R }; var best = tol; var s: Double? = null; var sum = 0.0
        for (i in 0 until w.size / 2 - 1) { val ax = x(i); val ay = y(i); val bx = x(i + 1); val by = y(i + 1); val dx = ax - bx; val dy = ay - by; val l = hypot(dx, dy); if (l < 1) continue
            val t = (-(bx * dx + by * dy) / (l * l)).coerceIn(0.0, 1.0); val d = hypot(bx + dx * t, by + dy * t); if (d <= best && turn(head, (atan2(dx, dy) * 180 / PI + 360) % 360) < 45) { best = d; s = sum + l * (1 - t) }; sum += l }
        if (s == null) return null
        // I must also have come along it in the right order. Hairpin legs lie side by side: on the way down, one leg looks like the way up,
        // but the bends before it do not. If my way came from somewhere else less than 160 metres ago, I may have joined this road:
        // then I must be right on it, because the next hairpin leg is only some 30 metres away.
        var back = 0.0; var k = 0; var joined = false
        for (i in trail.size - 1 downTo 1) { back += far(trail[i][0], trail[i][1], trail[i - 1][0], trail[i - 1][1]); if (back < CHECK[k]) continue; if (s + back > sum - 20) break
            val f = fits(w, trail[i - 1], tol + 8, s + back, 30 + back * .25); if (f < 0 && turned(i - 1, back)) break; if (f < 0 || f == 0 && (k == 0 || k < 3 && (best > 16 || !joined))) return null; if (k == 0) joined = fits(w, trail[i - 1], 18.0, s + back, 45.0) == 1; if (++k == CHECK.size) break }
        return s }
    /** Did I turn round since then? Then I have been at this very spot again, and what was before it does not count. */
    private fun turned(i: Int, back: Double): Boolean { val q = trail[i]; var b = 0.0; for (j in trail.size - 1 downTo i + 1) { if (back - b < 40) return false; if (far(q[0], q[1], trail[j][0], trail[j][1]) < 16) return true; b += far(trail[j][0], trail[j][1], trail[j - 1][0], trail[j - 1][1]) }; return false }
    /** Is the point q near the road w, about s metres before the place? 1 yes, 0 not near it anywhere, -1 near it, but somewhere else along it */
    private fun fits(w: DoubleArray, q: DoubleArray, tol: Double, s: Double, off: Double): Int { val kx = cos(q[0] * PI / 180) * R; var sum = 0.0; var r = 0
        for (i in 0 until w.size / 2 - 1) { val ax = (w[2 * i + 1] - q[1]) * kx; val ay = (w[2 * i] - q[0]) * R; val dx = (w[2 * i + 3] - q[1]) * kx - ax; val dy = (w[2 * i + 2] - q[0]) * R - ay; val l = hypot(dx, dy); if (l < 1) continue
            val t = (-(ax * dx + ay * dy) / (l * l)).coerceIn(0.0, 1.0); if (hypot(ax + dx * t, ay + dy * t) <= tol) { if (abs(sum + l * t - s) <= off) return 1; r = -1 }; sum += l }
        return r }
    /** Marked before BRC knew the road, such as just after the start: only when the place lies straight ahead, close, and in the right direction. */
    private fun ahead(w: DoubleArray, la: Double, lo: Double, head: Double): Double? {
        if (length(w) >= SHORT) return null; val d = far(la, lo, w[0], w[1]); if (d > 350) return null; val off = turn(head, course(la, lo, w[0], w[1])) * PI / 180; val h = heading(w)
        return if (off < 1 && d * sin(off) < 40 && (h == null || turn(head, h) < 40)) d else null }
    /** Now I rode there, so BRC knows the road for next time. */
    private fun learn(p: Place, la: Double, lo: Double, br: Double) { if (p.ways.none { length(it) < SHORT }) return; val w = way(la, lo, br); val g = heading(w) ?: return; if (length(w) < SHORT + 100) return
        // in a hairpin a bike points everywhere for a moment, so the road it came on must fit too
        val i = p.ways.indexOfFirst { length(it) < SHORT && (heading(it)?.let { h -> turn(h, br) < 55 && turn(h, g) < 40 } ?: false) }; if (i >= 0) { p.ways[i] = w; save() } }

    /** A new location: v in metres a second, br the direction of travel or below 0. */
    fun fix(la: Double, lo: Double, v: Double, br: Double, acc: Double): List<Hit> {
        if (acc > 60) return emptyList(); step(la, lo); if (places.isEmpty()) return emptyList(); if (tidy()) save(); val now = clock(); val out = ArrayList<Hit>(); val tol = 28 + (acc - 5).coerceIn(0.0, 25.0)
        for (p in places) { val d = p.ways.minOf { if (abs(it[0] - la) > .02) 1e6 else far(la, lo, it[0], it[1]) }; val x = near[p.key]
            if (d > 1300 || x?.stage == 3 && odo - x.odo > 600) { near -= p.key; if (d > 1300) continue }
            if (v < 2 || br < 0) continue; if (d < 60 && d * abs(sin(turn(br, course(la, lo, p.la, p.lo)) * PI / 180)) < 22) learn(p, la, lo, br); val n = near.getOrPut(p.key) { Near(0, 0) }; if (n.stage == 3) continue
            val s = p.ways.mapNotNull { along(it, la, lo, br, tol) }.minOrNull()  ?: p.ways.mapNotNull { ahead(it, la, lo, br) }.minOrNull()
            if (n.stage > 0 && (s != null && s < 15 || s == null && n.s in 0.0..90.0)) { near[p.key] = Near(3, now, odo = odo); out += Hit(p, 3, 0); continue }
            if (s == null) { if (n.stage > 0 && ++n.miss >= 8) { n.stage = 0; n.s = -1.0; n.hush = now + 120_000; out += Hit(p, -1, 0) }; continue }
            n.miss = 0; n.s = s; if (n.stage == 0 && (s < 15 || now < n.hush)) continue
            val g = if (n.stage == 0) (if (s <= last(v)) 2 else if (s <= first(v)) 1 else 0) else if (n.stage == 1 && s <= last(v) && now - n.t > 4000) 2 else 0
            if (g > 0) { n.stage = g; n.t = now }; if (n.stage > 0) out += Hit(p, g, s.roundToInt()) }
        return out }
}

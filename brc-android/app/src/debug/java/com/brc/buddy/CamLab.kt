package com.brc.buddy

import org.json.JSONObject
import java.io.File
import java.util.Random
import kotlin.math.*

/** Only in test builds: thousands of made-up rides past a camera, on real roads and on drawn ones, with a wandering GPS. */
object CamLab {
    private const val R = 111320.0
    class Road(val p: List<DoubleArray>) { // latitude, longitude
        val k = cos(p[0][0] * PI / 180) * R; val cum = DoubleArray(p.size); init { for (i in 1 until p.size) cum[i] = cum[i - 1] + hypot((p[i][1] - p[i - 1][1]) * k, (p[i][0] - p[i - 1][0]) * R) }; val len get() = cum.last()
        fun at(m: Double): DoubleArray { var i = cum.binarySearch(m.coerceIn(0.0, len)); if (i < 0) i = -i - 2; i = i.coerceIn(0, p.size - 2); val t = ((m.coerceIn(0.0, len) - cum[i]) / max(.01, cum[i + 1] - cum[i])); val dy = (p[i + 1][0] - p[i][0]) * R; val dx = (p[i + 1][1] - p[i][1]) * k
            return doubleArrayOf(p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t, (atan2(dx, dy) * 180 / PI + 360) % 360) }
        fun back() = Road(p.reversed())
        /** a line that crosses at m with this angle, or runs beside it */
        fun cross(m: Double, a: Double): Road { val c = at(m); val h = (c[2] + a) * PI / 180; return Road(listOf(-1500.0, 1500.0).map { d -> doubleArrayOf(c[0] + d * cos(h) / R, c[1] + d * sin(h) / k) }) }
        fun beside(o: Double) = Road((0..(len / 30).toInt()).map { i -> val c = at(i * 30.0); val h = (c[2] + 90) * PI / 180; doubleArrayOf(c[0] + o * cos(h) / R, c[1] + o * sin(h) / k) })
        /** comes from the side, then takes this road from m on */
        fun join(m: Double, a: Double): Road { val c = at(m); val h = (c[2] + a) * PI / 180; return Road(listOf(700.0, 350.0, 0.0).map { d -> doubleArrayOf(c[0] - d * cos(h) / R, c[1] - d * sin(h) / k) } + (1..((len - m) / 25).toInt()).map { at(m + it * 25.0) }) }
    }
    private class Gps(val r: Random, rough: Boolean) { val s = if (rough) 12.0 else 6.0; var x = r.nextGaussian() * s; var y = r.nextGaussian() * s
        fun go(c: DoubleArray, dt: Double, v: Double): DoubleArray { val q = exp(-dt / 20); x = x * q + r.nextGaussian() * s * sqrt(1 - q * q); y = y * q + r.nextGaussian() * s * sqrt(1 - q * q); return doubleArrayOf(c[0] + (y + r.nextGaussian() * 1.5) / R, c[1] + (x + r.nextGaussian() * 1.5) / (cos(c[0] * PI / 180) * R), (c[2] + r.nextGaussian() * (if (v < 6) 14 else 6) + 360) % 360, max(0.0, v + r.nextGaussian() * .3)) } }
    /** rides a road and tells every warning: metres along the road, stage, what BRC said */
    private fun ride(c: Cams, road: Road, v: Double, r: Random, t: LongArray, from: Double = 0.0, to: Double = road.len, each: (Double, Cams.Hit) -> Unit = { _, _ -> }) { c.parked(); val g = Gps(r, r.nextInt(10) == 0); var m = from; while (m < to) { val p = g.go(road.at(m), 2.0, v); c.fix(p[0], p[1], p[3], p[2], g.s * .9).forEach { each(m, it) }; m += v * 2; t[0] += 2000L } }

    fun roads(f: File): List<Road> { val a = JSONObject(f.readText()).getJSONArray("elements"); return (0 until a.length()).mapNotNull { i -> val g = a.getJSONObject(i).optJSONArray("geometry") ?: return@mapNotNull null; Road((0 until g.length()).map { val q = g.getJSONObject(it); doubleArrayOf(q.getDouble("lat"), q.getDouble("lon")) }).takeIf { it.len > 2000 } } }
    private fun drawn(kind: Int, r: Random): Road { val p = ArrayList<DoubleArray>(); var la = 12.9; var lo = 77.6; var h = r.nextDouble() * 360; val k = cos(la * PI / 180) * R; var left = 0.0; var bend = 0.0
        repeat(150) { p += doubleArrayOf(la, lo); when (kind) { 0 -> h += r.nextGaussian() * .8; 1 -> { if (left <= 0) { left = 100 + r.nextDouble() * 400; bend = r.nextGaussian() * 4 }; left -= 25; h += bend }; else -> if (r.nextInt(12) == 0) h += if (r.nextBoolean()) 90 else -90 }; la += 25 * cos(h * PI / 180) / R; lo += 25 * sin(h * PI / 180) / k }; return Road(p) }

    fun run(f: File, n: Int, seed: Long): String { val out = StringBuilder(); val real = roads(f); val ghat = real.filter { it.p[0][0] in 13.3..13.45 && it.p.size > 70 }
        for ((name, pick, speeds) in listOf(Triple("hill road with hairpins", { r: Random -> ghat[r.nextInt(ghat.size)] }, 20 to 45), Triple("other real roads", { r: Random -> (real - ghat.toSet()).let { it[r.nextInt(it.size)] } }, 35 to 80), Triple("highway", { r: Random -> drawn(0, r) }, 60 to 110), Triple("curvy road", { r: Random -> drawn(1, r) }, 40 to 80), Triple("city blocks", { r: Random -> drawn(2, r) }, 20 to 50))) {
            val r = Random(seed); var good = 0; var late = 0; var none = 0; var early = 0; val lead = ArrayList<Double>(); val say = ArrayList<Double>(); var twice = 0; val bad = LinkedHashMap<String, Int>(); var join = 0; var joinOk = 0; var uOk = 0; var uBad = 0; var short = 0; var taught = 0
            repeat(n) { var road = pick(r); if (r.nextBoolean()) road = road.back(); val spd = { (speeds.first + r.nextDouble() * (speeds.second - speeds.first)) / 3.6 }; val t = longArrayOf(1_700_000_000_000L); val c = Cams(null) { t[0] }
                val cam = 1100 + r.nextDouble() * (road.len - 1500); val v = spd(); val tap = cam + v * (r.nextDouble() * 6 - 1); val from = if (r.nextInt(8) == 0) max(0.0, tap - 60) else 0.0; ride(c, road, v, r, t, from, tap); val g = Gps(r, false).go(road.at(tap), 2.0, v); c.mark("k", "cam", "", t[0], c.way(g[0], g[1], g[2]), true); if (from > 0) short++
                // the way home first: nothing may be said on it
                fun quiet(what: String, q: Road, v: Double) { var hits = 0; ride(c, q, v, r, t) { _, h -> if (h.stage in 1..2) { hits++ } }; t[0] += 900_000; if (hits > 0) what.let { bad[it] = (bad[it] ?: 0) + 1 } }
                val w = spd(); quiet("other direction", road.back(), w); quiet("crossing road", road.cross(cam - 50 - r.nextDouble() * 600, (if (r.nextBoolean()) 1 else -1) * (60 + r.nextDouble() * 60)), w); quiet("beside it, 70 m", road.beside(if (r.nextBoolean()) 70.0 else -70.0), w)
                // the next ride along the same road
                val u = spd(); var first = -1.0; var said = 0; var count = 0; ride(c, road, u, r, t) { m, h -> if (h.stage in 1..2) { count++; if (first < 0) { first = m; said = h.metres } } }; t[0] += 900_000
                if (first < 0) { none++; ("never, " + (if (from > 0) "road unknown" else "road known")).let { bad[it] = (bad[it] ?: 0) + 1 }; var f2 = -1.0; ride(c, road, u, r, t) { m, h -> if (h.stage in 1..2 && f2 < 0) f2 = m }; t[0] += 900_000; if (f2 >= 0) taught++ } else { val s = (cam - first) / u; lead += s; say += abs(said - (tap - first)); if (cam - first > Cams.first(u) + 150) early++ else if (s < 8) late++ else good++ }; if (count > 2) twice++
                // from a side road onto it, 250 to 600 metres before
                val jm = cam - 250 - r.nextDouble() * 350; val j = road.join(jm, (if (r.nextBoolean()) 1 else -1) * 80.0); var jf = -1.0; ride(c, j, u, r, t) { m, h -> if (h.stage in 1..2 && jf < 0) jf = m }; join++; if (jf >= 0 && (700 + cam - jm - jf) / u >= 5) joinOk++; t[0] += 900_000
                // comes the other way, turns round 200 to 500 metres before it and rides back
                val tb = 200 + r.nextDouble() * 300; val top = min(road.len, cam + 600); val q = Road((0..((top - cam + tb) / 20).toInt()).map { road.at(top - it * 20.0) } + (0..((road.len - cam + tb) / 20).toInt()).map { road.at(cam - tb + it * 20.0) }); val at = top - cam + tb + tb; var uf = -1.0; var ub = false; ride(c, q, u, r, t) { m, h -> if (h.stage in 1..2) { if (m < at - tb - 30) ub = true else if (uf < 0) uf = m } }; t[0] += 900_000; if (uf >= 0 && (at - uf) / u >= 5) uOk++; if (ub) uBad++ }
            lead.sort(); say.sort(); out.append("$name: warned in time $good, late $late, never $none (next time warned: $taught), too early $early of $n (${short} marked with no road known) | seconds before, middle ${lead.getOrNull(lead.size / 2)?.roundToInt()}, worst 5% ${lead.getOrNull(lead.size / 20)?.roundToInt()} | distance said is off by ${say.getOrNull(say.size / 2)?.roundToInt()} m, worst 5% ${say.getOrNull(say.size * 19 / 20)?.roundToInt()} m | more than two warnings $twice | joined from the side, warned $joinOk of $join | after a U-turn, warned $uOk of $n | wrong: $bad\n") }
        return out.toString() }
}

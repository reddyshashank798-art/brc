package com.brc.buddy

import java.util.Random
import kotlin.math.*

/** Only in test builds: made-up rides for the crash check. They are numbers, not real crashes, so they can only show that the rules do what they should. */
class CrashLab(seed: Long) {
    private val d = Random(seed); private fun u(a: Double, b: Double) = a + (b - a) * d.nextDouble(); private fun g() = d.nextGaussian(); private fun yes(p: Double) = d.nextDouble() < p
    private val G = 9.81
    private var t = 1000L; private var why = ""; var miss = ""; private var asks = 0; private lateinit var c: Crash
    // the phone: where down is for it, how fast it goes, and what a location with its delay says about that
    private var dn = doubleArrayOf(0.0, 0.0, 1.0); private var v = 0.0; private var seen = 0.0; private var nextFix = 0L; private var fix = true
    private fun dir(): DoubleArray { val a = doubleArrayOf(g(), g(), g()); val m = sqrt(a.sumOf { it * it }); return a.map { it / m }.toDoubleArray() }
    private fun turned(a: DoubleArray, deg: Double): DoubleArray { val o = dir(); val k = a.indices.sumOf { a[it] * o[it] }; val p = DoubleArray(3) { o[it] - k * a[it] }; val m = sqrt(p.sumOf { it * it }); val r = Math.toRadians(deg); return DoubleArray(3) { a[it] * cos(r) + p[it] / m * sin(r) } }
    /** one hundredth of a second; push: extra acceleration in m/s2 */
    private fun step(shake: Double, push: DoubleArray? = null, free: Boolean = false) {
        t += 10; val s = shake / sqrt(3.0); val q = if (free) 0.0 else G
        c.shake(t, (dn[0] * q + g() * s + (push?.get(0) ?: 0.0)).toFloat(), (dn[1] * q + g() * s + (push?.get(1) ?: 0.0)).toFloat(), (dn[2] * q + g() * s + (push?.get(2) ?: 0.0)).toFloat())
        seen += (v - seen) * .01 / .9; if (t >= nextFix) { nextFix = t + u(1900.0, 2300.0).toLong(); if (fix) c.speed(t, max(0.0, seen + g() * .25).toFloat()) }
    }
    private fun ride(sec: Double, to: Double, shake: Double) { val n = (sec * 100).toInt(); val a = v; for (i in 1..n) { v = a + (to - a) * i / n; step(shake * (.35 + .65 * min(1.0, v / 8))) } }
    /** a knock of so many g, gone after some hundredths of a second, as phones feel it */
    private fun knock(peak: Double, ms: Double, shake: Double) { val o = if (yes(.6)) dn else dir(); val at = u(0.0, 9.0); var x = at; while (x < ms) { val p = (peak - 1) * G * sin(PI * x / ms); step(shake, DoubleArray(3) { o[it] * p }); x += 10 }; step(shake) }
    private fun fresh(kmh: Double, shake: Double) { why = ""; t = 1000; nextFix = 0; fix = true; seen = 0.0; v = 0.0; dn = dir(); c = Crash(156f) { asks++; why = it }; asks = 0; ride(kmh / 14, kmh / 3.6, shake); ride(u(6.0, 25.0), kmh / 3.6, shake) }
    private fun lie(sec: Double, moves: Double) { for (i in 1..(sec * 100).toInt()) step(if (i < moves * 100) u(.4, 2.2) else .06) }

    fun crash(kind: String): Boolean {
        val sh = u(.8, 3.5); fresh(u(25.0, 90.0), sh); fix = true; val lost = yes(.15); val moves = if (yes(.3)) u(2.0, 14.0) else u(0.0, 2.0); val end = if (yes(.85)) u(40.0, 170.0) else u(0.0, 40.0)
        when (kind) {
            "hits something" -> { knock(u(4.5, 16.0), u(20.0, 60.0), sh); v *= .2; if (lost) fix = false; repeat(d.nextInt(3) + 1) { tumble(u(.1, .5), 25.0); knock(u(2.5, 9.0), u(15.0, 40.0), 2.0) }; v = 0.0 }
            "thrown off" -> { knock(u(2.0, 6.0), u(20.0, 60.0), sh); for (i in 1..(u(.2, .6) * 100).toInt()) step(1.0, null, true); if (lost) fix = false; knock(u(4.0, 14.0), u(15.0, 45.0), 2.0); tumble(u(.6, 2.0), 40.0); v = 0.0 }
            "slides out" -> { if (lost) fix = false; tumble(u(.3, .7), 20.0); knock(u(2.6, 8.0), u(20.0, 60.0), 3.0); dn = turned(dn, end); val n = (u(1.0, 3.5) * 100).toInt(); val a = v; for (i in 1..n) { v = a * (1 - i.toDouble() / n); step(u(2.0, 7.0)) } }
        }
        dn = turned(dn, if (kind == "slides out") u(0.0, 12.0) else end); lie(20.0, moves); if (asks == 0) miss = c.doubt(); lie(8.0, 0.0); return asks > 0
    }
    private fun tumble(sec: Double, wild: Double) { for (i in 1..(sec * 100).toInt()) { dn = turned(dn, u(1.0, 6.0)); if (i % 3 == 0) v *= .985; step(u(1.0, 4.0), if (yes(.06)) dir().map { it * u(5.0, wild) }.toDoubleArray() else null) } }

    /** hours of ordinary riding in Indian traffic; returns how often it asked */
    fun normal(hours: Double, log: (String) -> Unit): Int {
        var all = 0; var done = 0.0
        while (done < hours * 3600) {
            val sh = u(.8, 4.0); fresh(u(25.0, 70.0), sh); val from = t; val mount = yes(.4); repeat(30) {
                val e = u(0.0, 1.0); when {
                    e < .30 -> { knock(u(2.0, 7.5), u(15.0, 70.0), sh); ride(u(5.0, 30.0), v, sh) }                                                   // pothole, rides on
                    e < .50 -> { val b = v; ride(u(1.5, 4.0), u(3.0, 6.5), sh); knock(u(1.6, 4.2), u(40.0, 120.0), sh); knock(u(1.6, 3.8), u(40.0, 120.0), sh); ride(u(3.0, 7.0), b, sh); ride(u(5.0, 40.0), b, sh) } // speed breaker
                    e < .72 -> { val b = v; if (yes(.35)) knock(u(2.0, 6.0), u(15.0, 70.0), sh); ride(v / u(1.5, 6.5), 0.0, sh); wait(mount, sh); ride(b / u(1.5, 3.0), b, sh) } // traffic light, some with a pothole just before
                    e < .78 -> { val b = v; ride(v / u(5.5, 8.5), 0.0, sh); wait(mount, sh); ride(b / 2, b, sh) }                                      // emergency braking
                    e < .84 -> { val b = v; if (yes(.5)) knock(u(1.8, 4.2), u(40.0, 120.0), sh); ride(v / u(2.0, 4.0), 0.0, sh); pay(); ride(b / 2, b, sh) } // toll or fuel: takes the phone out and pays
                    else -> ride(u(10.0, 60.0), u(7.0, 24.0), sh) }
                if (asks > 0) { all += asks; log(why); asks = 0; c = Crash(156f) { asks++; why = it }; ride(20.0, max(v, 8.0), sh) } }
            done += (t - from) / 1000.0
        }
        return all
    }
    private fun wait(mount: Boolean, sh: Double) { val was = dn; if (yes(.5)) dn = turned(dn, u(3.0, 18.0)); val idle = if (yes(.4)) .05 else if (mount) u(.5, 2.0) else u(.15, .8); for (i in 1..(u(4.0, 60.0) * 100).toInt()) step(idle); dn = was }
    private fun pay() { val was = dn; for (i in 1..(u(1.0, 4.0) * 100).toInt()) step(.3); for (i in 1..80) { dn = turned(dn, 1.6); step(u(1.0, 4.0), if (yes(.05)) dir().map { it * u(5.0, 18.0) }.toDoubleArray() else null) }; dn = turned(was, u(30.0, 150.0)); for (i in 1..(u(8.0, 60.0) * 100).toInt()) step(u(.1, .6)); if (yes(.04)) knock(u(4.0, 14.0), u(8.0, 25.0), .3); for (i in 1..80) step(u(1.0, 4.0)); dn = was }
    /** the phone comes off its holder while riding: it lies on the road, so BRC should ask */
    fun falls(): Boolean { fresh(u(25.0, 80.0), 2.0); for (i in 1..40) step(.5, null, true); knock(u(6.0, 16.0), u(8.0, 25.0), 1.0); v *= .4; tumble(u(.4, 1.5), 60.0); v = 0.0; lie(28.0, 0.0); return asks > 0 }

    companion object { fun run(seed: Long, crashes: Int, hours: Double): String { val l = CrashLab(seed); val o = StringBuilder(); for (k in listOf("hits something", "thrown off", "slides out")) { val m = HashMap<String, Int>(); val n = (1..crashes).count { l.crash(k).also { if (!it) m.merge(l.miss.replace(Regex("\\.\\d"), "").replace(Regex("soon (\\d+)")) { x -> "soon " + (x.groupValues[1].toInt() / 30 * 30) + "+" }, 1, Int::plus) } }; o.append("$k: asked in ${"%.1f".format(100.0 * n / crashes)}%, missed ${m.entries.sortedByDescending { it.value }.take(4)}; ") }
        o.append("phone falls off: asked in ${(1..crashes).count { l.falls() } * 100 / crashes}%; "); val w = HashMap<String, Int>(); val n = l.normal(hours) { x -> w.merge(x.replace(Regex("\\d+"), "#"), 1, Int::plus) }; return o.append("normal riding: asked $n times in ${hours.toInt()} hours $w").toString() } }
}

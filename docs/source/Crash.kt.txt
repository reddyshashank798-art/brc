package com.brc.buddy

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Handler
import android.os.SystemClock
import android.util.Log
import kotlin.math.acos
import kotlin.math.sqrt

/**
 * Decides whether the rider may have crashed. It only leads to a question, "Are you OK?", never straight to a mayday.
 *
 * One hard knock proves nothing: potholes, speed breakers and dropped phones give them too. So four things must fit together:
 * the rider was riding, there was a knock, they stopped right after it, and the phone now lies differently or stopped harder than brakes can.
 * About 4 g is what research on phones uses for a crash (WreckWatch, Vanderbilt). A crash dummy on a bicycle reached about 5 g (Chalmers, 2014).
 * Plain numbers in, one call out, so tests can feed it thousands of made-up rides. Times are in milliseconds.
 */
class Crash(range: Float = 160f, private val fell: (String) -> Unit) {
    companion object { const val G = 9.81f; const val RIDING = 5.5f /* 20 km/h */; const val STOPPED = 1.5f }
    private val hard = minOf(4f * G, range * .9f); private val knock = minOf(2.6f * G, range * .7f)

    /** a quarter of a second of shaking: where down is, and how much it moves */
    private class Block(val t: Long, val x: Float, val y: Float, val z: Float, val shake: Float)
    private val blocks = ArrayDeque<Block>(); private var bt = 0L; private var n = 0; private var sx = 0f; private var sy = 0f; private var sz = 0f; private var sq = 0f
    private class Fix(val t: Long, val v: Float)
    private val fixes = ArrayDeque<Fix>()
    private class Hit(val t: Long, val before: FloatArray?, val speed: Float, val last: Fix) { var peak = 0f; var soon = -1f }
    private var hit: Hit? = null; private var quiet = 0L

    fun speed(t: Long, v: Float) { fixes.addLast(Fix(t, v)); while (fixes.size > 30) fixes.removeFirst(); if (v >= RIDING) quiet = 0 }

    fun shake(t: Long, x: Float, y: Float, z: Float) {
        val a = sqrt(x * x + y * y + z * z)
        if (a >= knock && t >= quiet) { val h = hit; if (h == null || t - h.t > 3000 && a > h.peak) { val f = fixes.lastOrNull { it.t <= t + 300 }; val v = fixes.filter { it.t in t - 3000..t + 300 }.maxOfOrNull { it.v } ?: 0f; if (f != null && v >= RIDING) hit = Hit(t, down(t - 3000, t - 400), v, f).also { it.peak = a } } else if (a > h.peak) h.peak = a }
        if (bt == 0L) bt = t
        sx += x; sy += y; sz += z; sq += a * a; n++
        if (t - bt >= 250) { val mx = sx / n; val my = sy / n; val mz = sz / n; blocks.addLast(Block(t, mx, my, mz, sqrt(maxOf(0f, sq / n - (mx * mx + my * my + mz * mz))))); while (blocks.size > 40) blocks.removeFirst(); bt = t; n = 0; sx = 0f; sy = 0f; sz = 0f; sq = 0f; judge(t) }
    }
    /** where down was, on average, in this stretch of time */
    private fun down(from: Long, to: Long): FloatArray? { val l = blocks.filter { it.t in from..to }; if (l.size < 4) return null; return floatArrayOf(l.sumOf { it.x.toDouble() }.toFloat() / l.size, l.sumOf { it.y.toDouble() }.toFloat() / l.size, l.sumOf { it.z.toDouble() }.toFloat() / l.size) }
    private fun angle(a: FloatArray?, b: FloatArray?): Float { if (a == null || b == null) return 0f; val m = sqrt(a.sumOf { (it * it).toDouble() } * b.sumOf { (it * it).toDouble() }); return if (m < 1.0) 0f else Math.toDegrees(acos(((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / m).coerceIn(-1.0, 1.0))).toFloat() }

    private fun judge(t: Long) {
        val h = hit ?: return; val gone = t - h.t; if (gone < 5500) return; if (gone > 25_000) { hit = null; return }
        val after = fixes.filter { it.t > h.t + 2500 }; val now = after.lastOrNull()
        // still riding: it was the road. A long slide also shows some speed for a few seconds, because locations lag behind
        if (now != null && now.v >= RIDING && (now.t > h.t + 6500 || now.t > h.t + 3500 && now.v > h.speed * .6f)) { hit = null; return }
        val calm = blocks.filter { it.t > t - 5000 }.let { l -> l.size >= 16 && l.all { it.shake < .6f } }
        val stopped = if (now != null && t - now.t < 9000) now.v < STOPPED else gone > 9000 && calm // no signal under the bike: lying still must do
        if (!stopped) return
        // In a crash the phone turns with the hit. At a toll it turns later, when the rider has stopped and takes it out to pay
        if (h.soon < 0) h.soon = angle(h.before, down(h.t + 3300, h.t + 5400))
        val tilt = minOf(h.soon, angle(h.before, down(t - 2600, t)))
        val slow = fixes.firstOrNull { it.t > h.t && it.v < STOPPED }; val quick = slow == null || slow.t < h.t + 7500
        // brakes manage about 5 to 8 m/s2 for a moment, and a location comes every 2 seconds and lags behind
        val next = fixes.firstOrNull { it.t > h.t + 800 }; val wall = next != null && h.last.v >= 7 && next.v < h.last.v * .4f && (h.last.v - next.v) / ((next.t - h.last.t) / 1000f) >= 4.5f
        val why = when {
            h.peak >= hard && tilt >= 45 && quick -> "hard knock, turned ${tilt.toInt()} degrees"
            h.peak >= hard && wall -> "hard knock, stopped at once"
            h.peak >= 2 * hard && calm && quick -> "very hard knock, lying still"
            tilt >= 45 && wall || tilt >= 55 && calm && quick -> "knock, turned ${tilt.toInt()} degrees"
            else -> return
        }
        hit = null; quiet = t + 60_000; fell(why)
    }
    /** for the lab: what it knows about a hit that did not lead to a question */
    fun doubt() = hit?.let { "peak ${"%.1f".format(it.peak / G)} g, turned soon ${it.soon.toInt()}" } ?: "no hit"
}

/** Reads the phone's movement sensor during a ride, also with the screen off: the ride keeps the phone awake. */
class Feel(ctx: Context, private val h: Handler, fell: (String) -> Unit) : SensorEventListener {
    private val sm = ctx.getSystemService(SensorManager::class.java); private val s = sm.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
    private val crash = Crash(s?.maximumRange ?: 160f, fell)
    fun start() { if (s == null || !sm.registerListener(this, s, 10_000, h)) Log.w("BRC", "no movement sensor") }
    fun stop() = sm.unregisterListener(this)
    fun speed(v: Float) = crash.speed(SystemClock.elapsedRealtime(), v)
    override fun onSensorChanged(e: SensorEvent) = crash.shake(SystemClock.elapsedRealtime(), e.values[0], e.values[1], e.values[2])
    override fun onAccuracyChanged(x: Sensor?, a: Int) {}
    companion object { fun has(c: Context) = c.getSystemService(SensorManager::class.java).getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null }
}

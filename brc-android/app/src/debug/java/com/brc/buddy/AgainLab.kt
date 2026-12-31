package com.brc.buddy

import java.io.File
import java.util.Random
import kotlin.math.*

/** Only in test builds: plays recorded sentences with quiet, wind and engine in between to the memory behind "Hear again", many times faster than real time. */
object AgainLab {
    private fun wav(f: File): FloatArray { val b = f.readBytes(); var i = 12; while (String(b, i, 4) != "data") i += 8 + (b[i + 4].toInt() and 255) + ((b[i + 5].toInt() and 255) shl 8) + ((b[i + 6].toInt() and 255) shl 16); i += 8; return FloatArray((b.size - i) / 2) { k -> ((b[i + 2 * k].toInt() and 255) or (b[i + 2 * k + 1].toInt() shl 8)) / 32768f } }
    private fun rms(x: FloatArray, a: Int = 0, n: Int = x.size): Double { var e = 0.0; for (i in a until min(x.size, a + n)) e += x[i] * x[i]; return sqrt(e / max(1, n)) }
    /** db: how much louder the speech is than the noise that gets through. Returns how much of each sentence came back, how much too much, and how often the wrong thing. */
    fun run(d: File, list: String, kind: String, db: Double, level: Double): String {
        val names = File(d, list).readLines().filter { it.isNotBlank() }; var t = 1_000_000L; val a = Again { t }; val r = Random(5); var good = 0; var cut = 0; var extra = 0.0; var none = 0; var lost = 0.0; val bad = ArrayList<String>()
        for ((q, n) in names.withIndex()) {
            val s = wav(File(d, n)); val loud = s.toList().chunked(320).map { c -> sqrt(c.sumOf { (it * it).toDouble() } / c.size) }.sortedDescending().let { it.take(max(1, it.size / 2)).average() }; val k = level / loud
            // where the speech really starts and ends
            val on = s.indices.step(160).filter { rms(s, it, 160) * k > level * .12 }; val first = on.first(); val last = on.last() + 160; val lead = 16000 * (2 + r.nextInt(5)); val x = FloatArray(lead + s.size + 16000 * 2)
            val z = if (db < 90) VoiceLab.some(x.size, q, kind) else FloatArray(x.size) { (r.nextGaussian() * .0004).toFloat() }; val zk = if (db < 90) level / rms(z) * 10.0.pow(-db / 20) else 1.0
            for (i in x.indices) x[i] = (z[i] * zk + (if (i >= lead && i - lead < s.size) s[i - lead] * k else 0.0)).toFloat()
            var p = 0; while (p + 160 <= x.size) { a.hear("x", ShortArray(160) { (x[p + it].coerceIn(-1f, 1f) * 32767).toInt().toShort() }, 16000); p += 160; t += 10 }
            val b = a.say(); a.forget(); t += 3000; if (b == null) { none++; bad += n; continue }
            // slide the original over what came back: how much of its loud part is there?
            val y = FloatArray(b.pcm.size) { b.pcm[it] / 32768f }; val m = last - first; var best = 0.0; var at = 0; val g = 40
            for (o in -m / 3 until max(1, y.size - m / 3) step g) { var c = 0.0; var ey = 1e-9; var es = 1e-9; var i = 0; while (i < m) { val v = if (o + i in y.indices) y[o + i] else 0f; val w = s[first + i]; c += v * w; ey += v * v; es += w * w; i += 23 }; val h = c / sqrt(ey * es); if (h > best) { best = h; at = o } }
            val missFront = max(0, -at); val missEnd = max(0, at + m - y.size); lost += (missFront + missEnd).toDouble() / m; if (missFront > 16000 * .08 || missEnd > 16000 * .15) { cut++; bad += "$n(${missFront / 16},${missEnd / 16})" } else good++; extra += (y.size - m) / 16000.0 }
        return "$kind $db dB, level $level: ${names.size} sentences, whole $good, a bit cut $cut, not kept $none, lost ${"%.1f".format(100 * lost / names.size)}%, extra ${"%.2f".format(extra / max(1, names.size - none))} s ${bad.take(5)}" }
    /** only noise: nothing may be kept */
    fun noise(kind: String, level: Double, minutes: Int): String { var t = 1_000_000L; val a = Again { t }; var kept = 0L; for (m in 0 until minutes * 2) { val z = VoiceLab.some(480000, m, kind); val k = level / rms(z); var p = 0; while (p + 160 <= z.size) { a.hear("x", ShortArray(160) { (z[p + it] * k).coerceIn(-1.0, 1.0).times(32767).toInt().toShort() }, 16000); p += 160; t += 10 }; kept += a.say()?.ms ?: 0; a.forget() }; return "only $kind at $level for $minutes min: kept ${kept / 1000.0} s" }
    /** the rules: two minutes, twelve seconds, two riders at once, the newest first */
    fun rules(): String { var t = 5_000L; val a = Again { t }; val bad = ArrayList<String>(); fun must(n: String, v: Boolean) { if (!v) bad += n }
        fun tone(who: String, f: Int, ms: Int, amp: Int = 6000, with: String = "", f2: Int = 0) { var i = 0; repeat(ms / 10) { val o = i; a.hear(who, ShortArray(480) { (amp * abs(sin(2 * PI * 2 * (o + it) / 48000)) * sin(2 * PI * f * (o + it) / 48000)).toInt().toShort() }, 48000); if (with.isNotEmpty()) a.hear(with, ShortArray(480) { (amp * abs(sin(2 * PI * 2 * (o + it) / 48000)) * sin(2 * PI * f2 * (o + it) / 48000)).toInt().toShort() }, 48000); i += 480; t += 10 } }
        fun quiet(ms: Int, vararg who: String) = repeat(ms / 10) { for (w in who) a.hear(w, ShortArray(480), 48000); t += 10 }
        must("nothing yet", a.say() == null); quiet(3000, "a", "b"); tone("a", 500, 2000); quiet(3000, "a", "b"); var b = a.say(); must("two seconds, not ${b?.ms}", b != null && b.ms in 1900..2700 && b.who == listOf("a")); must("same again", a.say()?.ms == b?.ms)
        tone("b", 800, 3000); quiet(2000, "a", "b"); b = a.say(); must("both, a first: ${b?.who} ${b?.ms}", b!!.who == listOf("a", "b") && b.ms in 5000..6400); must("only a", a.say("a")!!.let { it.who == listOf("a") && it.ms < 2700 }); must("nobody called c", a.say("c") == null)
        quiet(20000, "a", "b"); tone("a", 500, 1000); quiet(1000, "a", "b"); must("long ago stays out", a.say()!!.ms in 900..1700)
        quiet(125000, "a", "b"); must("gone after two minutes", a.say() == null && a.last() == 0L)
        tone("a", 500, 3000, with = "b", f2 = 900); quiet(2000, "a", "b"); b = a.say(); must("at once becomes one after the other: ${b?.ms}", b!!.who.size == 2 && b.ms in 6000..7600)
        a.forget(); repeat(16) { tone("a", 300 + it * 50, 900); quiet(200, "a") }; b = a.say(); must("a long story: the last twelve seconds, not ${b?.ms}", b!!.ms in 9000..12100); a.forget("a"); must("forgotten", a.say() == null)
        tone("a", 500, 60); quiet(3000, "a"); must("a click is no speech", a.say() == null); tone("a", 500, 1000, 700); quiet(1000, "a"); must("quiet talker made louder", a.say()!!.pcm.maxOf { abs(it.toInt()) } in 2000..2400)
        return if (bad.isEmpty()) "rules OK" else "FAIL $bad" }
}

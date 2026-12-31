package com.brc.buddy

/**
 * "Say again": the last few seconds of what the others said. It lives only in the phone's memory, on the phone of the rider who hears it, is never saved
 * or sent, and is gone after two minutes or when the ride ends. Only speech is kept: the quiet in between is left out, so asking gives the words at once.
 * Every rider has their own short list, so two riders who talked at the same time come one after the other.
 */
internal class Again(private val now: () -> Long) {
    companion object { const val KEEP = 120_000L; private const val SAID = 12; private const val PAUSE = 1300; private const val HELD = 6 } // milliseconds, seconds in one go, the silence that ends a turn, turns for each rider
    /** One time that somebody spoke. */
    private class Turn(val who: String, val at: Long, val rate: Int) { var pcm = ShortArray(rate * 2); var n = 0; var end = at
        fun put(s: ShortArray, c: Int) { // room for the last twelve seconds: a longer story loses its beginning
            val most = rate * SAID; if (n + c > most) { val cut = minOf(n, maxOf(c, most / 4)); System.arraycopy(pcm, cut, pcm, 0, n - cut); n -= cut }
            if (n + c > pcm.size) pcm = pcm.copyOf(minOf(most, maxOf(pcm.size * 2, n + c))); val m = minOf(c, pcm.size - n); System.arraycopy(s, 0, pcm, n, m); n += m } }
    /** Listens to one rider and finds where the words begin and end. Wind and engine that get through count as quiet, because the line between them moves along. */
    private class Voice { private var x1 = 0.0; private var y1 = 0.0; private var x2 = 0.0; private var y2 = 0.0
        /** How loud it is above 500 Hz. Speech has plenty there, the rumble of wind and engine very little. */
        fun loud(s: ShortArray, rate: Int): Double { val a = 1 / (1 + 2 * Math.PI * 500 / rate); var e = 0.0; for (v in s) { val x = v.toDouble(); y1 = a * (y1 + x - x1); x1 = x; y2 = a * (y2 + y1 - x2); x2 = y1; e += y2 * y2 }; return Math.sqrt(e / s.size) }
        private val past = DoubleArray(60); private var k = 0
        /** Speech goes up and down many times a second. Noise that has hardly moved for 0.6 seconds is wind or an engine, however loud it is. */
        fun steady(e: Double): Boolean { past[k++ % past.size] = e; if (k < past.size) return false; var lo = 1e9; var hi = 1.0; for (x in past) { if (x < lo) lo = x; if (x > hi) hi = x }; return lo > hi * .5 }
        var floor = 60.0; var loud = 0; var gap = 0; var turn: Turn? = null; val before = ArrayDeque<ShortArray>() }
    class Bit(val pcm: ShortArray, val rate: Int, val who: List<String>) { val ms get() = pcm.size * 1000L / rate }

    private val voices = HashMap<String, Voice>(); private val turns = ArrayList<Turn>()

    /** Ten milliseconds of one rider's voice, as it arrives. */
    @Synchronized fun hear(who: String, s: ShortArray, rate: Int) {
        if (s.isEmpty()) return; val v = voices.getOrPut(who) { Voice() }; val ms = s.size * 1000 / rate; val e = v.loud(s, rate); val steady = v.steady(e)
        val speech = !steady && e > maxOf(110.0, v.floor * 1.8); if (steady) v.floor += (e - v.floor) * .1 else if (e < v.floor) v.floor += (e - v.floor) * .08 else v.floor += (minOf(e, 4000.0) - v.floor) * (if (speech) .0006 else .01); v.floor = maxOf(v.floor, 12.0)
        v.loud = if (speech) minOf(v.loud + ms, 400) else maxOf(v.loud - ms / 2, 0)
        if (steady) v.turn?.let { if (it.n < rate) { turns -= it; v.turn = null; v.loud = 0 } } // it only looked like the start of a word
        val t = v.turn
        if (t != null && t.rate == rate) { v.gap = if (speech) 0 else v.gap + ms
            if (v.gap <= 350) { while (v.before.isNotEmpty()) { val b = v.before.removeFirst(); t.put(b, b.size) }; t.put(s, s.size); if (speech) t.end = now() } // short pauses belong to the sentence
            else { v.before.addLast(s); while (v.before.size * ms > 200) v.before.removeFirst(); if (v.gap > PAUSE) v.turn = null }
        } else { v.before.addLast(s); while (v.before.size * ms > 300) v.before.removeFirst()
            if (v.loud >= 90) { val n = Turn(who, now(), rate); while (v.before.isNotEmpty()) { val b = v.before.removeFirst(); n.put(b, b.size) }; v.turn = n; v.gap = 0; turns += n // the moment before the first word comes along, so it is not cut off
                turns.filter { it.who == who }.let { if (it.size > HELD) turns -= it.first() } } }
        old()
    }
    private fun old() { val a = now(); turns.removeAll { a - it.end > KEEP } }

    /** When somebody last said something, or 0. */
    @Synchronized fun last(who: String = ""): Long { old(); return turns.filter { who.isEmpty() || it.who == who }.maxOfOrNull { it.end } ?: 0 }

    /** The last words, up to twelve seconds: the newest turn, and what was said just before it. */
    @Synchronized fun say(who: String = ""): Bit? {
        old(); val l = turns.filter { (who.isEmpty() || it.who == who) && it.n > it.rate / 5 }.sortedBy { it.end }; val new = l.lastOrNull() ?: return null; val rate = new.rate; val take = ArrayList<Turn>(); var n = 0
        for (t in l.reversed()) { if (t.rate != rate || new.end - t.end > 15_000 || take.isNotEmpty() && n + t.n > rate * SAID) break; take.add(0, t); n += t.n }
        take.sortBy { it.at }; val quiet = rate / 5; val out = ShortArray(n + quiet * (take.size - 1)); var i = 0
        for (t in take) { // the same loudness for everybody, but wind is not blown up without end
            var top = 1; for (k in 0 until t.n) top = maxOf(top, Math.abs(t.pcm[k].toInt())); val g = (23000.0 / top).coerceIn(.7, 3.2); val soft = rate / 100
            for (k in 0 until t.n) { val edge = minOf(1.0, minOf(k, t.n - 1 - k).toDouble() / soft); out[i + k] = (t.pcm[k] * g * edge).toInt().coerceIn(-32767, 32767).toShort() }; i += t.n + quiet }
        return Bit(out, rate, take.map { it.who }.distinct())
    }
    @Synchronized fun forget(who: String = "") { if (who.isEmpty()) { voices.clear(); turns.clear() } else { voices -= who; turns.removeAll { it.who == who } } }
}

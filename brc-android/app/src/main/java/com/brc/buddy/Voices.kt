package com.brc.buddy

import android.content.Context
import android.os.Handler
import android.speech.tts.TextToSpeech
import android.speech.tts.Voice
import android.util.Log

/**
 * The voices on this phone that BRC can speak with. Every phone has others, so this looks at what is installed and picks the five best: English,
 * working without internet, good quality, Indian English first, and as different from each other as possible.
 */
internal object Voices {
    class V(val id: String, val place: String, val who: String, val score: Int) { val label get() = "$place English" + if (who.isEmpty()) "" else ", $who" }
    private const val GOOGLE = "com.google.android.tts"
    // Google does not say who speaks. Riders and app makers worked it out by listening; everybody else in its English set is a woman
    private val MEN = setOf("end", "ene", "gbb", "gbd", "rjs", "iol", "iom", "tpd", "aub", "aud")
    private val PLACE = mapOf("IN" to "Indian", "GB" to "British", "US" to "American", "AU" to "Australian")

    internal fun who(name: String): String { val n = name.lowercase(); val g = Regex("^en-[a-z]{2}-x-([a-z]{3})").find(n)?.groupValues?.get(1)
        return if (g != null) { if (g in MEN) "man" else "woman" } else if ("female" in n || Regex("(_|smt)f\\d\\d").containsMatchIn(n)) "woman" else if ("male" in n || Regex("(_|smt)m\\d\\d").containsMatchIn(n)) "man" else "" }
    private fun one(engine: String, v: Voice): V? { val l = v.locale ?: return null; if (l.language != "en" && l.language != "eng") return null
        if (v.isNetworkConnectionRequired || v.quality < Voice.QUALITY_NORMAL || TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED in (v.features ?: emptySet())) return null
        val c = when (l.country) { "IND" -> "IN"; "GBR" -> "GB"; "USA" -> "US"; "AUS" -> "AU"; else -> l.country }
        return V("$engine|${v.name}", PLACE[c] ?: l.displayCountry.ifEmpty { "Other" }, who(v.name), v.quality + (if (engine == GOOGLE) 40 else 0) - (if (v.name.endsWith("-language")) 60 else 0) + (PLACE.keys.indexOf(c).let { if (it < 0) 0 else 40 - 10 * it })) }
    /** First one of each kind, Indian first, then whatever is best of the rest. */
    internal fun five(all: List<V>, keep: String = ""): List<V> { val l = all.sortedWith(compareByDescending<V> { it.score }.thenBy { it.id }); val out = ArrayList<V>()
        for (p in PLACE.values) for (w in listOf("woman", "man")) l.firstOrNull { it.place == p && it.who == w }?.let { out += it }
        val first = out.take(5); val best = (first + l.filter { it !in first }).take(5)
        // the rider's own choice is always there to see
        val mine = l.firstOrNull { it.id == keep }; return if (mine == null || mine in best) best else best.dropLast(1) + mine }

    /** Asks each speech app on the phone in turn. h: the thread that does it. */
    fun best(c: Context, h: Handler, engines: List<String>, keep: String, done: (List<V>) -> Unit) {
        val ask = (listOf(GOOGLE).filter { it in engines } + engines.filter { it != GOOGLE }).take(3); val all = ArrayList<V>()
        fun next(i: Int) { if (i >= ask.size) return done(five(all, keep)); val e = ask[i]; var t: TextToSpeech? = null; var over = false
            fun end() { if (over) return; over = true; try { t?.shutdown() } catch (_: Exception) {}; next(i + 1) }
            h.postDelayed({ end() }, 6000)
            t = TextToSpeech(c, { ok -> h.post { if (!over) { try { if (ok == TextToSpeech.SUCCESS) t?.voices?.forEach { v -> one(e, v)?.let { all += it } } } catch (x: Exception) { Log.w("BRC", "voices of $e: $x") }; end() } } }, e) }
        next(0)
    }
}

package com.brc.buddy

import android.media.AudioFormat
import android.speech.tts.SynthesisCallback
import android.speech.tts.SynthesisRequest
import android.speech.tts.TextToSpeech
import android.speech.tts.TextToSpeechService
import android.speech.tts.Voice
import android.util.Log
import java.util.Locale
import kotlin.math.PI
import kotlin.math.sin

/** Only in test builds: a speech app with voices named like Google's, because the virtual phone has none. It hums, and writes down who said what. */
class FakeVoices : TextToSpeechService() {
    private val all = listOf(v("en-in-x-ena-local", "IN", 400), v("en-in-x-end-local", "IN", 400), v("en-in-x-enc-local", "IN", 400), v("en-IN-language", "IN", 400), v("en-gb-x-gba-local", "GB", 400), v("en-gb-x-rjs-local", "GB", 400), v("en-us-x-sfg-local", "US", 400),
        v("en-in-x-ene-network", "IN", 500, net = true), v("en-us-x-iom-local", "US", 400, gone = true), v("en-au-x-aub-local", "AU", 200), Voice("hi-in-x-hia-local", Locale("hi", "IN"), 400, 200, false, setOf()))
    private fun v(n: String, c: String, q: Int, net: Boolean = false, gone: Boolean = false) = Voice(n, Locale("en", c), q, 200, net, if (gone) setOf(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED) else setOf())
    override fun onGetVoices() = if (getSharedPreferences("fake", 0).getBoolean("few", false)) all.filter { it.name == "en-gb-x-rjs-local" } else all
    override fun onIsValidVoiceName(n: String) = if (onGetVoices().any { it.name == n }) TextToSpeech.SUCCESS else TextToSpeech.ERROR
    override fun onLoadVoice(n: String) = onIsValidVoiceName(n)
    override fun onGetDefaultVoiceNameFor(l: String, c: String, x: String) = "en-us-x-sfg-local"
    override fun onIsLanguageAvailable(l: String?, c: String?, x: String?) = TextToSpeech.LANG_COUNTRY_AVAILABLE
    override fun onGetLanguage() = arrayOf("eng", "USA", ""); override fun onLoadLanguage(l: String?, c: String?, x: String?) = TextToSpeech.LANG_COUNTRY_AVAILABLE
    override fun onStop() {}
    override fun onSynthesizeText(r: SynthesisRequest, c: SynthesisCallback) { Log.i("BRCT", "SAID ${r.voiceName} | ${r.charSequenceText}"); c.start(16000, AudioFormat.ENCODING_PCM_16BIT, 1); val b = ByteArray(3200) { i -> val s = (3000 * sin(2 * PI * 300 * (i / 2) / 16000)).toInt(); if (i % 2 == 0) s.toByte() else (s shr 8).toByte() }; repeat(4) { c.audioAvailable(b, 0, b.size) }; c.done() }
}

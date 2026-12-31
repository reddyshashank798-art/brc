package com.brc.buddy

import android.content.Context
import android.os.Process
import android.os.SystemClock
import android.util.Log
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.KeywordSpotter
import com.k2fsa.sherpa.onnx.KeywordSpotterConfig
import com.k2fsa.sherpa.onnx.OnlineModelConfig
import com.k2fsa.sherpa.onnx.OnlineTransducerModelConfig
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * Voice commands: "Hey buddy" (or "Listen buddy"), then a command such as "fuel break".
 * It only knows the words in voice/words.py. Everything happens inside the phone, and no sound is kept.
 * It hears the same microphone sound that goes to the group, so it works during a ride once another rider is connected.
 */
class Ear(ctx: Context, private val heard: (what: String) -> Unit) {
    companion object { const val WAKE = "wake"; const val NOTHING = "nothing"; private const val LISTEN = 6000L }
    private val q = ArrayBlockingQueue<Pair<FloatArray, Int>>(300); @Volatile private var open = true
    /** The crash question is open: now only "I need help" and "I am fine" count, after "Hey buddy". Other times "I am fine" is not known at all. */
    @Volatile var answering = false
    /** pieces of sound so far; the tests use it to see that the microphone also reaches BRC while you are muted */
    @Volatile var pieces = 0; private set
    /** loading takes a few seconds; until then nothing is heard */
    @Volatile var ready = false; private set
    /** That was not you: go back to waiting. */
    @Volatile private var drop = false; fun forget() { drop = true }

    /** Many phones and helmets give perfect zeros when nobody speaks. The listener never learned such a silence, and then misses one "Hey buddy" in five
     *  after it let one go because a friend was talking. So it gets a faint hiss, as from any microphone. Nobody hears it: it goes only to the listener. */
    private var hiss = 1; private fun hiss(): Float { hiss = hiss xor (hiss shl 13); hiss = hiss xor (hiss ushr 17); hiss = hiss xor (hiss shl 5); return hiss * (.001f / Int.MAX_VALUE) }

    /** 16-bit sound from the microphone, any rate. Called often, so it only copies. */
    fun sound(b: ByteArray, rate: Int, channels: Int) { if (!open) return; pieces++; if (!ready) return; val n = b.size / 2 / channels; val f = FloatArray(n) { val i = it * channels * 2; ((b[i].toInt() and 255) or (b[i + 1].toInt() shl 8)) / 32768f + hiss() }; if (!q.offer(f to rate)) q.clear() }
    fun close() { open = false; q.clear() }

    /** takes out the deep rumble of wind and engine: two second-order high-pass filters at 220 Hz */
    private class Rumble(rate: Int) { private val w = 2 * PI * 220 / rate; private val al = sin(w) / 1.4142; private val a0 = 1 + al; private val b0 = (1 + cos(w)) / 2 / a0; private val a1 = -2 * cos(w) / a0; private val a2 = (1 - al) / a0; private val m = Array(2) { DoubleArray(4) }
        fun clean(x: FloatArray) { for (s in m) for (i in x.indices) { val v = x[i].toDouble(); val y = b0 * (v - 2 * s[0] + s[1]) - a1 * s[2] - a2 * s[3]; s[1] = s[0]; s[0] = v; s[3] = s[2]; s[2] = y; x[i] = y.toFloat() } } }

    private val worker = thread(isDaemon = true, name = "ear", priority = Thread.NORM_PRIORITY - 1) {
        try {
            // the group's voices come first: wait until they are connected, then load quietly in the background
            Process.setThreadPriority(Process.THREAD_PRIORITY_BACKGROUND); var n = 0; while (open && n++ < 40) Thread.sleep(100)
            // two listeners: a light one that waits for "Hey buddy" all the time, and a careful one that only runs for the few seconds after it.
            // the careful one knows whole sentences, "hey buddy fuel break", and hears the last two seconds again. Starting it after "buddy"
            // misses a third of the commands, because it would begin cold in the middle of speech
            fun make(words: String, paths: Int, score: Float, need: Float) = KeywordSpotter(ctx.assets, KeywordSpotterConfig(FeatureConfig(16000, 80, 0f), OnlineModelConfig(transducer = OnlineTransducerModelConfig("model/encoder.onnx", "model/decoder.onnx", "model/joiner.onnx"), tokens = "model/tokens.txt", numThreads = 1, modelType = "zipformer2"), paths, "model/$words", score, need, 1))
            val wake = make("wake.txt", 4, 5f, .02f); val command = make("commands.txt", 64, 1.5f, .05f); val answer = make("answers.txt", 64, 1.5f, .05f)
            var ear = wake; var st = wake.createStream(""); var until = 0L; var fresh = 0; var hp: Rumble? = null; var hpRate = 0; val back = ArrayDeque<FloatArray>()
            fun turn(to: KeywordSpotter) { st.release(); ear = to; st = to.createStream(""); fresh = 0 }
            Process.setThreadPriority(Process.THREAD_PRIORITY_DEFAULT + Process.THREAD_PRIORITY_LESS_FAVORABLE); q.clear(); ready = true
            while (open) {
                val (x, rate) = q.poll(300, TimeUnit.MILLISECONDS) ?: (null to 0); val now = SystemClock.elapsedRealtime()
                if (drop) { drop = false; if (ear !== wake) turn(wake) }
                if (ear !== wake && now > until) { turn(wake); heard(NOTHING) }
                if (x == null) continue
                if (rate != hpRate) { hp = Rumble(rate); hpRate = rate; back.clear(); turn(ear) }; hp!!.clean(x); back.addLast(x); var kept = back.sumOf { it.size }; while (kept > rate * 22 / 10) kept -= back.removeFirst().size
                st.acceptWaveform(x, rate); fresh += x.size
                while (open && ear.isReady(st)) { ear.decode(st); val w = ear.getResult(st).keyword; if (w.isEmpty()) continue
                    if (ear === wake) { until = now + LISTEN; heard(WAKE); turn(if (answering) answer else command); back.forEach { st.acceptWaveform(it, rate) } }
                    else { turn(wake); heard(w.substringBefore('.')) } }
                if (ear === wake && fresh > rate * 300 && q.isEmpty()) { turn(wake); back.forEach { st.acceptWaveform(it, rate); fresh += it.size } } // start clean now and then
            }
            st.release(); wake.release(); command.release(); answer.release()
        } catch (e: Throwable) { Log.e("BRC", "ear", e) }
    }
}

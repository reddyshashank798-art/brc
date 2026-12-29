package com.brc.buddy

import android.os.SystemClock

/**
 * Only in test builds: a helmet with a play and pause button, and Android's rules for it, copied from Android's own source (AudioDeviceBroker, BtHelper):
 * the voice link opens some time after it is asked for; when the helmet hangs up, the link closes, the helmet stays in the list, and the sound goes to the phone;
 * Android 12 and 13 do nothing when the same app asks for the same helmet again, Android 14 opens the link again.
 */
internal class FakeHelmet(private val old: Boolean, private val slow: Long) : Out {
    private val t0 = SystemClock.elapsedRealtime(); private var there = true; private var asked = 0; private var openAt = 0L; var refuse = 0; var wrong = false; val log = ArrayList<String>()
    private fun t() = SystemClock.elapsedRealtime() - t0
    private fun note(s: String) { log += "${t()}:$s" }
    private fun open() = openAt != 0L && t() >= openAt
    @Synchronized override fun all() = if (there) listOf(2, 7) else listOf(2)
    @Synchronized override fun now() = if (asked == 7) (if (open()) 7 else 1) else if (asked == 0) 1 else asked
    @Synchronized override fun use(type: Int, again: Boolean) { val had = !again && asked == 7; if (again) openAt = 0; asked = type; note("ask$type" + if (again) "again" else "")
        if (type != 7) openAt = 0 else if (!had || !old && openAt == 0L) { if (refuse > 0) { refuse--; note("refused") } else { openAt = t() + slow; android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ Ride.moved() }, slow + 20) } } }
    @Synchronized override fun off() { asked = 0; openAt = 0; note("off") }
    /** the button on the helmet */
    @Synchronized fun press() { openAt = 0; note("button") }
    @Synchronized fun plug(b: Boolean) { there = b; if (!b) { openAt = 0; if (asked == 7) asked = 0 }; note(if (b) "on" else "gone") }
    @Synchronized fun tell() = "t=${t()} now=${now()} log=${log.joinToString(" ")}"
}

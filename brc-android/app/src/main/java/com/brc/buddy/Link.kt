package com.brc.buddy

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URL
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec
import kotlin.concurrent.thread

const val PORT = 47821
const val TYPE = "_brcride._tcp."

/** How phones find each other. It only carries small set-up notes. Voice and messages go phone to phone. */
abstract class Link(val me: String, val got: (from: String, JSONObject) -> Unit) {
    @Volatile var open = true
    /** false when there is no way to that phone right now */
    abstract fun send(to: String, o: JSONObject): Boolean
    /** Another rider now runs the ride */
    open fun lead(id: String) {}
    /** gone: this phone leaves the ride. last: nobody else is left in it. */
    open fun close(gone: Boolean = true, last: Boolean = false) { open = false }
}

private class Wire(val s: Socket) {
    private val q = LinkedBlockingQueue<String>(500)
    init {
        s.tcpNoDelay = true; s.keepAlive = true
        thread(isDaemon = true) { try { val o = s.getOutputStream(); while (!s.isClosed) { val l = q.poll(5, TimeUnit.SECONDS) ?: "{\"t\":\"ping\"}"; o.write((l + "\n").toByteArray()); o.flush() } } catch (_: Exception) {}; shut() }
    }
    fun put(o: JSONObject) { q.offer(o.toString()) }
    fun shut() { try { s.close() } catch (_: Exception) {} }
    /** Reads notes until the line breaks. A phone that goes silent for 16 seconds counts as gone. */
    fun read(f: (JSONObject) -> Unit) { s.soTimeout = 16000; val r = BufferedReader(InputStreamReader(s.getInputStream())); while (true) { val l = r.readLine() ?: break; if (l.length > 200_000) break; val o = try { JSONObject(l) } catch (_: Exception) { continue }; if (o.optString("t") != "ping") f(o) } }
}

/** The phone that starts the ride listens on the Wi-Fi or hotspot and passes notes between riders. */
class LocalHost(ctx: Context, me: String, val code: String, name: String, got: (String, JSONObject) -> Unit) : Link(me, got) {
    private val wires = ConcurrentHashMap<String, Wire>()
    @Volatile private var srv: ServerSocket? = null
    private val nsd = ctx.getSystemService(NsdManager::class.java)
    private val reg = object : NsdManager.RegistrationListener { override fun onRegistrationFailed(i: NsdServiceInfo?, e: Int) { Log.w("BRC", "nsd reg $e") } override fun onUnregistrationFailed(i: NsdServiceInfo?, e: Int) {} override fun onServiceRegistered(i: NsdServiceInfo?) {} override fun onServiceUnregistered(i: NsdServiceInfo?) {} }
    init {
        // the door may still be closing from the last ride, so keep trying
        thread(isDaemon = true) { while (open) { try { val d = srv ?: ServerSocket().apply { reuseAddress = true; try { bind(InetSocketAddress(PORT)) } catch (e: Exception) { close(); throw e } }.also { srv = it; if (!open) it.close() }; val s = d.accept(); thread(isDaemon = true) { serve(s) } } catch (_: Exception) { if (open) Thread.sleep(500) } } }
        try { nsd.registerService(NsdServiceInfo().apply { serviceName = "BRC-$code"; serviceType = TYPE; port = PORT; setAttribute("n", name.take(40)) }, NsdManager.PROTOCOL_DNS_SD, reg) } catch (e: Exception) { Log.w("BRC", "nsd $e") }
    }
    private fun serve(s: Socket) {
        val w = Wire(s); var id = ""
        try { w.read { o ->
            if (id.isEmpty()) { if (o.optString("code") != code) { w.put(JSONObject().put("t", "nocode")); Thread.sleep(300); w.shut(); return@read }; id = o.optString("from").take(16); if (id.isEmpty() || id == me) { w.shut(); return@read }; wires.put(id, w)?.shut() }
            val to = o.optString("to"); o.put("from", id)
            if (to.isEmpty() || to == me || to == "host") got(id, o) else wires[to]?.put(o)
        } } catch (_: Exception) {}
        w.shut(); if (id.isNotEmpty()) wires.remove(id, w)
    }
    override fun send(to: String, o: JSONObject): Boolean { val w = wires[to] ?: return false; w.put(o.put("from", me).put("to", to)); return true }
    override fun close(gone: Boolean, last: Boolean) { super.close(gone, last); try { nsd.unregisterService(reg) } catch (_: Exception) {}; thread { Thread.sleep(400); try { srv?.close() } catch (_: Exception) {}; wires.values.forEach { it.shut() } } }
}

/** A phone that joins. Looks for the ride on the Wi-Fi, then on the hotspot owner's address. Reconnects by itself every 2 seconds. */
class LocalJoin(private val ctx: Context, me: String, val code: String, private val hello: JSONObject, private val find: Finder, private val state: (Boolean) -> Unit, got: (String, JSONObject) -> Unit) : Link(me, got) {
    @Volatile private var w: Wire? = null
    private val cm = ctx.getSystemService(ConnectivityManager::class.java)
    // after everything it uses: a thread started earlier may run before the lines below it, and that closed the app now and then
    init { thread(isDaemon = true) { while (open) { try { for ((n, a) in places()) { if (!open) break; run(n, a) } } catch (e: Exception) { Log.w("BRC", "join $e") }; if (open) Thread.sleep(2000) } } }
    // Every Wi-Fi this phone is on, also one without internet, where Android itself would rather use mobile data
    @Suppress("DEPRECATION") private fun wifis() = cm.allNetworks.filter { cm.getNetworkCapabilities(it)?.let { c -> c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) } == true }
    private fun places(): List<Pair<Network?, InetSocketAddress>> { val l = ArrayList<Pair<Network?, InetSocketAddress>>(); val nets = wifis(); find.at(code).forEach { a -> l += null to a; nets.forEach { l += it to a } }
        nets.forEach { n -> cm.getLinkProperties(n)?.routes?.forEach { r -> val g = r.gateway; if (r.isDefaultRoute && g is Inet4Address && !g.isAnyLocalAddress) l += n to InetSocketAddress(g, PORT) } }; return l.distinct() }
    private fun run(n: Network?, a: InetSocketAddress) {
        val s = Socket(); try { n?.bindSocket(s); s.connect(a, 1500) } catch (_: Exception) { try { s.close() } catch (_: Exception) {}; return }
        val x = Wire(s); w = x; x.put(JSONObject(hello.toString()).put("from", me).put("to", "host").put("code", code)); state(true)
        try { x.read { got(it.optString("from"), it) } } catch (_: Exception) {}
        x.shut(); w = null; state(false)
    }
    override fun send(to: String, o: JSONObject): Boolean { val x = w ?: return false; x.put(o.put("from", me).put("to", to)); return true }
    override fun close(gone: Boolean, last: Boolean) { super.close(gone, last); thread { Thread.sleep(400); w?.shut() } }
}

/** Rides on this Wi-Fi. */
class Finder(ctx: Context, private val changed: (Map<String, String>) -> Unit) {
    private val nsd = ctx.getSystemService(NsdManager::class.java)
    private class Seen(val code: String, val at: InetSocketAddress, val name: String)
    // by announced name: when a new leader takes over, Android calls the second announcement "BRC-1234 (2)"
    private val seen = ConcurrentHashMap<String, Seen>()
    private val one = Executors.newSingleThreadExecutor(); @Volatile private var on = false
    fun at(code: String) = seen.values.filter { it.code == code }.map { it.at }
    private fun codeOf(n: String) = Regex("^BRC-([A-Z0-9]{4,6})").find(n)?.groupValues?.get(1)
    private fun tell() = changed(seen.values.associate { it.code to it.name })
    private val l = object : NsdManager.DiscoveryListener {
        override fun onStartDiscoveryFailed(t: String?, e: Int) { on = false } override fun onStopDiscoveryFailed(t: String?, e: Int) {} override fun onDiscoveryStarted(t: String?) {} override fun onDiscoveryStopped(t: String?) {}
        override fun onServiceFound(i: NsdServiceInfo) { if (i.serviceName.startsWith("BRC-")) one.execute { look(i) } }
        override fun onServiceLost(i: NsdServiceInfo) { seen.remove(i.serviceName); tell() }
    }
    // Android resolves one service at a time
    private fun look(i: NsdServiceInfo) { val d = java.util.concurrent.CountDownLatch(1); @Suppress("DEPRECATION") nsd.resolveService(i, object : NsdManager.ResolveListener { override fun onResolveFailed(x: NsdServiceInfo?, e: Int) { d.countDown() } @Suppress("DEPRECATION") override fun onServiceResolved(x: NsdServiceInfo) { val c = codeOf(x.serviceName); if (x.host != null && c != null) { seen[x.serviceName] = Seen(c, InetSocketAddress(x.host, x.port), x.attributes["n"]?.let { String(it) } ?: "Ride"); tell() }; d.countDown() } }); d.await(6, TimeUnit.SECONDS) }
    fun start() { if (on) return; on = true; try { nsd.discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, l) } catch (_: Exception) { on = false } }
    fun stop() { if (!on) return; on = false; try { nsd.stopServiceDiscovery(l) } catch (_: Exception) {} }
}

/** The ride code locks everything that goes over the internet: the online service only sees scrambled notes at an address that nobody can guess. */
class Lock(code: String) {
    private val k = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(code.toCharArray(), "BRC ride".toByteArray(), 50_000, 384)).encoded
    val room = k.take(16).joinToString("") { "%02x".format(it) }
    private val key = SecretKeySpec(k, 16, 32, "AES")
    fun shut(o: JSONObject): String { val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.ENCRYPT_MODE, key); return Base64.encodeToString(c.iv + c.doFinal(o.toString().toByteArray()), Base64.NO_WRAP) }
    fun open(s: String): JSONObject? = try { val b = Base64.decode(s, 0); val c = Cipher.getInstance("AES/GCM/NoPadding"); c.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, b, 0, 12)); JSONObject(String(c.doFinal(b, 12, b.size - 12))) } catch (_: Exception) { null }
}

/** Over mobile internet: locked notes go through a small online mailbox (a Firebase Realtime Database address). Every rider reads only their own box. */
class Online(ctx: Context, private val base: String, me: String, code: String, private val host: Boolean, private val name: String, private val hello: JSONObject, relays: (JSONArray) -> Unit, private val state: (Boolean) -> Unit, got: (String, JSONObject) -> Unit) : Link(me, got) {
    private class Note(val path: String, val text: String?) { val born = SystemClock.elapsedRealtime() }
    private val lock by lazy { Lock(code) }; private val out = LinkedBlockingQueue<Note>(400); private val okId = Regex("[a-z0-9]{4,16}")
    @Volatile private var c: HttpURLConnection? = null; @Volatile private var hostId = if (host) me else ""; @Volatile private var up = false; @Volatile private var gone = false; @Volatile private var last = false
    /** how far this phone's clock is from the service's clock: a phone with a wrong clock must still work */
    @Volatile private var skew = 0L; private var count = 0; private val boxes = LinkedHashSet<String>()
    private fun now() = System.currentTimeMillis() + skew
    private val cm = ctx.getSystemService(ConnectivityManager::class.java); private var net: Network? = null
    // from Wi-Fi to mobile data or back: the old line is dead, so call again at once
    private val moved = object : ConnectivityManager.NetworkCallback() { override fun onAvailable(n: Network) { val old = net; net = n; if (old != null && old != n) thread(isDaemon = true) { c?.disconnect() } } }

    private fun http(how: String, url: String, body: String? = null): String? { val h = URL(url).openConnection() as HttpURLConnection
        return try { h.connectTimeout = 6000; h.readTimeout = 8000; h.requestMethod = how; if (body != null) { h.doOutput = true; h.setRequestProperty("Content-Type", "application/json"); h.outputStream.use { it.write(body.toByteArray()) } }
            val r = h.responseCode; if (h.date > 0) skew = h.date + 500 - System.currentTimeMillis(); val t = (if (r in 200..299) h.inputStream else h.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (r in 200..299) t else { Log.w("BRC", "online $how $r ${t.take(80)}"); null } } catch (e: Exception) { h.disconnect(); null } }
    private fun call(how: String, path: String, body: String? = null) = http(how, "$base/rides/${lock.room}/$path.json" + (if (how == "GET") "" else "?print=silent"), body)

    init {
        try { cm.registerDefaultNetworkCallback(moved) } catch (e: Exception) { Log.w("BRC", "net $e") }
        thread(isDaemon = true) { while (open) { try { listen() } catch (_: Exception) {}; if (up) { up = false; state(false) }; if (open) Thread.sleep(2000) } }
        thread(isDaemon = true) { try { post() } catch (e: Exception) { Log.w("BRC", "post $e") } }
        // relays for phones whose networks block a direct line. They are kept online, so they can change without a new app
        thread(isDaemon = true) { http("GET", "$base/config/ice.json")?.let { try { relays(if (it.trim() == "null") JSONArray() else JSONArray(it)) } catch (_: Exception) {} } }
    }
    private fun listen() {
        if (host) { if (call("PUT", "host", JSONObject.quote(lock.shut(JSONObject().put("id", me).put("n", name)))) == null) return }
        else { val h = (call("GET", "host") ?: return).trim(); if (h == "null") { got("", JSONObject().put("t", "nocode")); return }; hostId = lock.open(JSONArray("[$h]").getString(0))?.optString("id") ?: return }
        val h = URL("$base/rides/${lock.room}/in/$me.json").openConnection() as HttpURLConnection; c = h; h.setRequestProperty("Accept", "text/event-stream"); h.connectTimeout = 6000; h.readTimeout = 45000
        try {
            if (h.responseCode != 200) return; up = true; state(true); if (!host) send("host", hello)
            val r = h.inputStream.bufferedReader(); var ev = ""
            while (open) { val l = r.readLine() ?: break; if (l.startsWith("event:")) { ev = l.drop(6).trim(); if (ev == "cancel" || ev == "auth_revoked") break } else if (l.startsWith("data:") && (ev == "put" || ev == "patch")) {
                val o = JSONObject(l.drop(5).trim()); val p = o.optString("path"); val d = o.opt("data")
                if (p == "/") (d as? JSONObject)?.let { it.keys().asSequence().sorted().toList().forEach { k -> take(k, it.opt(k)) } } else if (p.count { it == '/' } == 1) take(p.drop(1), d) } }
        } finally { h.disconnect() }
    }
    private fun take(k: String, v: Any?) { if (v !is String) return; out.offer(Note("$me/$k", null)); val o = lock.open(v) ?: return; if (now() - o.optLong("at") < 60_000 && okId.matches(o.optString("from"))) got(o.optString("from"), o) }
    /** Sends what is waiting in one go: many small notes at once cost one trip instead of twenty. */
    private fun post() {
        while (true) {
            val f = out.poll(1, TimeUnit.SECONDS)
            if (f == null) { if (open) continue; if (gone) tidy(); return }
            Thread.sleep(40); val l = arrayListOf(f); out.drainTo(l, 60); var n = 0
            while (true) { val t = SystemClock.elapsedRealtime(); val b = JSONObject(); l.filter { it.text == null || t - it.born < 30_000 }.forEach { b.put(it.path, it.text ?: JSONObject.NULL) }
                if (b.length() == 0 || call("PATCH", "in", b.toString()) != null || ++n > (if (open) 8 else 1)) break; Thread.sleep(minOf(500L * n, 3000L)) }
        }
    }
    /** Leaves nothing behind. The last rider also empties the boxes of riders whose phone died before it could. */
    private fun tidy() { val b = JSONObject().put(me, JSONObject.NULL); if (last) synchronized(boxes) { boxes.forEach { b.put(it, JSONObject.NULL) } }
        for (i in 1..4) { if ((!last || !host || call("DELETE", "host") != null) && call("PATCH", "in", b.toString()) != null) return; Thread.sleep(1000L * i) } }
    override fun lead(id: String) { hostId = id }
    override fun send(to: String, o: JSONObject): Boolean { val t = if (to == "host") hostId else to; if (!open || !okId.matches(t)) return false; synchronized(boxes) { boxes += t }
        val n = lock.shut(JSONObject(o.toString()).put("from", me).put("to", t).put("at", now())); if (n.length > 15_000) return false
        val k = synchronized(this) { "%012x%04x".format(now(), count++ and 0xffff) } + me.take(4); out.offer(Note("$t/$k", n)); return up }
    override fun close(gone: Boolean, last: Boolean) { this.gone = gone; this.last = last; super.close(gone, last); try { cm.unregisterNetworkCallback(moved) } catch (_: Exception) {}; thread { c?.disconnect() } }
}

/** Hotspot and internet together: whichever reaches the other phone. The ride drops notes that arrive twice. */
class Both(me: String, got: (String, JSONObject) -> Unit, private val near: Link, private val far: Link) : Link(me, got) {
    override fun lead(id: String) { near.lead(id); far.lead(id) }
    override fun send(to: String, o: JSONObject): Boolean { val b = far.send(to, o); return near.send(to, o) || b }
    override fun close(gone: Boolean, last: Boolean) { super.close(gone, last); near.close(gone, last); far.close(gone, last) }
}

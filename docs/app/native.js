// The Android half of BRC (Ride.kt and Link.kt) finds phones and carries voice and messages.
// On the website this small stand-in does that job, so the app's real screens run unchanged.
// The page around it passes messages between the phones: see phones.js.
{
  const who = window.name || 'sak';
  const PEOPLE = {
    sak: { n: 'Sak', c: '#a0252b', t: 'sport', bat: 78 },
    yash: { n: 'Yash', c: '#2a5491', t: 'cruiser', bat: 82 },
    summs: { n: 'Summs', c: '#389575', t: 'naked', bat: 64 },
    maker: { n: 'You', c: '#d88a32', t: 'classic', bat: 90 }
  };
  const me = PEOPLE[who] || PEOPLE.sak;
  const others = Object.keys(PEOPLE).filter(k => k !== who && k !== 'maker');
  const up = (t, d) => parent.postMessage({ brc: 1, who, t, ...d }, '*');
  const ev = o => window.brc?.(o);
  // where each rider is on the road, in metres; they all ride north
  const LINE = { yash: 320, sak: 0, summs: -180, maker: -420 }, spot = k => ({ k: 'pos', soft: true, la: 13.365 + LINE[k] / 111320, lo: 77.69, ac: 5, sp: 15 + Math.sin(Date.now() / 5000 + LINE[k]), br: 0, at: Date.now() });
  let talking = [];

  // keep each phone's settings to itself, and out of the visitor's browser
  const mem = {
    'brc-me': JSON.stringify({ n: me.n, c: me.c, t: me.t, b: '' }),
    'brc-opt': JSON.stringify({ loc: true }),
    'brc-fav': JSON.stringify(['fuel', 'chai', 'wash', 'slow', 'wait', 'flat'])
  };
  try {
    Object.defineProperty(window, 'localStorage', { configurable: true, value: new Proxy(mem, {
      get: (t, k) => k === 'removeItem' ? x => { delete t[x] } : t[k],
      set: (t, k, v) => { t[k] = String(v); return true }
    }) });
  } catch {}

  try { Object.defineProperty(navigator, 'vibrate', { value: () => false }) } catch {}
  window.SITE = { who, phase: who === 'maker' ? 'dusk' : 'day' };
  window.Native = {
    online: () => false,
    crash: () => {}, tryCrash: () => {}, goOn: () => {}, ears: () => {}, cams: () => '[]', camsOn: () => {}, camGone: () => {}, camStill: () => {}, camShare: () => {}, camWipe: () => {}, fine: () => {}, help: () => {}, feels: () => true, version: () => '0.9.1',
    phone: () => JSON.stringify({ headset: 'Helmet headset', bat: me.bat, free: true }),
    state: () => JSON.stringify({
      active: true, id: who, host: who === 'sak' || who === 'maker', hostId: who === 'maker' ? who : 'sak', code: '4827', name: 'Sunday ride', start: Date.now() - 754000,
      peers: others.map(id => ({ id, n: PEOPLE[id].n, c: PEOPLE[id].c, y: PEOPLE[id].t, up: true, pos: spot(id) })), spot: spot(who)
    }),
    ready: () => ev({ e: 'perm', ok: true }),
    begin: (host, code, name, info) => up('begin', { host, code, name, info: JSON.parse(info) }),
    started: start => up('started', { start: +start }),
    leave: () => up('leave'),
    say: (to, json) => { const o = JSON.parse(json); up('say', { to, o }); if (o.k === 'msg' && (o.m === 'cam' || o.m === 'cop')) setTimeout(() => ev({ e: 'cams', m: o.m, saved: true, new: true }), 80) },
    allow: (id, yes) => up('allow', { id, yes }),
    kick: id => up('kick', { id }),
    look: on => up('look', { on }),
    mic: on => up('mic', { on }),
    hear: on => up('hear', { on }),
    share: text => up('share', { text }),
    speak: text => { up('speak', { text }); setTimeout(() => ev({ e: 'spoke' }), 700 + text.length * 55); return true },
    beep: (f, n) => up('beep', { f, n }),
    where: () => '{"allowed":true,"on":true,"net":true}', askPlace: () => ev({ e: 'placed', ok: true }), goTo: () => ev({ e: 'nomaps' }), showMe() {}, placeSettings() {},
    voices: () => ev({ e: 'voices', now: '', list: [] }), voice() {}, moreVoices() {},
    updateLook: asked => { if (asked) ev({ e: 'update', s: 'none' }) }, updateGet() {}, updateAllow() {}, updatePage() {},
    trip: () => '{}', picture: () => ev({ e: 'pic', ok: false }), again: () => ev({ e: 'again', s: 'none' }), againStop: () => {},
    musicFirst() {}, helmetRecord: () => '', talk: b => { if (!b) return ev({ e: 'mic', s: 0, why: 'tap' }); ev({ e: 'mic', s: 1 }); setTimeout(() => ev({ e: 'mic', s: 2 }), 900) },
    vol() {}, sound() {}, hush() {}, awake() {}, keep() {}, min() {}, appSettings() {}
  };

  addEventListener('message', e => {
    if (e.source !== parent || !e.data?.brcSite) return;
    if (e.data.ev) ev(e.data.ev);
    if (e.data.ev?.e === 'join') { const i = e.data.ev.p.id; LINE[i] = -420; if (!others.includes(i)) others.push(i); setTimeout(() => ev({ e: 'msg', id: i, o: spot(i) }), 200) }
    if (e.data.talk) talking = e.data.talk;
  });
  // the Android app reports who is speaking twice a second
  setInterval(() => ev({ e: 'talk', ids: talking }), 500);
  setInterval(() => { ev({ e: 'here', o: spot(who) }); for (const k of others) ev({ e: 'msg', id: k, o: spot(k) }) }, 4000);
}

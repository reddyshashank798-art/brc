// The live phones. Each one is the real app in its own frame; this file is the "air" between them:
// it passes their messages on, drops the signal when asked, and says who is talking.
const Phones = (() => {
  const box = who => document.querySelector(`.phone[data-who=${who}]`);
  const ic = n => `<span class="i" aria-hidden="true">${n}</span>`;
  const ALL = {
    sak: { n: 'Sak', c: '#a0252b', y: 'sport' }, yash: { n: 'Yash', c: '#2a5491', y: 'cruiser' },
    summs: { n: 'Summs', c: '#389575', y: 'naked' }, maker: { n: 'You', c: '#d88a32', y: 'classic' }
  };
  const TRIO = ['yash', 'sak', 'summs'], RIDES = { sak: 'Superbike', yash: 'Cruiser', summs: 'Naked bike' };
  let state, rides, waiting, ear = '', opened = () => {}, passed = () => {}, chat;
  const fresh = () => {
    state = {}; for (const k in ALL) state[k] = { info: ALL[k], frame: state?.[k]?.frame, mic: true, hears: true, cut: false, talk: false, look: false };
    rides = [{ code: '4827', name: 'Sunday ride', host: 'sak', start: 1, in: ['sak', 'yash', 'summs'] }]; waiting = [];
  };
  fresh();

  const post = (who, m) => state[who].frame?.contentWindow?.postMessage({ brcSite: 1, ...m }, '*');
  const ev = (who, e) => post(who, { ev: e });
  const rideOf = who => rides.find(r => r.in.includes(who));
  const mates = who => (rideOf(who)?.in || []).filter(k => k !== who);
  const linked = (a, b) => !!state[a] && !!state[b] && !state[a].cut && !state[b].cut; // a guest who only joined for show has no phone here
  const card = who => { const i = state[who].info; return { id: who, n: i.n, c: i.c, y: i.y, up: true } };

  function voices() { for (const who in state) post(who, { talk: state[who].hears ? mates(who).filter(k => state[k].talk && state[k].mic && linked(who, k)) : [] }) }
  function nearby() { for (const who in state) if (state[who].look) ev(who, { e: 'near', rides: rides.filter(r => !r.in.includes(who)).map(r => ({ code: r.code, name: r.name })) }) }
  function deliver(from, to, o) { if (!o.soft) passed(from, to); ev(to, { e: 'msg', id: from, o }); if (!o.soft) ev(from, { e: 'got', id: to, i: o.i }) }
  function send(from, to, o) {
    o.at ??= Date.now();
    for (const k of to ? [to] : mates(from)) {
      if (!linked(from, k)) { if (!o.soft) waiting.push([from, k, o]); continue }
      setTimeout(() => linked(from, k) && deliver(from, k, o), 110 + Math.random() * 160);
    }
  }
  function cut(who, off) {
    state[who].cut = off; for (const k of mates(who)) if (!state[k].cut) { ev(k, { e: off ? 'down' : 'up', id: who }); ev(who, { e: off ? 'down' : 'up', id: k }) }
    if (!off) { const now = waiting.filter(w => linked(w[0], w[1])); waiting = waiting.filter(w => !linked(w[0], w[1])); setTimeout(() => now.forEach(w => deliver(...w)), 500) }
    voices();
  }
  function enter(who, r) {
    for (const k of r.in) { ev(k, { e: 'join', p: card(who) }); setTimeout(() => ev(k, { e: 'up', id: who }), 300) }
    const old = [...r.in]; r.in.push(who); ev(who, { e: 'welcome', ride: r.name, host: r.host, start: r.start ? Date.now() - 754000 : 0 });
    setTimeout(() => { for (const k of old) { ev(who, { e: 'join', p: card(k) }); setTimeout(() => ev(who, { e: 'up', id: k }), 200) } voices(); nearby() }, 80);
  }
  function exit(who) {
    const r = rideOf(who); if (!r) return; r.in = r.in.filter(k => k !== who); for (const k of r.in) ev(k, { e: 'gone', id: who });
    if (!r.in.length) rides = rides.filter(x => x !== r); else if (r.host === who) { r.host = r.in[0]; for (const k of r.in) ev(k, { e: 'host', id: r.host }) }
    voices(); nearby();
  }

  // what a phone asks for
  const ASK = {
    open(who) { box(who).classList.add('on'); opened(who); voices() },
    say(who, d) { send(who, d.to, d.o) },
    mic(who, d) { state[who].mic = d.on; voices() },
    hear(who, d) { state[who].hears = d.on; voices() },
    look(who, d) { state[who].look = d.on; if (d.on) setTimeout(nearby, 700) },
    begin(who, d) {
      exit(who); state[who].info = { ...state[who].info, ...d.info };
      if (d.host) { rides.push({ code: d.code, name: d.name, host: who, start: 0, in: [who] }); return nearby() }
      const r = rides.find(x => x.code === d.code); if (!r) return;
      setTimeout(() => { ev(who, { e: 'link', id: r.host, on: true }); r.start ? ev(r.host, { e: 'ask', p: card(who) }) : enter(who, r) }, 900);
    },
    allow(who, d) { const r = rideOf(who); if (!r || r.in.includes(d.id)) return; d.yes ? enter(d.id, r) : ev(d.id, { e: 'refused' }) },
    started(who, d) { const r = rideOf(who); if (r) r.start = d.start },
    kick(who, d) { exit(d.id); ev(d.id, { e: 'kicked' }) },
    leave(who) { exit(who) },
    speak(who, d) { heard(who, d.text) },
    beep(who, d) { if (who === ear || (who === 'maker' && ear)) Sound.beep(d.f, d.n) }
  };
  addEventListener('message', e => {
    const d = e.data; if (!d?.brc || !(d.who in state) || !state[d.who].frame || e.source !== state[d.who].frame.contentWindow) return;
    ASK[d.t]?.(d.who, d);
  });

  // under each phone: what its rider hears
  function heard(who, text) {
    const p = box(who)?.querySelector('figcaption p'); if (p) p.textContent = `“${text}”`;
    if (who === ear) Sound.say(text);
  }
  function listen(who) {
    ear = ear === who ? '' : who; if (ear) Sound.wake();
    for (const k of TRIO) { const b = box(k).querySelector('figcaption button'), on = k === ear; b.setAttribute('aria-pressed', on); b.innerHTML = ic(on ? 'volume_up' : 'volume_off') + (on ? 'Listening' : 'Listen in') }
  }

  function fit(f) { const w = f.parentElement.clientWidth, h = f.parentElement.clientHeight, k = w / 366, top = 34; f.style.width = '366px'; f.style.height = Math.round(h / k - top - 16) + 'px'; f.style.transform = `scale(${k})`; f.parentElement.style.setProperty('--top', top * k + 'px') }
  const sizes = new ResizeObserver(l => l.forEach(x => { const f = x.target.querySelector('iframe'); if (f) fit(f) }));
  function put(who) {
    const shell = box(who).querySelector('.shell'); shell.innerHTML = `<div class="glass"><div class="stat" aria-hidden="true"><span>9:41</span><span>${ic('wifi_tethering')}</span></div><div class="pillb"></div></div>`;
    const f = document.createElement('iframe'); f.name = who; f.title = who === 'maker' ? 'BRC with your changes' : `BRC on ${ALL[who].n}’s phone`; f.src = 'app/index.html';
    state[who].frame = f; shell.firstChild.prepend(f); fit(f); sizes.observe(shell.firstChild);
  }
  // now and then somebody chats, until something important happens
  function chatter() {
    clearTimeout(chat); chat = setTimeout(() => {
      const who = ['yash', 'summs'][Math.random() * 2 | 0]; if (!document.hidden) talk(who, 1500 + Math.random() * 1500); chatter();
    }, 4500 + Math.random() * 3500);
  }
  function talk(who, ms) { state[who].talk = true; voices(); setTimeout(() => { state[who].talk = false; voices() }, ms) }

  for (const k of TRIO) {
    box(k).querySelector('figcaption').innerHTML = `<b>${ALL[k].n}</b><small>${RIDES[k]}</small><p>${k === 'sak' ? 'Tap a sign on this phone.' : 'What this rider hears shows up here.'}</p><button aria-pressed="false">${ic('volume_off')}Listen in</button>`;
    box(k).querySelector('figcaption button').addEventListener('click', () => listen(k));
  }
  return {
    trio() { TRIO.forEach(put); chatter() }, maker() { put('maker') },
    again() { const f = {}; for (const k in state) f[k] = state[k].frame; fresh(); for (const k in f) state[k].frame = f[k]; TRIO.forEach(put); for (const k of TRIO) box(k).querySelector('p').textContent = '' },
    rest(list, v) { for (const k of list) post(k, { sleep: v }) },
    send(who, id) { post(who, { send: id }) }, mayday(who) { post(who, { mayday: 1 }) }, hey(who, id) { post(who, { ev: { e: 'ear', what: 'wake' } }); setTimeout(() => post(who, { ev: { e: 'ear', what: id } }), 1900) }, change(who, c) { post(who, { change: c }) },
    join(p) { for (const k of TRIO) { post(k, { ev: { e: 'join', p } }); post(k, { ev: { e: 'up', id: p.id } }) } },
    camera(who) { const at = Date.now() - 7 * 864e5, tell = (stage, s) => post(who, { ev: { e: 'cam', key: 'c1', m: 'cam', by: 'Yash', at, stage, s } }); clearInterval(this.camT); let s = 380; tell(1, s); this.camT = setInterval(() => { s -= 30; tell(s <= 0 ? 3 : s <= 200 && s > 170 ? 2 : 0, Math.max(0, s)); if (s <= 0) clearInterval(this.camT) }, 1000) },
    talk, cut, rideOf, onOpen(f) { opened = f }, onPass(f) { passed = f }, get state() { return state }
  };
})();

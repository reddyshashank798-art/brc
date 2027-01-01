{
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const ic = n => `<span class="i" aria-hidden="true">${n}</span>`;

// true only inside the Android app, where riders, voice and messages are real (see brc-android/real.js)
const REAL = !!window.Native; let realTick, realMic;

// id, group, icon, label, words spoken aloud
const MSG = [
['fuel', 'stop', 'local_gas_station', 'Fuel break', 'Fuel break. Stopping at the next pump.'],
['five', 'stop', 'timer', '5 min break', 'Five minute break.'],
['wash', 'stop', 'wc', 'Washroom break', 'Washroom break.'],
['food', 'stop', 'restaurant', 'Food break', 'Food break.'],
['chai', 'stop', 'local_cafe', 'Chai stop', 'Chai stop.'],
['water', 'stop', 'water_drop', 'Water break', 'Water break.'],
['photo', 'stop', 'photo_camera', 'Photo stop', 'Photo stop.'],
['tyre', 'stop', 'tire_repair', 'Tyre check', 'Tyre check. Stopping for air.'],
['call', 'stop', 'call', 'Phone call', 'I need to stop for a phone call.'],
['slow', 'haz', 'speed', 'Slow down', 'Slow down.'],
['hole', 'haz', 'warning', 'Bad road', 'Bad road ahead.'],
['cow', 'haz', 'pets', 'Animal on road', 'Animal on the road.'],
['jam', 'haz', 'traffic', 'Traffic ahead', 'Traffic ahead.'],
['rain', 'haz', 'rainy', 'Rain ahead', 'Rain ahead.'],
['slip', 'haz', 'water', 'Slippery road', 'Slippery road.'],
['cam', 'spot', 'speed_camera', 'Speed camera', 'Speed camera here.'],
['cop', 'spot', 'local_police', 'Cops', 'Cops here.'],
['ready', 'crew', 'thumb_up', 'Ready to go?', 'Ready to go?'],
['roll', 'crew', 'how_to_reg', 'All OK?', 'Roll call. Is everyone OK?'],
['wait', 'crew', 'front_hand', 'Wait for me', 'Wait for me.'],
['regroup', 'crew', 'groups', 'Regroup', 'Regroup. Let us come together.'],
['left', 'crew', 'turn_left', 'Turn left', 'Turn left ahead.'],
['right', 'crew', 'turn_right', 'Turn right', 'Turn right ahead.'],
['uturn', 'crew', 'u_turn_left', 'Wrong way', 'Wrong way. We need to turn back.'],
['flat', 'urg', 'tire_repair', 'Puncture', 'I have a puncture.'],
['bike', 'urg', 'build', 'Bike problem', 'Bike problem. I need to stop.'],
['ill', 'urg', 'sick', 'Feeling unwell', 'I am not feeling well. I need to stop.']];
const GROUPS = { haz: 'Road warnings', urg: 'Need help', crew: 'Group', stop: 'Stops', own: 'Your own', spot: 'Save this place' };
// picked by search so that colour-blind riders can tell them apart too
const COL = ['#a0252b', '#2a5491', '#389575', '#b58cc8', '#d88a32', '#d3d7d9'], WAS = [['#c8161d', '#0f5fb8', '#0f7d72', '#6d3fa0', '#e06a00', '#4a525a'], ['#b3262c', '#2c66a3', '#2f7a70', '#6a5590', '#c26a1e', '#8a9299']], fixCol = c => COL.includes(c) ? c : COL[Math.max(0, ...WAS.map(w => w.indexOf(c)))];
// sample places; the real app would search the map
const DEST = { hill: ['Hilltop viewpoint', 42], lake: ['Lakeside dhaba', 65], beach: ['Beach highway', 118] };
const PHASES = ['dawn', 'day', 'dusk', 'night'];

const store = { get: (k, d) => { try { return JSON.parse(localStorage['brc-' + k]) ?? d } catch { return d } }, del: k => { try { localStorage.removeItem('brc-' + k) } catch {} }, set: (k, v) => { try { localStorage['brc-' + k] = JSON.stringify(v) } catch {} } };
let me = store.get('me', null), fav = store.get('fav', ['fuel', 'five', 'wash', 'food', 'slow', 'wait']), own = store.get('own', []);
let opt = { speak: true, duck: true, awake: true, lag: true, crash: true, spots: true, pub: true, calls: true, home: true, glove: false, wait: '30 seconds', voice: true, check: true, btn: 'Mute my mic', fuel: 'Every 150 km', out: 'Helmet headset', unit: 'km', link: 'Automatic', mic: 'open', ...store.get('opt', {}) };
if (me) { me.t ??= 'classic'; me.c = fixCol(me.c) }
let S = { v: 'home', code: '4827', name: '', crew: [], start: 0, log: [], muted: false, ptt: false, direct: false, brk: 0, took: 0, phase: '', view: 'road', wide: false, pos: 1, pos0: 1, sos: '', host: true, cap: 'You', sweep: '', dest: '', seen: {}, net: 0, queue: 0, call: '', hear: 'all', meet: null, hold: 0, pk: 0, zoom: 0, form: {} };
let vols = store.get('vol', {}); const vol = n => vols[n] ?? 3;
const all = () => [...MSG, ...own.map(o => [o.id, 'own', 'chat', o.t, o.t])], find = id => all().find(m => m[0] === id);
const kind = m => m[1] === 'own' ? 'crew' : m[1], sign = m => `<span class="sign ${kind(m)}">${ic(m[2])}</span>`;
let ini = (n, c) => `<span class="av" style="--c:${c}" aria-hidden="true">${esc([...n].slice(0, 2).join(''))}</span>`;
const two = n => String(n).padStart(2, '0');
const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)), h = s / 3600 | 0; return (h ? h + ':' + two((s / 60 | 0) % 60) : (s / 60 | 0)) + ':' + two(s % 60) };
const dist = k => { const a = Math.abs(k); return opt.unit === 'km' ? (a < 1 ? Math.round(a * 100) * 10 + ' m' : a.toFixed(1) + ' km') : (a * .621).toFixed(1) + ' mi' };
const where = k => dist(k) + (k > 0 ? ' ahead' : ' behind');
let timers = []; const later = (f, ms) => timers.push(setTimeout(f, ms)), quiet = () => { timers.forEach(clearTimeout); timers = [] };
const ARJUN = { n: 'Arjun', c: COL[1], t: 'tourer', k: .2, bat: 82 }, PRIYA = { n: 'Priya', c: COL[2], t: 'scooter', k: -.4, bat: 46 }, KABIR = { n: 'Kabir', c: COL[3], t: 'sport', k: -.9, bat: 71 };
const MORE = [KABIR, { n: 'Zoya', c: COL[4], t: 'classic', k: .55, bat: 64 }, { n: 'Rohan', c: COL[5], t: 'tourer', k: -.65, bat: 38 }, { n: 'Meera', c: COL[0], t: 'sport', k: .8, bat: 90 }, { n: 'Dev', c: COL[1], t: 'scooter', k: -.2, bat: 57 }];

// sound
let audio;
function beep(f = 880, n = 1) { try { audio ??= new AudioContext(); for (let i = 0; i < n; i++) { const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .22; o.frequency.value = f; g.gain.setValueAtTime(.15, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .2) } } catch {} try { if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(n > 2 ? [300, 100, 300, 100, 300] : 80) } catch {} }
// words wait their turn. 3 mayday, 2 road warnings, 1 messages, 0 small news. Only something more important may interrupt
let sq = [], now1 = 0, sT;
function say(t, p = 1) {
  if (!opt.speak || (now1 && now1.t === t) || sq.some(x => x.t === t)) return; const x = { t, p, at: Date.now() };
  if (p > 2) sq = sq.filter(z => z.p > 1); if (now1 && p <= now1.p) return void sq.push(x);
  if (now1 && now1.p && p < 3) sq.push({ ...now1 }); speak(x)
}
function speak(x) { now1 = x; clearTimeout(sT); const end = () => { if (now1 !== x) return; clearTimeout(sT); now1 = 0; const t = Date.now(); sq = sq.filter(z => t - z.at < (z.p ? 20000 : 6000)).sort((a, b) => b.p - a.p || a.at - b.at); if (sq[0]) speak(sq.shift()) }; try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(x.t); u.onend = end; speechSynthesis.speak(u) } catch {} sT = setTimeout(end, 1500 + x.t.length * 110) }
const hush = () => { sq = []; now1 = 0; clearTimeout(sT); try { speechSynthesis.cancel() } catch {} };
let tt; function toast(t) { $('#toast').innerHTML = `<div>${esc(t)}</div>`; clearTimeout(tt); tt = setTimeout(() => $('#toast').innerHTML = '', 2600) }

// the road: time of day, and one speed that everything on it obeys
function phase() { const h = new Date().getHours(); document.body.dataset.p = S.phase || (h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 17 ? 'day' : h >= 17 && h < 19 ? 'dusk' : 'night') }
let sp = 1, goal = 1, raf = 0;
const pace = () => { for (const a of $('#scene').getAnimations({ subtree: true })) if (/^(roll|dash|spin|bob|plant)$/.test(a.animationName)) a.playbackRate = sp };
const flow = () => speed(S.v === 'lobby' || S.v === 'done' || (S.v === 'ride' && (S.brk || S.hold || S.down)) ? 0 : 1);
function speed(t) { goal = t; cancelAnimationFrame(raf); const step = () => { sp += (goal - sp) * .06; if (Math.abs(goal - sp) < .02) sp = goal; pace(); if (sp !== goal) raf = requestAnimationFrame(step) }; step() }
function plant(m) { if (sp < .3) return; $('#plant').innerHTML = `<div class="post">${sign(m)}</div>`; pace() }
$('#plant').addEventListener('animationend', () => $('#plant').innerHTML = '');
let wetT; function rain(ms = 14000) { $('#scene').classList.add('wet'); clearTimeout(wetT); wetT = setTimeout(() => $('#scene').classList.remove('wet'), ms) }

const role = r => { const n = r.me ? 'You' : r.n; return !/lobby|ride/.test(S.v) ? '' : S.cap === n ? '<span class="i rl" role="img" aria-label="Captain">flag</span>' : S.sweep === n ? '<span class="i rl" role="img" aria-label="Sweep, rides last">shield</span>' : '' };
const rider = (r, tag, note, cls = '', gaps = '', pos = '') => {
  const t = tag ? `<span class="tag">${pos ? `<span class="ps">${pos}</span>` : ''}<u><b></b><b></b><b></b></u>${esc(tag)}${role(r)}${!r.me && vol(r.n) === 0 && S.v === 'ride' ? '<span class="i" role="img" aria-label="Muted by you">volume_off</span>' : ''}<span class="mm"></span></span>` : '', tap = (gaps || cls.includes('tap')) && !r.me, el = tap ? 'button' : 'div';
  return `<${el} class="r ${gone(r) ? 'off' : ''} ${cls}" data-r="${esc(r.me ? '_me' : r.n)}" ${tap ? `data-a="rider:${esc(r.n)}" aria-label="Message only ${esc(r.n)}"` : ''}>${gaps ? `<span class="gapc">${t}<span class="gp">${gaps}</span></span>` : t}${ART.bike(r.t, r.c)}<small>${note || '&nbsp;'}</small></${el}>`
};
const line = () => [...S.crew, { n: 'You', c: me.c, t: me.t, k: 0, me: 1 }].sort((a, b) => a.k - b.k);
// distance to the nearest rider behind and in front, skipping anyone without signal
// without mobile signal phones reach about 200 m, and each rider passes messages to the next
const LINK = .2, gone = r => r.off || r.far;
function link() { const l = line().filter(r => !r.off), i = l.findIndex(r => r.me), was = S.crew.map(r => +!!r.far).join(); for (const r of S.crew) { r.was = r.far === false && S.direct; r.far = S.direct && !r.off } for (const d of [1, -1]) for (let j = i; l[j + d] && Math.abs(l[j + d].k - l[j].k) <= (l[j + d].was || l[j + d].me ? LINK + .06 : LINK); j += d) l[j + d].far = false;
  if (was === S.crew.map(r => +!!r.far).join()) return false; for (const r of S.crew) if (!gone(r) && r.miss) { toast(`${r.n} is close again and got ${r.miss} waiting message${r.miss > 1 ? 's' : ''}`); r.miss = 0 } return true }
const near = (l, i) => { const on = l.filter(r => !gone(r)), j = on.indexOf(l[i]); if (j < 0) return {}; return { back: j > 0 ? on[j].k - on[j - 1].k : 0, front: j < on.length - 1 ? on[j + 1].k - on[j].k : 0, lead: j === on.length - 1, last: j === 0, one: on.length < 2 } };
const gaps = (l, i) => { if (l[i].far) return '<span class="solo1">Out of reach</span>'; if (l[i].off) return `<span class="solo1">Lost ${clock(Date.now() - (l[i].seen || Date.now()))} ago</span>`; const g = near(l, i); return g.one ? `<span class="solo1">${S.direct && S.crew.length ? 'None in reach' : 'Riding alone'}</span>` : `<span>${g.last ? '&nbsp;Last' : ic('arrow_left') + dist(g.back).replace(' ', '')}</span><span>${g.lead ? 'Lead' : dist(g.front).replace(' ', '') + ic('arrow_right')}</span>` };
const PACK = {
  home: () => [PRIYA, { ...me, me: 1 }, ARJUN].map(r => rider(r, r.me ? me.n : '', '')).join(''),
  setup: () => rider(S.form, '', ''),
  lobby: () => line().map(r => rider(r, r.n, r.me ? 'You' : 'Ready', 'tap ' + (r.fresh ? 'in' : ''))).join(''),
  ride: () => line().map((r, i, l) => rider(r, r.n, r.me ? kmh() : ic('chat') + 'Message', '', gaps(l, i), l.length - i)).join(''),
  done: () => line().map(r => rider(r, r.n, '')).join('')
};
const say2 = n => n === 1 ? '1 rider' : n + ' riders';
const vel = () => (57 + 4 * Math.sin(Date.now() / 5000)) * sp;
// how far away to warn: about 25 seconds before, then about 13. The simulations showed 100 m is too late above 50 km/h
const warn1 = () => Math.max(.25, Math.min(.8, vel() / 3600 * 25)), warn2 = () => Math.max(.1, Math.min(.45, vel() / 3600 * 13));
const kmh = () => { const v = Math.round(vel()); return opt.unit === 'km' ? v + ' km/h' : Math.round(v * .621) + ' mph' };
let shown = '';
function pack() {
  const p = $('.pack'), f = PACK[S.v], n = S.crew.length + 1, park = S.v === 'lobby' || S.v === 'done', old = {}, live = S.v === 'ride';
  if (live) for (const e of p.children) old[e.dataset.r] = [e.getBoundingClientRect().left, e.classList.contains('talk')];
  p.className = `pack ${S.v === 'setup' ? 'solo' : ''} ${live ? 'ride-on' : ''} ${park ? `park n${n} ${n > 4 ? 'lanes' : ''} ${n > 8 ? 'many' : ''}` : ''}`; p.innerHTML = f ? f() : '';
  for (const r of S.crew) r.fresh = 0;
  if (live) { const now = line().map(r => r.n).join(); if (shown !== now) { const m = ride('_me'); p.scrollLeft = m.offsetLeft + m.offsetWidth / 2 - p.clientWidth / 2 } shown = now; for (const e of p.children) { const o = old[e.dataset.r]; if (!o) continue; if (o[1]) e.classList.add('talk'); const dx = o[0] - e.getBoundingClientRect().left; if (Math.abs(dx) > 4 && !matchMedia('(prefers-reduced-motion:reduce)').matches) e.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 900, easing: 'ease-in-out' }) } } else shown = '';
  const c = $('#cnt'); if (c) c.textContent = n; pace(); mic(); chart(1)
}
// map and timing tower
function chart(jump) {
  if (S.v !== 'ride' || S.view !== 'map') return; const m = $('#map'); if (!$('#cam')) m.innerHTML = MAP.html() + '<div class="tower" aria-label="Riding order"></div><span class="mnote">Sample map</span><button id="fm" data-a="wide" aria-label="Bigger map"></button><div id="zm"><button data-a="zoom:1.5" aria-label="Zoom in"><span class="i">add</span></button><button data-a="zoom:.667" aria-label="Zoom out"><span class="i">remove</span></button><button data-a="zoom:0" aria-label="Show the whole group"><span class="i">groups</span></button></div>';
  const l = line().reverse(), n = l.length;
  $('#fm').innerHTML = ic(S.wide ? 'close_fullscreen' : 'open_in_full');
  const nx = chip(), t = l.map((r, i) => { const g = near([...l].reverse(), n - 1 - i), in1 = `<b>${i + 1}</b><i style="background:${r.c}"></i><span>${esc(r.n)}</span><em>${gone(r) ? 'No signal' : g.lead ? 'Lead' : '+' + dist(g.front)}</em>`; return r.me ? `<div>${in1}</div>` : `<button data-a="rider:${esc(r.n)}">${in1}</button>` }).join('') + (S.dest ? `<button class="go" data-a="sheet:plan">${ic('sports_score')}<span>To go</span>${far(left())}</button>` : '') + (nx ? `<button class="${nx[0]}" data-a="${nx[1]}">${nx[3]}<span>${nx[4]}</span><em>${nx[5]}</em></button>` : '');
  const w = $('.tower'); if (w._h !== t) w.innerHTML = w._h = t;
  MAP.draw(m, l.map((r, i) => ({ id: r.me ? '_me' : r.n, me: r.me, k: r.k, cls: (r.me ? 'you ' : '') + (gone(r) ? 'offm ' : '') + (S.sos === r.n ? 'help' : ''), html: ini(r.me ? me.n : r.n, r.c) + `<span class="ps">${i + 1}</span>` })), S.pos, jump, [...(S.meet ? [{ id: 'meet', spot: 1, k: ahead(S.meet), fit: Math.abs(ahead(S.meet)) < 1.5, act: 'sheet:meet', label: 'Meeting point', cls: 'sp', html: `<span class="sign flag">${ic('flag')}</span>` }] : []), ...spots.map(s => { const k = ahead(s), t = find(s.id); return { id: 'sp' + s.key, spot: 1, k, fit: k > 0 && k <= 1, act: 'spot:' + s.key, label: t[3], cls: 'sp', html: sign(t) } })], S.wide ? S.zoom : 0)
}
const left = () => S.dest ? Math.max(0, DEST[S.dest][1] - (S.pos - S.pos0)) : 0;
const far = k => opt.unit === 'km' ? k.toFixed(1) + ' km' : (k * .621).toFixed(1) + ' mi';
const PLACE = { local_gas_station: 'fuel pump', local_cafe: 'chai stop', restaurant: 'restaurant', wc: 'washroom' };
const chip = () => { const x = nextSpot(); if (x) return ['near', 'spot:' + x[1].key, find(x[1].id)[3] + ' ahead', sign(find(x[1].id)), x[1].id === 'cam' ? 'Camera' : 'Cops', dist(x[0])]; if (S.meet) return ['meet', 'sheet:meet', 'Meeting point', ic('flag_circle'), 'Meet', (ahead(S.meet) < -.03 ? '−' : '') + dist(ahead(S.meet))]; return null };
function trip() { if (S.v !== 'ride') return; const x = chip(), h = x ? `<button class="${x[0]}" data-a="${x[1]}" aria-label="${x[2]}">${x[3]}${x[5]}</button>` : `<button data-a="sheet:plan">${ic('sports_score')}${S.dest ? far(left()) : S.host ? 'Where to?' : 'Ride plan'}</button>`, e = $('#trip'); if (e._h !== h) e.innerHTML = e._h = h }
const toggle = () => $('#vt').innerHTML = [['road', 'two_wheeler', 'Road'], ['map', 'map', 'Map']].map(v => `<button data-a="look:${v[0]}" aria-pressed="${S.view === v[0]}"><span>${ic(v[1])}${v[2]}</span></button>`).join('');
function look(v) { S.view = v; if (v === 'road') S.wide = false; $('#scene').classList.toggle('map', v === 'map'); $('#phone').classList.toggle('wide', !!S.wide && S.v === 'ride'); toggle(); chart(1); if (v === 'road') pace() }

const HUD = {
  home: () => `<div><h1>BRC</h1><p>Bike Radio Channel</p></div><button class="ib" data-a="nav:settings" aria-label="Settings">${ic('settings')}</button>`,
  setup: () => `${store.get('me', 0) ? `<button class="ib" data-a="nav:home" aria-label="Back" style="margin:0 6px 0 -6px">${ic('arrow_back')}</button>` : ''}<div><h2>${store.get('me', 0) ? 'Your bike or car' : 'Set up your bike or car'}</h2></div>`,
  lobby: () => `<button class="ib" data-a="nav:home" aria-label="Leave group" style="margin:0 6px 0 -6px">${ic('close')}</button><div><h2>${esc(S.name)}</h2></div><button class="ib" data-a="sheet:name" aria-label="Rename ride">${ic('edit')}</button>`,
  ride: () => `<button class="ttl" data-a="sheet:riders" aria-label="Riders, volume and invite"><h2>${esc(S.name)}</h2><small class="${S.net ? 'bad' : ''}">${ic(S.net ? 'signal_disconnected' : S.call ? 'call' : S.direct ? 'cell_tower' : 'signal_cellular_alt')}<span id="clk"></span><span class="c">${ic('two_wheeler')}<span id="cnt">${S.crew.length + 1}</span>${ic('expand_more')}</span></small></button><button class="ib" id="demoBtn" data-a="sheet:demo" aria-label="Preview controls">${ic('smart_display')}</button><button class="ib" data-a="pocket" aria-label="Lock and darken the screen">${ic('lock')}</button><button class="ib" data-a="sheet:leave" aria-label="Leave ride">${ic('logout')}</button>`,
  done: () => `<div><h2>${esc(S.name)}</h2><small>Ride finished</small></div>`
};
const PROP = {
  lobby: () => `<div class="stone"><b>Ride code</b><strong>${S.code}</strong></div>`,
  ride: () => S.brk ? `<div class="stone"><b>Break</b><strong id="brk">${clock(S.brk - Date.now())}</strong><button data-a="ridenow">Ride now</button></div>` : '',
  done: () => `<div class="stone"><b>Ride time</b><strong>${clock(S.took)}</strong></div>`
};
const micSeg = () => `<div class="seg">${[['open', 'Hands-free'], ['ptt', 'Hold to talk']].map(m => `<button data-a="micmode:${m[0]}" aria-pressed="${opt.mic === m[0]}">${m[1]}</button>`).join('')}</div><p class="note" id="micNote">${micNote()}</p>`;
const micNote = () => opt.mic === 'open' ? 'Opens by itself when you speak, so the group does not hear your wind and engine all the time. Tap the mic to mute.' : 'Your group hears you only while you hold the mic button.';
const tile = (m, edit) => `<button class="tile" data-a="${edit ? 'fav' : 'send'}:${m[0]}" ${edit ? `aria-pressed="${fav.includes(m[0])}"` : ''}>${edit && fav.includes(m[0]) ? `<span class="i tick" aria-hidden="true">check_circle</span>` : ''}${sign(m)}<span>${esc(m[3])}</span></button>`;
const story = () => S.log.length ? `<div class="story">${S.log.map(e => `<div class="row">${e.may ? `<span class="sign urg">${ic('sos')}</span>` : sign(e.m)}<span class="g"><b>${esc(e.may ? 'Mayday' : e.m[3])}</b><small>${esc(e.who)}${e.to ? ` to ${esc(e.to)} only` : ''}, ${e.t}</small></span></div>`).join('')}</div>` : '<p class="note">No messages yet. Tap a road sign to send one to everyone.</p>';

const V = {
  home: () => { const l = store.get('last', null), on = live(); return `<div class="pad">${on ? `<button class="big yel" data-a="rejoin">${ic('login')}<span class="el">Go back to ${esc(on.name)}</span></button>` : ''}<button class="big ${on ? 'wht' : 'yel'}" data-a="make">${ic('two_wheeler')}Start a ride</button><button class="big ${on ? 'plain' : 'wht'}" data-a="nav:join">${ic('group_add')}Join a ride</button><div class="two"><button class="big plain" data-a="editMe">${ic('palette')}Your bike</button><button class="big plain" data-a="${l ? 'again' : 'demo:talk:Arjun'}">${ic(l ? 'history' : 'smart_display')}${l ? 'Ride again' : 'See a demo'}</button></div></div>` },
  setup: () => `<div class="scroller"><label class="f">Your name<input id="fn" maxlength="12" autocomplete="off" value="${esc(S.form.n)}" placeholder="What your group calls you"></label>
<div class="f"><span>What you ride or drive</span><div class="types">${Object.entries(ART.TYPES).map(([k, t]) => `<button data-a="type:${k}" aria-pressed="${S.form.t === k}">${ART.bike(k, S.form.c)}${t[0]}</button>`).join('')}</div></div>
<div class="f"><span>Your colour</span><div class="cols">${COL.map((c, i) => `<button data-a="col:${i}" style="background:${c}" aria-pressed="${S.form.c === c}" aria-label="${['Red', 'Blue', 'Teal', 'Purple', 'Orange', 'Grey'][i]}"></button>`).join('')}</div></div>
<label class="f">Blood group, optional<select id="fb">${['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'].map(b => `<option value="${b}" ${b === S.form.b ? 'selected' : ''}>${b || 'Not set'}</option>`).join('')}</select><span class="note">Your group sees this only if you send a mayday.</span></label><label class="f">Emergency contact, optional<input id="en" maxlength="20" autocomplete="off" value="${esc(S.form.en || '')}" placeholder="Name"></label><label class="f">Their phone number<input id="ep" type="tel" maxlength="18" autocomplete="off" value="${esc(S.form.ep || '')}" placeholder="Phone number"><span class="note">The app texts them your location if you crash or send a mayday. Saved only on this phone.</span></label></div><div class="pad"><button class="big yel" data-a="saveMe">Save</button></div>`,
  join: () => `<div class="bar"><button class="ib" data-a="nav:home" aria-label="Back">${ic('arrow_back')}</button><h2>Join a ride</h2></div><div class="scroller"><label class="f">Type the ride code<input id="jc" class="plate" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0000"></label><button class="big yel" data-a="joinCode">${ic('two_wheeler')}Join</button>
<div><h3>Rides near you</h3><button class="row" data-a="joinNear"><span style="display:flex">${ini('Arjun', ARJUN.c)}<span style="margin-left:-8px;display:flex">${ini('Priya', PRIYA.c)}</span></span><span class="g"><b>Sunday hill run</b><small>Arjun and Priya are waiting</small></span>${ic('chevron_right')}</button></div><p class="note">Sample ride. Any 4 digits work in this preview.</p></div>`,
  lobby: () => `<div class="pad"><h3 style="text-align:center;padding-top:4px">${S.crew.length ? say2(S.crew.length + 1) + ' here, ready to go' : 'Waiting for your buddies…'}</h3><div class="two"><button class="big plain" data-a="sheet:qr">${ic('qr_code_2')}Invite</button><button class="big plain" data-a="sheet:plan">${ic('sports_score')}Ride plan</button></div><button class="big yel" data-a="ride">${ic('two_wheeler')}Start riding</button></div>`,
  ride: () => `<div class="ride"><section class="quick" aria-label="Quick messages">${fav.map(find).filter(Boolean).slice(0, opt.glove ? 4 : 6).map(m => tile(m)).join('')}</section><section class="spots" aria-label="Save this place and warn others">${['cam', 'cop'].map(k => find(k)).map(m => `<button class="plain" data-a="send:${m[0]}">${sign(m)}${m[3]}</button>`).join('')}</section><section class="dock"><button id="may" class="redb hb" aria-label="Mayday. Press and hold for one second"><span>Mayday</span><em><span>hold 1 sec</span></em></button><button id="mic"></button><button id="allb" class="plain" data-a="sheet:all">${ic('apps')}<span>All signs</span></button></section></div>`,
  done: () => `<div class="scroller"><div class="stats"><div><b>${S.crew.length + 1}</b>riders</div><div><b>${S.log.filter(e => !e.may && e.m[1] === 'stop').length}</b>stops</div><div><b>${S.log.length}</b>messages</div></div><h3>The story of this ride</h3>${story()}</div><div class="pad"><button class="big yel" data-a="nav:home">Done</button></div>`,
  settings: () => `<div class="bar"><button class="ib" data-a="nav:home" aria-label="Back">${ic('arrow_back')}</button><h2>Settings</h2></div><div class="scroller"><div class="f"><span>Microphone</span>${micSeg()}</div>
${[['While riding', [['speak', 'Speak messages aloud', 'Hear them without looking at the phone'], ['voice', 'Voice commands', 'Say “Hey buddy, low on fuel” to send it'], ['duck', 'Lower music while talking', 'Music returns when the group is quiet'], ['calls', 'Pause the group during phone calls', 'Nobody hears your call, and they see you are busy'], ['glove', 'Big buttons for gloves', 'Shows your first 4 signs, much bigger'], ['awake', 'Keep screen on', 'Uses more battery']]], ['Safety', [['crash', 'Crash check', 'Sends mayday if you don’t answer. Stops by itself if you ride on'], ['lag', 'Warn when someone falls behind or stops', 'Everyone hears if a rider stops for 1 minute. Only the captain hears if someone is far behind'], ['check', 'Quick check before each ride', 'Fuel, tyres, lights, helmet and papers']]], ['Speed cameras and cops', [['spots', 'Warn me before saved places', '25 seconds before, and again closer. Earlier when you ride faster'], ['pub', 'Share places I mark with all BRC riders', 'They never see your name']]], ['Privacy', [['home', 'Hide my home area', 'Nobody sees you within 500 m of home']]]].map(g => `<div><h3>${g[0]}</h3>${g[1].map(o => `<button class="row" role="switch" aria-checked="${opt[o[0]]}" data-a="tog:${o[0]}"><span class="g"><b>${o[1]}</b><small>${o[2]}</small></span><span class="sw"></span></button>`).join('')}${g[0].startsWith('Speed') ? `<button class="row" data-a="sheet:spots"><span class="g"><b>Saved places</b><small>See or remove them</small></span>${ic('chevron_right')}</button>` : ''}</div>`).join('')}
${[['btn', 'Headset button', ['Mute my mic', 'Send Wait for me', 'Send Fuel break', 'Do nothing']], ['fuel', 'Remind me to refuel', ['Off', 'Every 100 km', 'Every 150 km', 'Every 200 km']], ['wait', 'Crash check waits', ['15 seconds', '30 seconds', '60 seconds']], ['out', 'Sound comes from', ['Helmet headset', 'Phone speaker', 'Wired earphones']], ['link', 'Connection', ['Automatic', 'Internet only', 'Direct phone link only, up to 200 m']], ['unit', 'Distance in', ['km', 'miles']]].map(o => `<label class="f">${o[1]}<select id="s-${o[0]}" data-opt="${o[0]}">${o[2].map(x => `<option ${opt[o[0]] === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`).join('')}<div><p class="note" style="margin-bottom:10px">BRC knows your location only during a ride. Your rides stay on this phone.</p><button class="big plain" data-a="wipe">Delete all my data</button></div></div>`
};
function qr() { try { const q = qrcode(0, 'M'); q.addData('BRC ride code ' + S.code); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return `<div class="qr"><svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code for this ride"><path d="${d}" fill="#17191b"/></svg></div>` } catch { return '<p>The QR code could not load. Share the ride code instead.</p>' } }

function go(v) { if (S.pk) unlock(); S.v = v; $('#phone').dataset.v = v; $('#phone').classList.toggle('gl', opt.glove); $('#toast').innerHTML = ''; $('#plant').innerHTML = ''; $('#hud').innerHTML = HUD[v]?.() || ''; $('#view').innerHTML = V[v](); $('#prop').innerHTML = PROP[v]?.() || ''; trip(); if (v !== 'ride') { $('.pack').innerHTML = ''; S.wide = false } look(S.view); pack(); if (v !== 'ride') { cq = []; hush(); wipeCard() } flow(); size(); tick() }
const prop = () => $('#prop').innerHTML = PROP[S.v]?.() || '';
const size = () => $('#scene').style.setProperty('--h', $('#scene').clientHeight + 'px');
const sizer = new ResizeObserver(() => { size(); chart(1) }); sizer.observe($('#scene'));
function mic() {
  if (REAL) realMic();
  const mm = $('[data-r="_me"] .mm'); if (mm && S.v === 'ride') mm.innerHTML = opt.mic === 'open' && S.muted ? ic('mic_off') : '';
  const b = $('#mic'); if (!b) return; const p = opt.mic === 'ptt', on = p ? S.ptt : !S.muted;
  if (S.call) { b.className = 'mu'; b.innerHTML = ic('call') + '<span>On a call</span>'; return } b.className = on ? 'on' : p ? 'pt' : 'mu'; b.innerHTML = ic(on || p ? 'mic' : 'mic_off') + `<span>${p ? (on ? 'Talking' : 'Hold to talk') : on ? 'Mic on' : 'Muted'}</span>`; b.setAttribute('aria-pressed', on);
  $('[data-r="_me"]')?.classList.toggle('talk', p && S.ptt)
}
let beat = 0;
function tick() {
  phase(); if (S.v !== 'ride') return;
  if (S.brk && Date.now() > S.brk) { beep(660, 2); say('Break over. Time to ride.'); A.ridenow(); toast('Break over. Time to ride') }
  if (REAL) return realTick();
  const c = $('#clk'); if (c) c.textContent = S.net ? 'Reconnecting ' + clock(Date.now() - S.net) : S.call ? 'On a call' : (S.hear === 'signs' ? 'Voice off ' : S.direct ? `Direct, reaches ${S.crew.filter(r => !gone(r)).length} ` : 'Live ') + (S.direct ? '' : clock(Date.now() - S.start)); if (link()) pack(); if (beat % 5 === 0) saveLive();
  const b = $('#brk'); if (b) b.textContent = clock(S.brk - Date.now());
  S.pos += vel() / 3600;
  if (!(++beat % 3) && !S.brk && !S.hold && !S.net) {
    const was = line().map(r => r.n).join();
    for (const r of S.crew) if (!r.off) { const s = Math.sign(r.k), lim = r.lag ? 9 : 1.2; r.k = s * Math.min(lim, Math.max(.04, Math.abs(r.k) + (Math.random() - .5) * .05)) }
    const l = line(); if (l.map(r => r.n).join() !== was) return pack();
    l.forEach((r, i) => { const e = $(`.pack [data-r="${r.me ? '_me' : r.n}"] .gp`); if (e) e.innerHTML = gaps(l, i) })
  }
  const me1 = $('.ride-on [data-r="_me"] small'); if (me1) me1.textContent = kmh();
  if (!S.brk && !S.hold) { watch(); arrive() } trip(); chart(); if (S.pk) pocket()
}
setInterval(tick, 1000);
const ride = n => $(`[data-r="${n}"]`);
const hears = n => vol(n) > 0 && (S.hear === 'all' || (S.hear === 'cap' && S.cap === n)) && !S.net && !S.call;
function talk(n, ms = 3400) { const e = ride(n); if (!e || e.classList.contains('off') || !hears(n)) return; e.classList.add('talk'); later(() => ride(n)?.classList.remove('talk'), ms) }

// overhead board: what you send, what you receive, and warnings
let ct, cur = 0, card = 0, cq = [], held = 0;
const wipeCard = () => { clearTimeout(ct); cur = 0; card = 0; $('#card').innerHTML = ''; $('#card').dataset.sp = '' };
const closeCard = () => { wipeCard(); setTimeout(rest, 300) };
// a card you have not answered comes back after a more important one. "Ride on" and "End call" always come back
function show(f, p = 1, ms = 14000) { const x = { f, p, ms, at: Date.now() }; if ($('.may') || (card && p <= card.p)) { cq.push(x); if (cq.length > 6) cq.sort((a, b) => b.p - a.p || b.at - a.at).pop(); if (card.ms && card.ms <= 14000) { clearTimeout(ct); ct = setTimeout(closeCard, Math.max(0, 6000 - (Date.now() - card.on))) } return more() } if (card && !card.home) cq.push(card); put(x) }
function put(x) { wipeCard(); x.f(); card = x; x.on = Date.now(); more(); if (x.ms) ct = setTimeout(closeCard, cq.length && x.ms <= 14000 ? 6000 : x.ms) }
function rest() { if (S.v !== 'ride' || $('#card').innerHTML || $('.may')) return; const t = Date.now(); cq = cq.filter(x => t - x.at < (x.p > 1 ? 20000 : 90000)).sort((a, b) => b.p - a.p || a.at - b.at); const x = cq.shift(); if (x) put(x); else if (S.call && !REAL) callCard(); else if (S.hold && held) put({ f: held, p: .5, home: 1 }) }
const more = () => { const e = $('#card .msg'); if (!e) return; $('#cq')?.remove(); if (cq.length) e.insertAdjacentHTML('beforeend', `<p id="cq">${cq.length} more waiting</p>`) };
const callCard = () => put({ f: () => board(['', 'crew', 'call'], 'Group is paused. They see you’re on a call', 'On a call', `<div class="two" style="grid-template-columns:1fr"><button class="big" data-a="hang">End call</button></div>`), p: .5, home: 1 });
const board = (m, over, title, extra, still) => ($('#toast').innerHTML = '', $('#card').dataset.sp = '', $('#card')).innerHTML = `<div class="msg" ${still ? 'style="animation:none"' : ''}><div class="top">${sign(m)}<div>${over ? `<p>${over}</p>` : ''}<strong>${esc(title)}</strong></div></div>${extra}</div>`;
const stamp = () => new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function effect(m) { if (m[0] !== 'five') plant(m); if (m[0] === 'rain') rain(); if (m[0] === 'slow' || m[0] === 'hole' || m[0] === 'cow') { if (goal) speed(.35); later(flow, 5000) } }
function startBreak() { S.brk = Date.now() + 3e5; prop(); flow() }
const NEXT = { fuel: 'local_gas_station', chai: 'local_cafe', food: 'restaurant', wash: 'wc' }, ahd = id => NEXT[id] && MAP.next(S.pos).find(p => p.icon === NEXT[id]);
const para = t => `<p style="margin-top:12px">${t}</p>`;
const sentTo = () => { const n = S.crew.length, k = S.crew.filter(r => !gone(r)).length; return !n ? 'No other riders yet' : k === n ? 'Sent to everyone' : k ? `Sent to ${k} of ${n}. The rest get it later` : 'Nobody in reach. They get it later' };
function send(id) {
  if (id === 'regroup') { closeCard(); return sheet('meet') }
  closeCard(); const m = find(id), e = { who: 'You', m, t: stamp(), id: Math.random() }; S.log.push(e); for (const r of S.crew) if (gone(r)) r.miss = (r.miss || 0) + 1; closeSheet(); beep(); const pl = ahd(id); say(S.net ? 'No signal. It will be sent when you are back.' : m[4] + (pl ? ` Next ${PLACE[pl.icon]} in ${opt.unit === 'km' ? pl.d.toFixed(1) + ' kilometres' : (pl.d * .621).toFixed(1) + ' miles'}.` : '')); effect(m); if (S.net) S.queue++; if (id === 'five') startBreak();
  const mk = m[1] === 'spot' && mark(id, 'You', 0), late = S.crew.filter(r => r.k < 0 && !r.off).map(r => r.n);
  if (mk) { S.seen[mk.s.key] = 3; if (mk.fresh) e.sp = mk.s.key; chart() }
  const info = S.net ? para('No signal right now. It goes out by itself when you are back.') : pl ? para(`Next ${PLACE[pl.icon]} is ${far(pl.d)} ahead.`) : mk ? `<p style="margin-top:12px">${mk.fresh ? 'Place saved on the map.' : 'Already on the map. Time updated.'} ${late.length === 1 ? esc(late[0]) + ' is behind you and will be warned.' : late.length ? late.length + ' riders behind you will be warned.' : 'Whoever rides here next will be warned.'}</p>` : '';
  const got = {}, roll = id === 'roll';
  const draw = still => board(m, S.net ? 'Waiting for signal' : sentTo(), m[3], `${info}<div class="acks">${S.crew.map(r => `<span>${ini(r.n, r.c)}${S.crew.length > 3 ? '' : esc(r.n)}${ic(gone(r) || S.net ? 'wifi_off' : got[r.n] ? (roll ? 'thumb_up' : 'check_circle') : 'more_horiz')}</span>`).join('')}</div><div class="two"><button class="big" data-a="closeCard">Done</button><button class="big o" data-a="undo:${e.id}">Cancel it</button></div>`, still);
  clearTimeout(ct); cur = e.id; draw(); if (!S.net) S.crew.filter(r => !gone(r)).forEach((r, i) => later(() => { got[r.n] = 1; if (roll) { talk(r.n, 900); if (Object.keys(got).length === S.crew.length) say('Everyone is OK.', 0) } if (cur === e.id) draw(1) }, 900 + i * 900));
  ct = setTimeout(() => { if (cur === e.id) closeCard() }, 7000)
}
// one rider only: nobody else hears it or sees it
const only = id => { const m = [...find(id)]; if (id === 'roll') { m[3] = 'You OK?'; m[4] = 'Are you OK?' } if (id === 'regroup') { m[3] = 'Come to me'; m[4] = 'Come to me.' } return m };
function tell(id) {
  const n = S.to, r = S.crew.find(x => x.n === n); if (!r) return; const m = only(id), e = { who: 'You', to: n, m, t: stamp(), id: Math.random() }; S.log.push(e); if (m[1] === 'spot') { const k = mark(id, 'You', 0, n); S.seen[k.s.key] = 3; if (k.fresh) e.sp = k.s.key; chart() } if (gone(r)) r.miss = (r.miss || 0) + 1; closeSheet(); beep(760); say('To ' + n + ' only. ' + m[4]); let got = 0;
  const draw = still => board(m, `${ic('lock')}Only to ${esc(n)}`, m[3], `<div class="acks"><span>${ini(r.n, r.c)}${esc(n)} ${gone(r) || S.net ? (S.net ? 'gets it when you have signal' : r.far ? 'is out of reach. Sending when close' : 'has no signal. Sending when back') : got ? (id === 'roll' ? 'is OK' : 'heard it') : ''}${ic(gone(r) || S.net ? 'wifi_off' : got ? 'check_circle' : 'more_horiz')}</span></div><div class="two"><button class="big" data-a="closeCard">Done</button><button class="big o" data-a="undo:${e.id}">Cancel it</button></div>`, still);
  clearTimeout(ct); cur = e.id; draw(); if (S.net) S.queue++; else if (!gone(r)) later(() => { got = 1; if (cur === e.id) draw(1) }, 1200); ct = setTimeout(() => { if (cur === e.id) closeCard() }, 7000)
}
function whisper(n, id) {
  const r = S.crew.find(x => x.n === n), m = only(id); if (!r) return; S.log.push({ who: n, to: 'you', m, t: stamp() }); beep(760, 2); say(n + ', only to you. ' + m[4]);
  show(() => board(m, `${ic('lock')}Only to you, from ${esc(n)}`, m[3], `<div class="two"><button class="big" data-a="reply:${esc(n)}">${ic('thumb_up')}OK</button><button class="big o" data-a="rider:${esc(n)}">Reply</button></div>`))
}
function incoming(n, id) {
  const m = find(id), r = S.crew.find(x => x.n === n); if (!r || S.v !== 'ride') return; S.log.push({ who: n, m, t: stamp() }); beep(1040, 2); talk(n, 2800); const mk = m[1] === 'spot' && mark(id, n, r.k).s; if (mk) { S.seen[mk.key] = r.k > 0 ? (r.k <= warn1() ? 1 : 0) : 3; chart() } else effect(m); say(n + ' says. ' + (mk ? `${m[3]}, ${spoken(Math.abs(r.k))} ${r.k > 0 ? 'ahead' : 'behind'}.` : m[4]), m[1] === 'haz' || mk ? 2 : 1);
  const ask = m[1] === 'stop' || m[1] === 'urg';
  show(() => { const pl = ahd(id); board(m, `${esc(n)}, ${where(r.k)}`, m[3], `${pl ? para(`Next ${PLACE[pl.icon]} is ${far(pl.d)} ahead.`) : ''}<div class="${ask ? 'two' : 'two one'}" ${ask ? '' : 'style="grid-template-columns:1fr"'}><button class="big" data-a="ack:${id}">${ic('thumb_up')}OK</button>${ask ? '<button class="big o" data-a="nack">Can’t stop</button>' : ''}</div>`); if (mk) $('#card').dataset.sp = mk.key }, m[1] === 'haz' || mk ? 2 : m[1] === 'urg' ? 1.5 : 1)
}
function lagging(n) {
  const r = S.crew.find(x => x.n === n); if (!r) return; r.k = -1.4; r.lag = 1; r.off = false; pack(); if (!opt.lag) return;
  if (S.cap !== 'You') return toast(`${n} is far behind. ${S.cap} has been told`);
  say('Captain, ' + n + ' is far behind.'); alertBoard('social_distance', `${n} is ${where(r.k)}. Only you see this`, 'Ride a little slower?', `<button class="big" data-a="slowall:${n}">Slow down all</button>`, `<button class="big o" data-a="closeCard">Not now</button>`)
}
// saved places: where someone tapped Speed camera or Cops. Cameras stay; cops fade after 2 hours unless someone says they are still there
let spots = store.get('spots', []);
const keepSpots = () => store.set('spots', spots.filter(s => !s.to)), HRS = 72e5;
const ahead = s => { const n = MAP.len(), d = (((s.p - S.pos) % n) + n) % n; return d > n / 2 ? d - n : d };
const by = s => `Marked by ${s.by === 'You' ? 'you' : esc(s.by)}, ${new Date(s.at).toLocaleString([], new Date(s.at).toDateString() === new Date().toDateString() ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`;
const spoken = d => opt.unit === 'km' ? (d > .2 ? Math.round(d * 20) * 50 : Math.round(d * 100) * 10) + ' metres' : (d * .621).toFixed(1) + ' miles';
let nextSpot = () => opt.spots ? spots.map(s => [ahead(s), s]).filter(x => x[0] > 0 && x[0] <= 1).sort((x, y) => x[0] - y[0])[0] : null;
function mark(id, who, k, to) {
  const n = MAP.len(), p = (((S.pos + k) % n) + n) % n, old = spots.find(s => s.id === id && s.to === to && Math.abs(ahead(s) - k) < .15);
  if (old) { old.at = Date.now(); keepSpots(); return { s: old } }
  const s = { key: Date.now().toString(36) + (Math.random() * 1e4 | 0), id, p, by: who, to, at: Date.now() }; spots.push(s); keepSpots(); return { s, fresh: 1 }
}
const unmark = key => { spots = spots.filter(s => s.key !== key); delete S.seen[key]; keepSpots(); trip(); chart() };
function watch() {
  if (spots.some(s => s.id === 'cop' && Date.now() - s.at > HRS)) { spots = spots.filter(s => s.id !== 'cop' || Date.now() - s.at <= HRS); keepSpots() }
  if (!opt.spots) return;
  for (const s of spots) {
    const d = ahead(s), st = S.seen[s.key] || 0, m = find(s.id), busy = $('.may') || $('.sheet') || ($('#card').innerHTML && $('#card').dataset.sp !== s.key);
    if (Math.abs(d) > 1) { delete S.seen[s.key]; continue }
    if (d > 0 && d <= warn2() && st < 2) { S.seen[s.key] = 2; if ($('.may')) continue; beep(980, 2); say(m[3] + '. ' + spoken(d), 2); if (S.view === 'road') plant(m); if (busy || !$('#card').innerHTML) toast(`${m[3]} in ${dist(d)}`) }
    else if (d > 0 && d <= warn1() && st < 1) {
      S.seen[s.key] = 1; if ($('.may')) continue; beep(880, 2); say(`${m[3]} in ${spoken(d)}`, 2); if ($('.sheet')) { toast(`${m[3]} in ${dist(d)}`); continue }
      show(() => { const d = ahead(s); board(m, by(s), d > 0 ? `${m[3]} in ${dist(d).replace(' ', '\u00a0')}` : m[3] + ' here', '<div class="two" style="grid-template-columns:1fr"><button class="big" data-a="closeCard">OK</button></div>'); $('#card').dataset.sp = s.key }, 2, 9000)
    } else if (d <= 0 && st && st < 3) {
      S.seen[s.key] = 3; if (busy) continue; closeCard(); if (s.id !== 'cop') continue;
      say('Are the cops still there?', 0); show(() => { board(m, by(s), 'Cops still there?', `<div class="two"><button class="big" data-a="still:${s.key}">Yes</button><button class="big o" data-a="gone:${s.key}">No, gone</button></div>`); $('#card').dataset.sp = s.key }, 1, 12000)
    }
  }
}
// meeting point: everyone rides to it, then waits until the group is complete
function meetAt(i) {
  const here = i === 'here', p = here ? { p: S.pos, d: 0 } : MAP.next(S.pos)[+i], nm = here ? 'where I am now' : 'the next ' + PLACE[p.icon];
  S.meet = { p: p.p, icon: here ? 'person_pin_circle' : p.icon, nm: here ? 'Where you stopped' : PLACE[p.icon][0].toUpperCase() + PLACE[p.icon].slice(1), here }; closeSheet(); const m = ['', 'crew', 'groups', 'Regroup']; S.log.push({ who: 'You', m, t: stamp() }); beep(); say('Regroup. Meet at ' + nm + '.');
  board(m, S.net ? 'Waiting for signal' : sentTo(), 'Meet at ' + nm, `${here ? '' : para(far(p.d) + ' ahead. Everyone sees it on their map.')}<div class="two"><button class="big" data-a="closeCard">Done</button><button class="big o" data-a="nomeet">Cancel it</button></div>`); clearTimeout(ct); ct = setTimeout(closeCard, 8000); trip(); chart()
}
function arrive() {
  const t = S.meet; if (t && !t.here && !t.past && ahead(t) < -.5) { t.past = 1; say('You passed the meeting point.'); alertBoard('flag_circle', `${t.nm}, ${where(ahead(t))}`, 'You passed the meeting point', `<button class="big" data-a="closeCard">I’ll turn back</button>`, `<button class="big o" data-a="nomeet">Cancel it</button>`) }
  if (!t || t.here || ahead(t) > .02 || ahead(t) < -.5 || $('.may') || $('.sheet')) return;
  S.hold = 1; flow(); beep(740, 2); say('You are at the meeting point.'); const here = {}; S.crew.forEach((r, i) => { if (r.k > 0) { here[r.n] = 1; r.k = .03 * (i + 1) } }); pack();
  const m = ['', 'crew', 'groups'], draw = still => { const all = S.crew.every(r => here[r.n] || r.off); board(m, t.nm, all ? 'Everyone is here' : 'Waiting for the group', `<div class="acks">${S.crew.map(r => `<span>${ini(r.n, r.c)}${S.crew.length > 3 ? '' : esc(r.n)}${ic(r.off ? 'wifi_off' : here[r.n] ? 'check_circle' : 'more_horiz')}</span>`).join('')}</div><div class="two" style="grid-template-columns:1fr"><button class="big" data-a="rideon">Ride on</button></div>`, still) }; held = () => draw(); rest(); S.crew.filter(r => !here[r.n] && !r.off).forEach((r, i, l) => later(() => { if (!S.hold) return; here[r.n] = 1; r.k = -.03 * (i + 1); r.lag = 0; pack(); if (card.f === held) draw(1); if (i === l.length - 1) say('Everyone is here.', 0) }, 2600 + i * 1600))
}
// your own signal: never needs a tap
function dropNet(sec = 14) {
  if (S.net) return; S.net = Date.now(); S.queue = 0; hud(); mic(); const t0 = S.net; later(() => { if (S.net !== t0) return; beep(440); say('Signal lost. Reconnecting by itself.'); toast('Signal lost. Reconnecting by itself') }, 6000);
  later(() => { const s = Math.round((Date.now() - S.net) / 1000), n = S.queue, w = S.crew.find(r => !r.off); S.net = 0; S.queue = 0; if (S.v !== 'ride') return; hud(); mic(); if (S.may && S.may.sent) return S.may.sent(); if (S.may) return; if (s < 6 && !n) return; beep(880, 2);
    const sent = n ? `${n} of your messages ${n > 1 ? 'were' : 'was'} just sent.` : ''; if (s < 6) return toast(sent); if (w) S.log.push({ who: w.n, m: find('slow'), t: stamp() }); say('You are back.' + (w ? ` You missed one message. ${w.n}: slow down.` : ''));
    if ($('.may') || $('.sheet')) return toast('Back with the group'); show(() => board(['', 'crew', 'wifi'], `Reconnected in ${s} seconds`, w ? 'You missed 1 message' : 'You are back', `${para([w ? esc(w.n) + ': Slow down' : '', sent].filter(Boolean).join('<br>'))}<div class="two" style="grid-template-columns:1fr"><button class="big" data-a="closeCard">OK</button></div>`), 1, 9000) }, sec * 1000)
}
const hud = () => { if (S.v === 'ride') { $('#hud').innerHTML = HUD.ride(); tick() } };
// pocket mode: black, locked, still talking
function pocket() {
  if (!S.pk) { S.pk = 1; closeCard(); closeSheet(); $('#phone').classList.add('pk'); say('Screen locked. The group can still hear you.'); $('#pk').innerHTML = `<div class="pkt"><b id="pkc"></b><span id="pks"></span></div><div class="pkg" id="pkg"></div><div class="pkb"><button id="unl" class="hb plain">${ic('lock_open')}<span>Hold to unlock</span></button><button id="may2" class="hb redb" aria-label="Mayday. Press and hold for two seconds"><span>Mayday</span><em>hold 2 sec</em></button></div>` }
  const l = line(), i = l.findIndex(r => r.me), f = l[i + 1], b = l[i - 1], x = chip(), set = (q, h) => { const e = $(q); if (e && e._h !== h) e.innerHTML = e._h = h };
  set('#pkc', new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })); set('#pks', S.net ? 'Reconnecting by itself' : S.call ? 'On a call' : `Connected. ${opt.mic === 'open' ? (S.muted ? 'You are muted' : 'Mic is on') : 'Hold to talk'}`);
  set('#pkg', [[f, 'In front'], [b, 'Behind']].map(p => `<div><small>${p[1]}</small><b>${p[0] ? (gone(p[0]) ? 'No signal' : dist(p[0].k)) : 'Nobody'}</b><span>${p[0] ? esc(p[0].n) : ''}</span></div>`).join('') + (x ? `<div class="w"><small>${x[4] === 'Meet' ? 'Meeting point' : x[2]}</small><b>${x[5]}</b></div>` : ''))
}
const unlock = () => { S.pk = 0; $('#phone').classList.remove('pk'); $('#pk').innerHTML = ''; pack() };
// the ride is saved all the time, so closing the app never loses it
const saveLive = () => store.set('live', { at: Date.now(), ...Object.fromEntries(['name', 'code', 'crew', 'start', 'log', 'host', 'cap', 'sweep', 'dest', 'pos', 'pos0', 'muted', 'hear', 'meet'].map(k => [k, S[k]])) });
const live = () => { const l = store.get('live', null); return l && Date.now() - l.at < 432e5 && l.crew ? l : null };
let cr;
function crash() {
  if (card && !card.home) cq.push(card); if (S.pk) unlock(); closeCard(); closeSheet(); S.down = 1; flow(); let n = parseInt(opt.wait); clearInterval(cr); beep(1000, 3); say('Are you OK? Tap the screen, or say, I am OK.', 3);
  $('#layer').innerHTML = `<div class="may crash" role="alertdialog" aria-label="Crash check" tabindex="-1"><div class="cd"><span id="cn">${n}</span></div><div class="g"><h1>Are you OK?</h1><p class="hd">It looks like you fell. Your group gets a mayday at zero. If you ride on, this stops by itself.</p></div><div class="g"><button class="big" data-a="fine">${ic('thumb_up')}I’m OK</button><button class="big o" data-a="helpnow">Get help now</button></div></div>`; $('.may').focus();
  cr = setInterval(() => { const e = $('#cn'); if (!e) return clearInterval(cr); e.textContent = --n; if (n < 6) beep(1000); if (n < 1) { clearInterval(cr); mayday('You', 1) } }, 1000)
}
const alertBoard = (icon, over, title, yes, no, ms = 14000) => { beep(620, 2); show(() => board(['', 'crew', icon], over, title, `<div class="two">${yes}${no}</div>`), 1, ms) };
function ask(r) { S.ask = r; say(r.n + ' wants to join.'); alertBoard('person_add', 'Wants to join your ride', r.n, `<button class="big" data-a="letin">Let in</button>`, `<button class="big o" data-a="refuse">No</button>`, 25000) }
function join(r) { S.crew.push({ ...r }); pack(); ride(r.n)?.classList.add('in'); beep(740); toast(r.n + ' joined. ' + say2(S.crew.length + 1) + ' now') }
function mayday(who, auto) {
  if (card && !card.home) cq.push(card); if (S.pk) unlock(); clearInterval(cr); closeCard(); closeSheet(); $('#toast').innerHTML = ''; S.log.push({ who, may: 1, t: stamp() }); beep(1200, 5); const mine = who === 'You', r = S.crew.find(x => x.n === who); say(mine ? (S.net ? 'No signal. Mayday will keep trying until it gets through.' : 'Mayday sent to your group.') : 'Mayday. Mayday. ' + who + ' needs help.', 3);
  const off = mine && S.net, others = S.crew.filter(x => x !== r), st = {}, li = (a, b) => `<li><span>${a}</span><span>${b}</span></li>`;
  const list = () => others.map(o => li(esc(o.n), st[o.n] || ((off && S.net) || gone(o) ? 'Waiting for signal' : 'Alerting…'))).join('') + (mine && me.b ? li('Blood group shared', me.b) : '') + (mine && me.ep ? li(esc(me.en || 'Emergency contact'), off && S.net ? 'Waiting for signal' : 'Texted your location') : '') + (mine ? '' : li('You', st.me || 'Not answered'));
  $('#layer').innerHTML = `<div class="may" role="alertdialog" aria-label="Mayday" tabindex="-1"><div class="sos"><b>SOS</b></div><div class="g"><h1>${off ? 'Sending mayday' : mine ? 'Mayday sent' : 'Mayday'}</h1><p class="hd">${off ? (S.crew.some(o => !o.off && Math.abs(o.k) <= LINK) ? 'No signal here. Trying to pass it on through a rider close to you.' : 'No signal here. BRC keeps trying, and any BRC rider who comes close will carry it. If you can, move to open ground.') : mine ? (auto ? 'You didn’t answer, so your group has been alerted. They can see where you are.' : 'Your group has been alerted and can see where you are.') : `${esc(who)} needs help, ${where(r.k)}.`}</p><ul>${list()}</ul></div><div class="g bt">${mine ? '' : `<button class="big wht fw" data-a="coming">${ic('two_wheeler')}I’m coming</button><button class="big o" data-a="seemap:${esc(who)}">${ic('map')}Show map</button>`}<a class="big ${mine ? 'wht fw' : 'o'}" style="${mine ? '' : 'color:#fff'}" href="tel:112">${ic('call')}Call 112</a><button class="big fw ${mine ? 'o' : ''}" style="${mine ? '' : 'box-shadow:none'}" data-a="endMay:${mine ? 1 : ''}">${mine ? 'I’m OK, cancel mayday' : 'Close alert'}</button></div></div>`;
  const by1 = off && S.crew.find(o => !o.off && Math.abs(o.k) <= LINK); if (by1) later(() => { if (S.net && S.may && S.may.sent) S.may.sent(by1.n) }, 4000);
  S.may = { set: (k, v) => { st[k] = v; const u = $('.may ul'); if (u) u.innerHTML = list() } }; $('.may').focus(); const go2 = () => others.filter(o => !gone(o)).forEach((o, i) => later(() => S.may && S.may.set(o.n, 'On the way'), 1500 + i * 1100)); if (!off) go2(); else S.may.sent = via => { S.may.sent = 0; const h = $('.may h1'), p = $('.may .hd'), u = $('.may ul'); if (!h) return; h.textContent = 'Mayday sent'; p.textContent = (via ? `${via}’s phone was close enough to pass it on. ` : 'You have signal again. ') + 'Your group has been alerted and can see where you are.'; if (via) for (const o of S.crew) st[o.n] = o.n === via ? 'On the way' : 'Alerting…'; u.innerHTML = list(); beep(1200, 3); say('Mayday sent to your group.', 3); go2() }
}

// sheets
let back, editing = false; const closeSheet = () => { if ($('.sheet')) { $('#layer').innerHTML = ''; editing = false; back?.isConnected && back.focus() } };
const DEMO = [['Talking', [['talk:Arjun', 'graphic_eq', 'Arjun talks'], ['in:Priya:fuel', 'local_gas_station', 'Priya needs fuel'], ['pm:Priya:wait', 'lock', 'Priya messages only you'], ['voice', 'mic', 'You say “Hey buddy, water break”'], ['unsure', 'hearing', 'Wind makes your command unclear'], ['ring', 'call', 'Someone phones you']]],
['On the road', [['near', 'speed_camera', 'Saved speed camera ahead'], ['in:Arjun:cop', 'local_police', 'Arjun marks cops'], ['meetgo', 'groups', 'Reach a meeting point'], ['pass:Priya', 'swap_horiz', 'Priya overtakes you'], ['in:Arjun:cow', 'pets', 'Arjun warns of an animal'], ['in:Arjun:rain', 'rainy', 'It starts to rain'], ['fuelme', 'local_gas_station', 'Your fuel reminder'], ['more', 'person_add', 'Someone asks to join']]],
['Safety', [['crash', 'personal_injury', 'You fall off your bike'], ['fell', 'phonelink_erase', 'Priya’s phone falls off'], ['halt', 'pan_tool', 'Priya stops alone'], ['lag', 'social_distance', 'Priya falls behind'], ['may:Priya', 'sos', 'Priya sends mayday']]],
['Signal and phone', [['drop:4', 'signal_cellular_connected_no_internet_0_bar', 'A 4 second signal gap'], ['drop:14', 'signal_disconnected', 'You lose signal, then return'], ['signal', 'cell_tower', 'No network, riders close by'], ['lose', 'wifi_off', 'Priya goes out of range'], ['hot', 'device_thermostat', 'Your phone gets hot'], ['low', 'battery_alert', 'Priya’s phone is dying'], ['sky', 'routine', 'Change time of day']]]];
const demoList = () => DEMO.map(g => `<h3>${g[0]}</h3>${g[1].map(d => `<button data-a="demo:${d[0]}">${ic(d[1])}${d[2]}</button>`).join('')}`).join('');
const heard = () => S.crew.find(r => r.n === S.to);
const X = `<button class="ib" data-a="closeSheet" aria-label="Close">${ic('close')}</button>`;
const SH = {
  all: () => `<div class="bar"><h2>${editing ? 'Pick your 6' : 'Send to everyone'}</h2><button class="big ${editing ? 'yel' : 'plain'}" data-a="edit">${editing ? 'Save' : 'Edit'}</button>${X}</div>${opt.voice && !editing ? `<p class="note" >Hands on the bars? Say “Hey buddy” and the name of a sign.</p>` : ''}${Object.keys(GROUPS).map(g => { const l = all().filter(m => m[1] === g && !(editing && g === 'spot')); return l.length ? `<h3>${GROUPS[g]}</h3><div class="quick">${l.map(m => tile(m, editing)).join('')}</div>` : '' }).join('')}<label class="f">Make your own sign<span style="display:flex;gap:8px"><input id="om" maxlength="22" autocomplete="off" placeholder="Stop at the bridge"><button class="big wht" style="width:76px;min-height:48px" data-a="addOwn">Add</button></span></label>`,
  rider: () => {
    const r = heard(), live = S.v === 'ride', rl = S.cap === r.n ? 'Captain. ' : S.sweep === r.n ? 'Sweep. ' : '';
    return `<div class="bar"><div class="priv" style="flex:1">${ini(r.n, r.c)}<div><h2>${esc(r.n)}${live ? ', ' + where(r.k) : ''}</h2><p>${live ? `${ic('lock')}Only ${esc(r.n)} hears this` : 'Ready to ride'}</p></div></div>${X}</div><p class="note" >${rl}${r.off ? `Last seen ${clock(Date.now() - (r.seen || Date.now()))} ago. ` : ''}Phone battery ${r.bat}%</p>${live ? ['crew', 'stop', 'spot', 'haz', 'urg', 'own'].map(k => { const t = all().filter(m => m[1] === k).map(m => only(m[0])); return t.length ? `<h3>${k === 'crew' ? 'Quick words' : GROUPS[k]}</h3><div class="quick">${t.map(m => tile(m).replace('data-a="send:', 'data-a="tell:')).join('')}</div>` : '' }).join('') : ''}${S.host ? `<button class="big plain" data-a="kick:${esc(r.n)}">Remove from ride</button>` : ''}` },
  plan: () => {
    const names = ['You', ...S.crew.map(r => r.n)], d = DEST[S.dest], sel = (k, label, o, note) => `<label class="f">${label}<select id="p-${k}" data-plan="${k}">${o.map(x => `<option value="${esc(x[0])}" ${S[k] === x[0] ? 'selected' : ''}>${esc(x[1])}</option>`).join('')}</select><span class="note">${note}</span></label>`, mins = Math.round(left() / 50 * 60);
    const row = (i, b, t) => `<div class="row">${ic(i)}<span class="g"><b>${esc(b)}</b><small>${t}</small></span></div>`;
    return `<div class="bar"><h2>Ride plan</h2>${X}</div>${d ? `<div class="facts"><div><b>${far(S.v === 'ride' ? left() : d[1])}</b>to go</div><div><b>${mins > 59 ? (mins / 60 | 0) + ' h ' + mins % 60 : mins} min</b>at 50 km/h</div></div>` : ''}${S.host ? sel('dest', 'Where are we going?', [['', 'Just riding'], ...Object.entries(DEST).map(([k, v]) => [k, v[0]])], 'Sample places. The real app will search the map.') + sel('cap', 'Captain', names.map(n => [n, n]), 'Leads the ride and sets the pace.') + sel('sweep', 'Sweep', [['', 'Whoever is last'], ...names.map(n => [n, n])], 'Rides last, so nobody is left behind.') + `<button class="big yel" data-a="closeSheet">Done</button>` : `<div>${row('sports_score', d ? d[0] : 'Just riding', 'Where the group is going')}${row('flag', S.cap, 'Captain, leads the ride')}${row('shield', S.sweep || 'Whoever is last', 'Sweep, rides last')}</div>`}` },
  spot: () => { const s = spots.find(s => s.key === S.spot), m = find(s.id), d = ahead(s); return `<div class="bar"><div class="priv" style="flex:1"><span style="font-size:42px;display:flex" class="bigs">${sign(m)}</span><div><h2>${m[3]}${S.v === 'ride' ? ', ' + (Math.abs(d) < .02 ? 'right here' : where(d)) : ''}</h2></div></div>${X}</div><p class="note">${by(s)}. ${s.to ? `Only you and ${esc(s.to)} see it.` : s.id === 'cam' ? 'Stays on the map until someone removes it.' : 'Disappears 2 hours after someone last saw them.'}</p><button class="big plain" data-a="gone:${s.key}">Not there any more</button>` },
  spots: () => `<div class="bar"><h2>Saved places</h2>${X}</div>${spots.length ? `<div>${spots.map(s => `<div class="row">${sign(find(s.id))}<span class="g"><b>${find(s.id)[3]}</b><small>${by(s)}</small></span><button class="ib" data-a="drop:${s.key}" aria-label="Remove ${find(s.id)[3]}">${ic('delete')}</button></div>`).join('')}</div>` : '<p class="note">Nothing saved yet. Tap Speed camera or Cops while riding to save the place.</p>'}`,
  check: () => `<div class="bar"><h2>Ready to ride?</h2>${X}</div><h3>Your phone</h3><div class="ready">${[['headset_mic', 'Helmet sound', 'Tap test. You should hear it in your helmet', 1], ['battery_full', 'Battery 82%', 'Enough for about 5 hours of riding'], ['task_alt', 'BRC keeps running', 'Battery limits are off, so the phone won’t stop it']].map(x => `<div class="row">${ic(x[0])}<span class="g"><b>${x[1]}</b><small>${x[2]}</small></span>${x[3] ? '<button class="big plain tst" data-a="soundtest">Test</button>' : `<span class="i ok">check_circle</span>`}</div>`).join('')}</div><h3>Your bike</h3><div class="chk">${[['local_gas_station', 'Enough fuel'], ['tire_repair', 'Tyres have air'], ['lightbulb', 'Lights work'], ['sports_motorsports', 'Helmet strapped'], ['badge', 'Licence and papers']].map(x => `<div>${ic(x[0])}${x[1]}</div>`).join('')}</div><button class="big yel" data-a="begin">All good, let’s ride</button><p class="note">Phone results are samples in this preview. Your location is shared with this group only, and only until you leave the ride.${opt.pub ? ' Cameras and cops you mark are shared with all BRC riders, without your name.' : ''}</p>`,
  riders: () => `<div class="bar"><h2>${say2(S.crew.length + 1)}</h2><button class="big yel" data-a="sheet:qr">${ic('person_add')}Invite</button>${X}</div><div class="f"><span>Whose voice do you want to hear?</span><div class="seg">${[['all', 'Everyone'], ['cap', 'Captain'], ['signs', 'Nobody']].map(h => `<button data-a="hear:${h[0]}" aria-pressed="${S.hear === h[0]}">${h[1]}</button>`).join('')}</div><p class="note">Signs, warnings and mayday always come through.</p></div><div>${line().reverse().filter(r => !r.me).map(r => { const v = vol(r.n); return `<div class="row vr"><button class="g who" data-a="rider:${esc(r.n)}" aria-label="Message only ${esc(r.n)}">${ini(r.n, r.c)}<span><b>${esc(r.n)}</b><small>${r.far ? 'Out of reach' : r.off ? 'No signal' : where(r.k)}</small></span></button><button class="ib" data-a="vol:${esc(r.n)}:-1" aria-label="${esc(r.n)} quieter">${ic(v ? 'volume_down' : 'volume_off')}</button><span class="vb" role="img" aria-label="Volume ${v} of 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= v ? 'on' : ''}"></i>`).join('')}</span><button class="ib" data-a="vol:${esc(r.n)}:1" aria-label="${esc(r.n)} louder">${ic('volume_up')}</button></div>` }).join('') || '<p class="note">You are riding alone. Invite someone to talk.</p>'}</div><button class="big plain" data-a="sheet:log">${ic('forum')}Message history</button>${opt.glove ? `<button class="big plain" data-a="sheet:leave">${ic('logout')}Leave ride</button>` : ''}`,
  meet: () => S.meet ? `<div class="bar"><h2>${esc(S.meet.nm)}, ${where(ahead(S.meet))}</h2>${X}</div><p class="note">Your group is meeting here. BRC tells you when everyone has arrived.</p><button class="big plain" data-a="nomeet">Cancel meeting point</button>` : `<div class="bar"><h2>Where should everyone meet?</h2>${X}</div><div>${MAP.next(S.pos).slice(0, 4).map((p, i) => `<button class="row" data-a="meetAt:${i}">${ic(p.icon)}<span class="g"><b>Next ${PLACE[p.icon]}</b><small>${far(p.d)} ahead</small></span>${ic('chevron_right')}</button>`).join('')}<button class="row" data-a="meetAt:here">${ic('person_pin_circle')}<span class="g"><b>Where I am now</b><small>For when you have already stopped</small></span>${ic('chevron_right')}</button></div>`,
  log: () => `<div class="bar"><h2>The ride so far</h2>${X}</div>${story()}`,
  qr: () => `<div class="bar"><h2>Join ${esc(S.name)}</h2>${X}</div>${qr()}<p style="text-align:center;font-weight:700">Or type the code ${S.code}</p><p class="note" style="text-align:center">${S.v === 'ride' && S.host ? 'They can join while you ride. You say yes first. ' : ''}The code stops working when this ride ends.</p><button class="big yel" data-a="copy">${ic('content_copy')}Copy invite</button>`,
  name: () => `<div class="bar"><h2>Name this ride</h2>${X}</div><label class="f">Ride name<input id="rn" maxlength="20" autocomplete="off" value="${esc(S.name)}"></label><button class="big yel" data-a="rename">Save</button>`,
  leave: () => `<div class="bar"><h2>Leave this ride?</h2></div><p>You will stop hearing the group. You can join again with code <b>${S.code}</b>.</p><button class="big redb" data-a="end">Leave ride</button><button class="big plain" data-a="closeSheet">Stay</button>`,
  demo: () => `<div class="bar"><h2>Try what can happen</h2>${X}</div><p class="note">Sample riders. Voice is acted out in this preview, not a real call.</p><div class="list">${demoList()}</div>`
};
function sheet(n, keep) { $('#toast').innerHTML = ''; if (!keep) { back = document.activeElement; editing = false } const y = keep ? $('.sheet')?.scrollTop : 0; $('#layer').innerHTML = `<div class="shade" data-shade><div class="sheet" role="dialog" aria-modal="true" tabindex="-1" ${keep ? 'style="animation:none"' : ''}>${SH[n]()}</div></div>`; $('.sheet').scrollTop = y || 0; if (!keep) $('.sheet').focus({ preventScroll: true }) }

function startRide() { quiet(); S.start = Date.now(); S.log = []; S.brk = 0; S.pos0 = S.pos; S.sos = ''; S.seen = {}; S.meet = null; S.hold = 0; S.net = 0; S.call = ''; S.down = 0; cq = []; S.hear = 'all'; S.zoom = 0; S.view = 'road'; S.wide = false; S.muted = false; S.direct = opt.link.startsWith('Direct'); go('ride'); beep(600, 2); later(() => talk('Arjun'), 2500); later(() => talk('Priya'), 7000) }
function lobby(crew, arrive) { quiet(); S.crew = crew.map(r => ({ ...r })); go('lobby'); arrive.forEach((r, i) => later(() => { if (S.v !== 'lobby' || S.crew.some(c => c.n === r.n)) return; S.crew.push({ ...r, fresh: 1 }); $('#view').innerHTML = V.lobby(); pack(); beep(740); say(r.n + ' joined', 0) }, 1200 + i * 1500)) }
const editMe = () => { S.form = me ? { ...me } : { n: '', c: COL[0], b: '', t: 'classic' }; go('setup') };
const reform = sel => { const s = $('.scroller').scrollTop; $('#view').innerHTML = V.setup(); $('.scroller').scrollTop = s; pack(); $(sel).focus({ preventScroll: true }) };
const A = {
  nav: v => { quiet(); go(v) }, editMe,
  col: i => { S.form.c = COL[i]; reform(`[data-a="col:${i}"]`) }, type: k => { S.form.t = k; reform(`[data-a="type:${k}"]`) },
  saveMe: () => { const n = S.form.n.trim(); if (!n) { toast('Add your name first'); $('#fn').focus(); return } me = { ...S.form, n }; store.set('me', me); go('home') },
  make: () => { S.host = true; S.cap = 'You'; S.sweep = S.dest = ''; S.name = me.n + '’s ride'; S.code = String(1000 + Math.random() * 9000 | 0); lobby([], [ARJUN, PRIYA, KABIR, MORE[1]]) },
  joinCode: () => { const c = $('#jc').value; if (!/^\d{4}$/.test(c)) { toast('Type all 4 digits'); $('#jc').focus(); return } S.code = c; S.name = 'Group ride'; S.host = false; S.cap = 'Arjun'; S.sweep = ''; S.dest = 'lake'; lobby([ARJUN], [PRIYA, KABIR]) },
  joinNear: () => { S.code = '4827'; S.name = 'Sunday hill run'; S.host = false; S.cap = 'Arjun'; S.sweep = 'Priya'; S.dest = 'hill'; lobby([ARJUN, PRIYA], []) },
  again: () => { S.host = true; S.cap = 'You'; S.sweep = S.dest = ''; const l = store.get('last', {}); S.name = l.name; S.code = l.code; lobby([], [ARJUN, PRIYA]) },
  copy: () => { const t = `Join my ride on BRC. Code: ${S.code}`; (navigator.clipboard?.writeText(t) || Promise.reject()).then(() => toast('Invite copied'), () => toast('Tell them the code: ' + S.code)) },
  rename: () => { S.name = $('#rn').value.trim() || S.name; closeSheet(); $('#hud').innerHTML = HUD.lobby() },
  ride: () => opt.check ? sheet('check') : startRide(), begin: () => { closeSheet(); startRide() }, send, tell, closeCard, look, wide: () => { S.wide = !S.wide; S.zoom = 0; look('map') },
  rider: n => { if (!S.crew.some(r => r.n === n)) return; closeCard(); S.to = n; sheet('rider') },
  reply: n => { closeCard(); toast(n + ' knows you said OK') },
  seemap: n => { S.sos = n; A.endMay(); look('map'); toast(n + ' is marked in red') },
  ridenow: () => { S.brk = 0; prop(); flow() },
  undo: id => { const e = S.log.find(e => e.id == id); S.log = S.log.filter(x => x !== e); if (S.net && S.queue) S.queue--; if (e?.m[0] === 'five') A.ridenow(); if (e?.sp) unmark(e.sp); $('#plant').innerHTML = ''; closeCard(); say('Cancelled.', 0); toast(e?.to ? e.to + ' knows it’s cancelled' : 'Your group knows it’s cancelled') },
  ack: id => { closeCard(); if (id === 'five') startBreak(); toast('Group knows you said OK') }, nack: () => { closeCard(); toast('Group knows you can’t stop yet') },
  slowall: n => { send('slow'); const r = S.crew.find(x => x.n === n); later(() => { if (!r) return; r.k = -.4; r.lag = 0; if (S.v === 'ride') { pack(); toast(n + ' has caught up') } }, 7500) },
  coming: () => { S.may.set('me', 'On the way'); $('[data-a=coming]').remove(); $('.may').focus(); say('Your group knows you are coming.') },
  fine: () => { clearInterval(cr); $('#layer').innerHTML = ''; S.down = 0; flow(); setTimeout(rest, 300); say('Good. No alert was sent.'); toast('Good. No alert was sent') }, helpnow: () => { clearInterval(cr); mayday('You') },
  letin: () => { closeCard(); if (S.ask) join(S.ask); S.ask = null }, refuse: () => { closeCard(); toast(S.ask.n + ' was not let in'); S.ask = null },
  kick: n => { const b = $('[data-a^=kick]'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to remove ' + n; b.classList.replace('plain', 'redb'); return } S.crew = S.crew.filter(r => r.n !== n); if (S.cap === n) S.cap = 'You'; if (S.sweep === n) S.sweep = ''; closeSheet(); if (S.v === 'lobby') $('#view').innerHTML = V.lobby(); pack(); toast(n + ' can’t hear or see the group now') },
  endMay: mine => { clearInterval(cr); S.may = null; $('#layer').innerHTML = ''; S.down = 0; flow(); setTimeout(rest, 300); toast(mine ? 'Your group knows you’re OK' : 'Alert closed') },
  pocket, meetAt, rejoin: () => { const l = live(); if (!l) return go('home'); quiet(); for (const r of l.crew) r.c = fixCol(r.c); Object.assign(S, l, { v: 'ride', brk: 0, seen: {}, sos: '', view: 'road', net: 0, call: '', hold: 0, down: 0 }); go('ride'); say('You are back in the ride.'); toast('You are back with the group') },
  nomeet: () => { S.meet = null; S.hold = 0; closeSheet(); closeCard(); flow(); trip(); chart(); toast('Meeting point cancelled for everyone') },
  rideon: () => { S.meet = null; S.hold = 0; closeCard(); flow(); trip(); chart(); say('Everyone, ride on.') },
  hear: h => { S.hear = h; for (const e of $$('.pack .talk')) e.classList.remove('talk'); sheet('riders', 1); tick(); $(`[data-a="hear:${h}"]`).focus({ preventScroll: true }) },
  vol: (n, d) => { vols[n] = Math.max(0, Math.min(5, vol(n) + +d)); store.set('vol', vols); pack(); sheet('riders', 1); $(`[data-a="vol:${n}:${d}"]`).focus({ preventScroll: true }) },
  zoom: f => { S.zoom = +f ? Math.max(.12, Math.min(3, (MAP.draw.z || 1) * f)) : 0; chart() },
  soundtest: () => { const b = $('.tst'); if (b.dataset.ok) { b.outerHTML = '<span class="i ok">check_circle</span>'; return } beep(660, 2); const was = opt.speak; opt.speak = true; say('This is BRC. If you hear this in your helmet, you are ready.'); opt.speak = was; b.dataset.ok = 1; b.textContent = 'Heard it' },
  fellok: () => { S.fell = 0; closeCard(); toast('Good. No mayday was sent') }, askok: n => { S.fell = 0; S.to = n; closeCard(); tell('roll') },
  pick: () => { closeCard(); if (!opt.calls) return toast('The group can hear your call. Change it in Settings'); S.call = 'Home'; hud(); mic(); callCard() },
  hang: () => { S.call = ''; closeCard(); hud(); mic(); say('Back with the group.'); toast(S.muted ? 'Back with the group. You are still muted' : 'Back with the group') },
  wipe: () => { const b = $('[data-a=wipe]'); if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete everything'; b.classList.replace('plain', 'redb'); return } ['me', 'fav', 'own', 'opt', 'last', 'live', 'vol', 'spots'].forEach(store.del); location.reload() },
  spot: k => { if (!spots.some(s => s.key === k)) return; closeCard(); S.spot = k; sheet('spot') },
  still: k => { const s = spots.find(s => s.key === k); if (s) { s.at = Date.now(); keepSpots() } closeCard(); toast('Thanks. Other riders will still be warned') },
  gone: k => { closeSheet(); closeCard(); unmark(k); toast('Removed. Nobody will be warned here now') }, drop: k => { unmark(k); sheet('spots', 1) },
  sheet: n => sheet(n), closeSheet,
  edit: () => { if (editing && fav.length !== 6) { toast(`Pick ${6 - fav.length} more`); return } editing = !editing; if (!editing) { store.set('fav', fav); $('#view').innerHTML = V.ride(); mic() } sheet('all', 1) },
  fav: id => { if (fav.includes(id)) fav = fav.filter(f => f !== id); else if (fav.length < 6) fav.push(id); else { toast('Tap one to remove it first. 6 fit on the ride screen'); return } sheet('all', 1); $(`[data-a="fav:${id}"]`).focus({ preventScroll: true }) },
  addOwn: () => { const t = $('#om').value.trim(); if (!t) { $('#om').focus(); return } own.push({ id: 'o' + Date.now(), t }); store.set('own', own); const e = editing; sheet('all', 1); editing = e; toast('Added. Tap it to send') },
  end: () => { quiet(); closeSheet(); closeCard(); S.brk = 0; S.took = Date.now() - S.start; store.set('last', { name: S.name, code: S.code }); store.del('live'); S.meet = null; S.hold = 0; S.net = 0; S.call = ''; go('done') },
  micmode: m => { opt.mic = m; store.set('opt', opt); $$('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === 'micmode:' + m)); $('#micNote').textContent = micNote() },
  tog: k => { opt[k] = !opt[k]; store.set('opt', opt); $(`[data-a="tog:${k}"]`).setAttribute('aria-checked', opt[k]) },
  demo: (k, a, b) => {
    if (k === 'sky') { S.phase = PHASES[(PHASES.indexOf(document.body.dataset.p) + 1) % 4]; phase(); return }
    if (k === 'more' && S.v === 'lobby') { const r = [ARJUN, PRIYA, ...MORE].find(m => !S.crew.some(c => c.n === m.n)); if (!r) return toast('All 8 sample riders are here'); S.crew.push({ ...r, fresh: 1 }); $('#view').innerHTML = V.lobby(); pack(); beep(740); return }
    closeSheet(); if (S.pk) unlock(); if ($('.may')) A.endMay(); me ??= { n: 'Rider', c: COL[0], b: '', t: 'classic' };
    if (S.v !== 'ride') { S.name = S.name || 'Sunday hill run'; S.crew = [{ ...ARJUN }, { ...PRIYA }]; S.host = true; S.cap = 'You'; S.sweep = 'Priya'; S.dest = 'hill'; startRide(); quiet() }
    for (const r of [ARJUN, PRIYA]) if (!S.crew.some(x => x.n === r.n)) { S.crew.push({ ...r }); pack() }
    if (S.net && /^(talk|in|pm|may|lag|halt|fell|low|more|pass|lose|signal)$/.test(k)) return toast('You have no signal. Wait a few seconds');
    const p = S.crew.find(r => r.n === 'Priya'); if (k !== 'lose' && (a === 'Priya' || k === 'fell' || k === 'halt' || k === 'low' || k === 'lag' || k === 'pass') && p.off) { p.off = false; pack() }
    if (k === 'talk') talk(a); if (k === 'in') incoming(a, b); if (k === 'may') mayday(a); if (k === 'lag') lagging('Priya');
    if (k === 'signal') { S.direct = !S.direct; const ar = S.crew.find(r => r.n === 'Arjun'); if (S.direct && ar) ar.k = .12; hud(); pack(); const far = S.crew.filter(r => r.far).length, t = S.direct ? 'No mobile signal. Phones now reach only riders within 200 metres' + (far ? `. ${far} out of reach` : '') : 'Mobile signal is back'; toast(t); say(t) }
    if (k === 'lose') { p.off = !p.off; p.seen = Date.now(); pack(); const t = p.off ? 'Priya is out of range. Reconnecting' : 'Priya is back' + (p.miss ? ` and got ${p.miss} missed message${p.miss > 1 ? 's' : ''}` : ''); if (!p.off) p.miss = 0; toast(t); say(t); beep(p.off ? 440 : 740) }
    if (k === 'near') { if (!opt.spots) return toast('These warnings are off in Settings'); const s = mark('cam', 'a BRC rider', warn1() + .05).s; delete S.seen[s.key]; trip(); chart(); toast('Keep riding. The warning comes 25 seconds before') }
    if (k === 'pm') whisper(a, b);
    if (k === 'drop') dropNet(+a || 14);
    if (k === 'fell') { S.fell = Date.now(); const f = S.fell; say('Check on Priya. The phone may have fallen off.', 2); show(() => board(['', 'crew', 'phonelink_erase'], 'Hard bump, then it lost the helmet', 'Priya’s phone fell off?', `${para('If nobody confirms, the mayday goes out after 30 seconds.')}<div class="two"><button class="big" data-a="fellok">Priya is OK</button><button class="big o" data-a="askok:Priya">Ask “You OK?”</button></div>`), 2, 29000); later(() => { if (S.fell === f && S.v === 'ride') { S.fell = 0; mayday('Priya') } }, 30000) }
    if (k === 'halt') { p.k = -.6; pack(); if (!opt.lag) return; say('Priya has stopped.'); alertBoard('pan_tool', 'Not moving for 1 minute, ' + where(p.k), 'Priya has stopped', `<button class="big" data-a="askok:Priya">Ask “You OK?”</button>`, `<button class="big o" data-a="slowall:Priya">Slow down all</button>`) }
    if (k === 'hot') { say('Your phone is hot.'); alertBoard('device_thermostat', 'Too much sun or charging', 'Your phone is hot', `<button class="big" data-a="pocket">Darken screen</button>`, `<button class="big o" data-a="closeCard">Not now</button>`) }
    if (k === 'ring') { say('Phone call from home.'); alertBoard('call', 'Phone call', 'Home is calling', `<button class="big" data-a="pick">Answer</button>`, `<button class="big o" data-a="closeCard">Not now</button>`, 20000) }
    if (k === 'meetgo') { const n = MAP.next(S.pos)[0]; S.meet = { p: (S.pos + .12) % MAP.len(), icon: n.icon, nm: PLACE[n.icon][0].toUpperCase() + PLACE[n.icon].slice(1) }; if (S.hold) A.rideon(); trip(); chart(); toast('Meeting point is 120 m ahead') }
    if (k === 'pass') { p.lag = 0; p.k = p.k < 0 ? .1 : -.4; pack(); const t = p.k > 0 ? 'Priya passed you' : 'You passed Priya'; toast(t); say(t) }
    if (k === 'more') { const r = MORE.find(m => !S.crew.some(c => c.n === m.n)); if (!r) return toast('All 8 sample riders are here'); S.host ? ask(r) : join(r) }
    if (k === 'crash') opt.crash ? crash() : toast('Crash check is off in Settings');
    if (k === 'voice' && !opt.voice) toast('Voice commands are off in Settings'); else if (k === 'voice') { toast('Heard “Hey buddy, water break”'); later(() => send('water'), 1100) }
    if (k === 'unsure') { if (!opt.voice) return toast('Voice commands are off in Settings'); say('Did you say turn left, or turn right?', 2); show(() => board(['', 'crew', 'hearing'], 'Not sure what you said. Say it again or tap', 'Left or right?', `<div class="two"><button class="big" data-a="send:left">Turn left</button><button class="big o" data-a="send:right">Turn right</button></div>`), 2, 12000) }
    if (k === 'fuelme') { say('Time to refuel?'); alertBoard('local_gas_station', 'You have ridden 150 km', 'Time to refuel?', `<button class="big" data-a="send:fuel">Tell the group</button>`, `<button class="big o" data-a="closeCard">Later</button>`) }
    if (k === 'low') { p.bat = 9; say('Priya’s phone battery is low.'); alertBoard('battery_alert', 'May drop off the call soon', 'Priya’s phone is at 9%', `<button class="big" data-a="rider:Priya">Message Priya</button>`, `<button class="big o" data-a="closeCard">OK</button>`) }
  }
};
function nearest(x, y) { let best, bd = 30; if ($('.sheet,.may') || S.pk) return; for (const e of $$('#card button')) { const r = e.getBoundingClientRect(), d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom)); if (d < bd) { bd = d; best = e } } return best }
document.addEventListener('click', e => { if (e.target.matches('[data-shade]')) return closeSheet(); const b = e.target.closest('[data-a]') || (S.v === 'ride' && e.detail && !e.target.closest('button,a,input,select,label') ? nearest(e.clientX, e.clientY) : null); if (!b) return; const [f, ...a] = b.dataset.a.split(':'); A[f](...a) });
document.addEventListener('input', e => { const t = e.target; if (t.id === 'fn') S.form.n = t.value; if (t.id === 'fb') S.form.b = t.value; if (t.id === 'en') S.form.en = t.value; if (t.id === 'ep') S.form.ep = t.value; if (t.dataset.plan) { S[t.dataset.plan] = t.value; if (t.dataset.plan === 'dest') S.pos0 = S.pos; if (t.dataset.plan !== 'dest') pack(); trip(); sheet('plan', 1); $('#p-' + t.dataset.plan).focus() } if (t.id === 'jc' && t.inputMode === 'numeric') t.value = t.value.replace(/\D/g, ''); if (t.dataset.opt) { opt[t.dataset.opt] = t.value; store.set('opt', opt) } });

// hold buttons: mayday needs one full second, mic is tap or hold
let ht;
const HOLD = { may: [1000, () => mayday('You'), 'Hold for 1 full second to send mayday'], may2: [2000, () => { unlock(); mayday('You') }, 'Hold for 2 full seconds to send mayday'], unl: [700, () => { unlock(); toast('Unlocked') }, 'Keep holding to unlock'] };
function down(b) { const h = HOLD[b.id]; if (h) { b.style.setProperty('--hd', h[0] + 'ms'); b.classList.add('hold'); clearTimeout(ht); ht = setTimeout(() => { b.classList.remove('hold'); h[1]() }, h[0]) } if (b.id === 'mic' && !S.call) { if (opt.mic === 'ptt') S.ptt = true; else { S.muted = !S.muted; say(S.muted ? 'Muted' : 'Mic on') } beep(S.muted ? 500 : 900); mic() } }
function up() { const b = $('.hb.hold'); if (b) { b.classList.remove('hold'); clearTimeout(ht); toast(HOLD[b.id][2]) } if (S.ptt) { S.ptt = false; mic() } }
document.addEventListener('pointerdown', e => { const b = e.target.closest('.hb,#mic'); if (b) down(b) });
for (const x of ['pointerup', 'pointercancel', 'blur']) addEventListener(x, up);
document.addEventListener('contextmenu', e => { if (e.target.closest('.dock,#pk')) e.preventDefault() });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { const b = e.target.closest?.('.hb,#mic'); if (b) { e.preventDefault(); down(b) } if (e.key === 'Enter') ({ fn: A.saveMe, rn: A.rename, jc: A.joinCode, om: A.addOwn })[e.target.id]?.() } });
document.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') up() });

// your own version: main colour, signs and sky, from my-brc.js or the website's editor. all: also replace what this rider picked
const custom = (d, all) => {
  if (/^#[0-9a-f]{6}$/i.test(d.yel || '')) {
    const n = parseInt(d.yel.slice(1), 16), dark = (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 120, css = $('#mycss') || document.head.appendChild(Object.assign(document.createElement('style'), { id: 'mycss' }));
    css.textContent = `:root{--yel:${d.yel}} .yel{color:${dark ? '#fff' : 'var(--ink)'}}`;
  }
  if (Array.isArray(d.msgs)) MSG.splice(0, MSG.length, ...d.msgs, ...MSG.filter(m => !d.msgs.some(x => x[0] === m[0])));
  if (Array.isArray(d.fav) && (all || !store.get('fav', 0))) fav = d.fav.filter(find);
  if (typeof d.glove === 'boolean' && (all || !store.get('opt', 0))) opt.glove = d.glove;
  if (PHASES.includes(d.sky)) { S.phase = d.sky; phase() }
};

// The real app. This is placed inside app.js when the Android app is built, and takes the place of everything that is acted out in the preview.
if (REAL) {
const N = window.Native, LONG = N.online(), CL = LONG ? 6 : 4;
// Over the internet a code must be impossible to guess: 595 million choices, without look-alikes such as 0 and O or 1, I and L, and without the very wide M and W
document.body.classList.toggle('long', LONG);
const AB = '23456789ABCDEFGHJKNPQRSTUVXYZ', newCode = () => LONG ? [...crypto.getRandomValues(new Uint32Array(CL))].map(x => AB[x % AB.length]).join('') : String(Math.floor(10 ** (CL - 1) + Math.random() * 9 * 10 ** (CL - 1))), tidy = c => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
document.body.classList.add('real');
// Not built yet, so off. Older versions also saved that "off", which left the crash check, voice commands and camera warnings switched off after an update.
// So each is switched on once, and the rider is told. When something new is built: take it out of the list, add it here and count MADE up.
const MADE = 8, late1 = store.get('opt', null), offs = late1 && !(late1.made >= MADE) ? [['crash', 'Crash check'], ['voice', 'Voice commands'], ['spots', 'Camera warnings']].filter(k => late1[k[0]] === false) : [];
if (!(opt.made >= MADE)) { for (const k of ['crash', 'voice', 'spots']) opt[k] = true; opt.made = MADE; if (late1) store.set('opt', opt) }
if (offs.length) setTimeout(() => toast(offs.map((k, i) => i ? k[1].toLowerCase() : k[1]).join(', ').replace(/, ([^,]*)$/, ' and $1') + (offs.length > 1 || offs[0][0] !== 'crash' ? ' are' : ' is') + ' on now. You can change it in Settings'), 1200);
for (const k of ['lag', 'calls', 'pub', 'home']) opt[k] = false;
if (!['Automatic', 'Phone speaker'].includes(opt.out)) opt.out = 'Automatic';
const sound = () => { N.sound(opt.out === 'Phone speaker', !!opt.low); N.musicFirst(opt.mic === 'music') }; // low is new in 0.9.2: before, talking always lowered the music
const okc = c => /^#[0-9a-f]{6}$/i.test(c) ? c : COL[5], byId = i => S.crew.find(r => r.id === i), up = () => S.crew.filter(r => !r.off), rnd = () => Math.random().toString(36).slice(2, 10);
const info = () => JSON.stringify({ n: me.n, c: me.c, y: me.t, v: me.v || '' });
const tell1 = (to, o) => { const i = o.i ||= rnd(); N.say(to || '', JSON.stringify(o)); return i };
// somebody who follows in a car: the ride is a phone call there, so the car's microphone, speakers and buttons work (CarLine.kt)
const inCar = () => me?.t === 'car', CAR = '<span class="i"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" style="display:block"><path d="M18.92 6C18.7 5.4 18.2 5 17.500 5h-11c-.7 0-1.200.4-1.420 1L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8zM6.500 16a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zm11 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM5 11l1.500-4.500h11L19 11z"/></svg></span>';
let near = [], want = null, asks = [], joinT, sent = {}, camSet = () => '', camOn = () => {}, away = () => '', askPlace = f => f(), placeRow = () => ''; // the last five: see place.js

// speech and beeps go through the phone, so they reach the helmet headset during a ride
let ut; window.SpeechSynthesisUtterance = function (t) { this.text = t };
Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => { ut = u; if (!N.speak(u.text, now1.p > 1)) setTimeout(() => u.onend?.(), 400) }, cancel: () => { ut = 0; N.hush() } } });
beep = (f = 880, n = 1) => { N.beep(f, n); try { navigator.vibrate(n > 2 ? [300, 100, 300, 100, 300] : 80) } catch {} };

// riders
const add = p => { let r = byId(p.id); if (!r) { r = { id: p.id, k: -(S.crew.length + 1) * .1, bat: 0, off: true, seen: 0 }; S.crew.push(r); r.fresh = 1 } r.n = p.n; r.c = okc(p.c); r.t = ART.TYPES[p.y] ? p.y : 'classic'; r.v = AVA.read(p.v) ? p.v : ''; if (p.up !== undefined) r.off = !p.up; N.vol(r.id, vol(r.n)); return r };
const redraw = () => { if (S.v === 'lobby') { $('#view').innerHTML = V.lobby(); pack() } else if (S.v === 'ride') { pack(); head() } if ($('.sheet [data-riders]')) sheet('riders', 1) };
const head = () => { const c = $('#clk'); if (c) c.textContent = S.call ? 'On a call' : !S.crew.length ? 'Nobody else here yet' : !up().length ? 'Reconnecting' : (S.hear === 'signs' ? 'Voices off ' : 'Live ') + clock(Date.now() - S.start) };
let ticked = 0; realTick = () => { ticked = Date.now(); head(); if (++beat % 5 === 0) saveLive(); if (beat % 5 === 0) for (const r of S.crew) if (r.off) { const e = $(`.pack [data-r="${CSS.escape(r.n)}"] small`); if (e) e.innerHTML = lost(r) } if (S.pk) pocket() };
const lost = r => r.seen ? 'No signal ' + clock(Date.now() - r.seen) : 'Connecting';
let micWas; realMic = () => { const w = S.v === 'ride' && !S.call && opt.mic !== 'music' && (opt.mic === 'ptt' ? S.ptt : !S.muted); if (w !== micWas) N.mic(micWas = w) };
PACK.home = () => me ? rider({ ...me, me: 1 }, me.n, '') : '';
PACK.lobby = () => line().map(r => rider(r, r.n, r.me ? '' : r.off ? 'Connecting' : 'Ready', 'tap ' + (r.fresh ? 'in' : ''))).join('');
PACK.ride = () => line().map(r => rider(r, r.n, r.me ? '' : r.off ? lost(r) : ic('chat') + esc(away(r).split(',')[0] || 'Message'), 'tap')).join('');
trip = () => {}; const bare = go; go = v => { bare(v); N.look(v === 'join'); N.awake(v === 'ride' && !!opt.awake); realMic() };

// screens
HUD.home = () => `<div><h1>BRC</h1><p>Bike Radio Channel</p></div><button class="ib" data-a="nav:settings" aria-label="Settings">${ic('settings')}</button>`;
const hudRide = HUD.ride; HUD.ride = () => hudRide().replace(/<button class="ib" id="demoBtn".*?<\/button>/, '');
const hudLobby = HUD.lobby; HUD.lobby = () => S.host ? hudLobby() : hudLobby().replace(/<button class="ib" data-a="sheet:name".*?<\/button>/, '');
V.home = () => { const l = store.get('last', null), on = live(); return `<div class="pad">${up8 ? `<button class="big plain" data-a="sheet:update">New version ${esc(up8.name)}</button>` : ''}${on ? `<button class="big yel" data-a="rejoin">${ic('login')}<span class="el">Go back to ${esc(on.name)}</span></button>` : ''}<button class="big ${on ? 'wht' : 'yel'}" data-a="make">${inCar() ? CAR : ic('two_wheeler')}Start a ride</button><button class="big ${on ? 'plain' : 'wht'}" data-a="nav:join">${ic('group_add')}Join a ride</button><button class="big plain" data-a="editMe">${ic('palette')}${inCar() ? 'Your car' : 'Your bike or car'}</button></div>` };
const setup = V.setup; V.setup = () => setup().replace(/<label class="f">Emergency contact[\s\S]*?(?=<\/div><div class="pad">)/, '');
const nearList = () => near.length ? near.map(r => `<button class="row" data-a="joinNear:${r.code}">${ic('two_wheeler')}<span class="g"><b>${esc(r.name)}</b><small>Code ${r.code}</small></span>${ic('chevron_right')}</button>`).join('') : '<p class="note">Looking… Rides on the same Wi-Fi or hotspot show up here.</p>';
V.join = () => want ? `<div class="bar"><h2>Joining ride ${want.code}</h2></div><div class="scroller"><p id="jw">${want.late ? 'Can’t find this ride yet. Still trying.' : want.wait ? 'Found it. Waiting for them to let you in.' : 'Looking for the ride…'}</p>${want.late && !LONG ? '<p class="note">Check the code. Both phones must be on the same Wi-Fi, or one phone must use the other one’s hotspot.</p>' : want.late ? '<p class="note">Check the code and your internet. Everyone needs the same version of BRC.</p>' : ''}<button class="big plain" data-a="stopJoin">Stop</button></div>`
  : `<div class="bar"><button class="ib" data-a="nav:home" aria-label="Back">${ic('arrow_back')}</button><h2>Join a ride</h2></div><div class="scroller"><label class="f">Type the ride code<input id="jc" class="plate" ${LONG ? 'autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="9"' : 'inputmode="numeric" maxlength="4"'} autocomplete="off" placeholder="${LONG ? '••••••' : '0000'}"></label><button class="big yel" data-a="joinCode">${ic('two_wheeler')}Join</button><div><h3>Rides near you</h3><div id="near">${nearList()}</div></div><p class="note">${LONG ? 'With the code you can join from anywhere over mobile internet. Without signal, share one rider’s hotspot.' : 'This version works when phones share the same Wi-Fi or one rider’s hotspot.'}</p></div>`;
V.lobby = () => `<div class="pad"><h3 style="text-align:center;padding-top:4px">${S.crew.length ? say2(S.crew.length + 1) + ' here' : 'Waiting for your buddies…'}</h3><button class="big plain" data-a="sheet:qr">${ic('person_add')}Invite</button>${S.host ? `<button class="big yel" data-a="ride">${ic('two_wheeler')}Start riding</button>` : '<p class="note" style="text-align:center">The ride begins when the rider who made it taps Start.</p>'}</div>`;
V.settings = () => `<div class="bar"><button class="ib" data-a="nav:home" aria-label="Back">${ic('arrow_back')}</button><h2>Settings</h2></div><div class="scroller">${inCar() ? '' : `<div class="f"><span>Microphone</span>${seg3()}</div>`}<div><h3>While riding</h3>${[['speak', 'Speak messages aloud', 'Hear them without looking at the phone'], ['voice', 'Voice commands', 'Say “Hey buddy, low on fuel”'], ['low', 'Lower music when the group talks', 'Off: only alarms and road warnings lower it'], ['glove', 'Big buttons for gloves', 'Shows your first 4 signs, much bigger'], ['awake', 'Keep screen on', 'Uses more battery']].map(o => `<button class="row" role="switch" aria-checked="${!!opt[o[0]]}" data-a="tog:${o[0]}"><span class="g"><b>${o[1]}</b><small>${o[2]}</small></span><span class="sw"></span></button>`).join('')}<button class="big plain" style="margin-top:10px" data-a="sheet:say">${ic('graphic_eq')}What can I say?</button><button class="big plain" style="margin-top:10px" data-a="voices">${ic('volume_up')}BRC’s voice</button></div>
<label class="f">Sound comes from<select data-opt="out">${['Automatic', 'Phone speaker'].map(x => `<option ${opt.out === x ? 'selected' : ''}>${x}</option>`).join('')}</select><span class="note">Automatic uses your headset when one is connected.</span></label><button class="big plain" data-a="sheet:coms" data-coms>${comRow()}</button>${N.helmetRecord() ? `<button class="big plain" data-a="sheet:helmet">${ic('headset_mic')}Helmet record</button>` : ''}
<div><h3>Your location</h3><button class="row" role="switch" aria-checked="${!!opt.loc && JSON.parse(N.where()).allowed}" data-a="placeTog"><span class="g"><b>Show my group where I am</b><small>Only during a ride, and only your group</small></span><span class="sw"></span></button></div><div><h3>Crash check</h3><button class="row" role="switch" aria-checked="${!!opt.crash && canFeel}" data-a="tog:crash" ${canFeel ? '' : 'disabled'}><span class="g"><b>Ask if I’m OK after a fall</b><small>No answer for 30 seconds sends a mayday to your group</small></span><span class="sw"></span></button><p class="note" style="margin:4px 0 12px">${canFeel ? 'It works during a ride, with your location on. It can miss a crash, and it can ask when nothing happened.' : 'This phone has no movement sensor.'}</p><button class="big plain" data-a="tryCrash">${ic('volume_up')}Try the alarm</button></div>${farSet()}${wayRow()}${camSet()}<button class="big plain" data-a="upLook">Check for a new version</button><button class="big plain" data-a="sheet:never">What BRC never does</button><button class="big plain" data-a="wipe">Delete all my data</button><p class="note">BRC version ${N.version()}, test version. Map data © OpenStreetMap contributors, served by OpenFreeMap</p></div>`;
const seg3 = () => `<div class="seg">${[['open', 'Hands-free'], ['ptt', 'Hold to talk'], ['music', 'Music first']].map(m => `<button data-a="micmode:${m[0]}" aria-pressed="${opt.mic === m[0]}">${m[1]}</button>`).join('')}</div><p class="note" id="micNote">${rNote()}</p>`;
const rNote = () => opt.mic === 'music' ? 'For Bluetooth helmets. Music stays in full quality and you hear your group over it. Tap the mic to talk and wait for the beep. Music drops to phone quality only until you stop. “Hey buddy” works only while your mic is open. See Your intercom below for its talk button.' : opt.mic === 'open' ? 'Your mic stays on while riding, with noise reduction. Tap the mic to mute.' : 'Your group hears you only while you hold the mic button.';
const X2 = X, where1 = r => (r.off ? lost(r) : 'Connected') + (away(r) ? ', ' + esc(away(r)) : '');
SH.qr = () => `<div class="bar"><h2>Join ${esc(S.name)}</h2>${X2}</div><div class="stone" style="margin:6px auto 0"><b>Ride code</b><strong>${S.code}</strong></div><p class="note" style="text-align:center">${LONG ? 'They open BRC, tap Join a ride, and type this code.' : 'They connect to the same Wi-Fi or your hotspot, open BRC, tap Join a ride, and type this code.'}${S.v === 'ride' && S.host ? ' You say yes first.' : ''}</p><button class="big yel" data-a="copy">${ic('share')}Share invite</button>`;
const ph = () => JSON.parse(N.phone());
SH.check = () => { const p = ph(); return `<div class="bar"><h2>${inCar() ? 'Ready to drive?' : 'Ready to ride?'}</h2>${X2}</div><h3>Your phone</h3><div class="ready">${[[inCar() ? 'car' : 'headset_mic', inCar() ? p.headset ? 'Sound goes through your car' : 'Not connected to a car' : p.headset ? 'Headset connected' : 'No headset connected', p.headset ? inCar() ? 'Connected to ' + esc(p.headset) : esc(p.headset) : inCar() ? 'Connect by Bluetooth or Android Auto first' : 'Sound comes from the phone speaker', '<button class="big plain tst" data-a="soundtest">Test</button>'], ['battery_full', `Battery ${p.bat}%`, p.bat < 30 ? 'Low. Charge it or take a power bank' : 'Voice uses more battery than normal', p.bat < 30 ? '' : '<span class="i ok">check_circle</span>'], ['graphic_eq', 'Voice commands', opt.voice ? 'Say “Hey buddy, low on fuel”' : 'Off. You can switch them on in Settings', opt.voice ? '<button class="big plain tst2" data-a="sheet:say">List</button>' : ''], ...(inCar() ? [['mic', 'Everyone in the car is heard', 'Use the car’s mute button when you want to talk among yourselves', '']] : [['personal_injury', 'Crash check', feelRow(), feelRow().startsWith('If') ? '<span class="i ok">check_circle</span>' : '']]), ['task_alt', p.free ? 'BRC keeps running' : 'Your phone may stop BRC', p.free ? 'Battery limits are off' : 'Allow it to run with the screen off', p.free ? '<span class="i ok">check_circle</span>' : '<button class="big plain tst2" data-a="keep">Allow</button>']].map(x => `<div class="row">${x[0] === 'car' ? CAR : ic(x[0])}<span class="g"><b>${x[1]}</b><small>${x[2]}</small></span>${x[3]}</div>`).join('')}</div><h3>${inCar() ? 'Your car' : 'Your bike'}</h3><div class="chk">${[['local_gas_station', 'Enough fuel'], ['tire_repair', 'Tyres have air'], ['lightbulb', 'Lights work'], inCar() ? ['task_alt', 'Seat belts on'] : ['sports_motorsports', 'Helmet strapped'], ['badge', 'Licence and papers']].map(x => `<div>${ic(x[0])}${x[1]}</div>`).join('')}</div><button class="big yel" data-a="begin">All good, let’s ${inCar() ? 'go' : 'ride'}</button><p class="note">Test version. Do not depend on it in an emergency. Always call 112.</p>` };
SH.riders = () => `<div class="bar" data-riders><h2>${say2(S.crew.length + 1)}</h2><button class="big yel" data-a="sheet:qr">${ic('person_add')}Invite</button>${X2}</div><div class="f"><span>Whose voice do you want to hear?</span><div class="seg">${[['all', 'Everyone'], ['signs', 'Nobody']].map(h => `<button data-a="hear:${h[0]}" aria-pressed="${S.hear === h[0]}">${h[1]}</button>`).join('')}</div><p class="note">Signs and mayday always come through.</p></div><div>${S.crew.map(r => { const v = vol(r.n); return `<div class="row vr"><button class="g who" data-a="rider:${esc(r.n)}" aria-label="Message only ${esc(r.n)}">${ini(r.n, r.c)}<span><b>${esc(r.n)}</b><small>${where1(r)}</small></span></button><button class="ib" data-a="vol:${esc(r.n)}:-1" aria-label="${esc(r.n)} quieter">${ic(v ? 'volume_down' : 'volume_off')}</button><span class="vb" role="img" aria-label="Volume ${v} of 5">${[1, 2, 3, 4, 5].map(n => `<i class="${n <= v ? 'on' : ''}"></i>`).join('')}</span><button class="ib" data-a="vol:${esc(r.n)}:1" aria-label="${esc(r.n)} louder">${ic('volume_up')}</button></div>` }).join('') || '<p class="note">Nobody else is here yet. Invite someone to talk.</p>'}</div><button class="big plain" data-a="sheet:log">${ic('forum')}Message history</button>${opt.glove ? `<button class="big plain" data-a="sheet:leave">${ic('logout')}Leave ride</button>` : ''}`;
SH.rider = () => { const r = heard(), live = S.v === 'ride'; return `<div class="bar"><div class="priv" style="flex:1">${ini(r.n, r.c)}<div><h2>${esc(r.n)}</h2><p>${live ? `${ic('lock')}Only ${esc(r.n)} hears this` : where1(r)}</p></div></div>${X2}</div><p class="note">${r.off ? 'No signal. Messages are sent when the phone is back. ' : ''}${r.bat ? `Phone battery ${r.bat}%` : ''}</p>${live && !r.off || r.p ? placeRow(r) : ''}${live ? `<button class="big plain" data-a="once:${esc(r.id)}"><span class="i flip" aria-hidden="true">refresh</span>Hear ${esc(r.n)} again</button>` : ''}${live ? ['crew', 'stop', 'spot', 'haz', 'urg', 'own'].map(k => { const t = all().filter(m => m[1] === k).map(m => only(m[0])); return t.length ? `<h3>${k === 'crew' ? 'Quick words' : GROUPS[k]}</h3><div class="quick">${t.map(m => tile(m).replace('data-a="send:', 'data-a="tell:')).join('')}</div>` : '' }).join('') : ''}${S.host ? `<button class="big plain" data-a="kick:${esc(r.n)}">Remove from ride</button>` : ''}` };

// messages: every tick mark below means that rider's phone answered
const st = (e, r) => e.got[r.id] === 'ok' ? 'thumb_up' : e.got[r.id] === 'no' ? 'do_not_disturb_on' : e.got[r.id] ? 'check_circle' : r.off ? 'wifi_off' : 'more_horiz';
const drawSent = (e, still) => { if (e.m[0] === 'ready' && !e.to) return rdDraw(e, still); const l = e.to ? S.crew.filter(r => r.n === e.to) : S.crew, k = l.filter(r => e.got[r.id]).length; board(e.m, e.to ? `${ic('lock')}Only to ${esc(e.to)}` : !l.length ? 'No other riders yet' + (e.note || '') : k === l.length ? 'Everyone got it' + (e.note || '') : up().length ? `Sent. ${k} of ${l.length} got it` + (e.note || '') : 'Nobody connected. They get it later' + (e.note || ''), e.m[3], `<div class="acks">${l.map(r => `<span>${ini(r.n, r.c)}${l.length > 3 ? '' : esc(r.n)}${ic(st(e, r))}</span>`).join('')}</div><div class="two"><button class="big" data-a="closeCard">Done</button><button class="big o" data-a="undo:${e.id}">Cancel it</button></div>`, still) };
const out1 = (id, m, r) => { const e = { who: 'You', m, t: stamp(), at: Date.now(), id: rnd(), got: {}, ...(r ? { to: r.n } : {}) }; S.log.push(e); sent[e.id] = e; tell1(r?.id, { k: 'msg', i: e.id, m: id, ...(m[1] === 'own' || id === 'ready' ? { own: m[3] } : {}), ...(r ? { only: 1 } : {}), say: m[4] }); closeSheet(); closeCard(); beep(r ? 760 : 880); cur = e.id; drawSent(e); saveLive(); ct = setTimeout(() => { if (cur === e.id) closeCard() }, 8000); return e };
send = A.send = id => { const m = find(id); if (!m) return; out1(id, m); say(up().length || !S.crew.length ? m[4] : 'No signal. It will be sent when you are back.'); effect(m); if (id === 'five') startBreak() };
tell = A.tell = id => { const r = heard(); if (!r) return; const m = only(id); out1(id, m, r); say('To ' + r.n + ' only. ' + m[4]) };
const recv = (r, o) => {
  if (o.own !== undefined) o.own = String(o.own).slice(0, 22); const m = o.m === 'ready' ? find('ready') : o.own ? ['own', 'own', 'chat', o.own, o.own] : o.only ? find(o.m) && only(o.m) : find(o.m); if (!m || S.v !== 'ride') return;
  const old = Date.now() - o.at > 60000, id = String(o.i).replace(/\W/g, ''); S.log.push({ who: r.n, m, t: stamp(), id: r.id + id, ...(o.only ? { to: 'you' } : {}) }); beep(o.only ? 760 : 1040, 2); if (!old) effect(m); saveLive();
  say(r.n + (o.only ? ', only to you. ' : ' says. ') + m[4], m[1] === 'haz' || m[1] === 'spot' || m[1] === 'urg' ? 2 : 1); const go1 = o.m === 'ready', ask = m[1] === 'stop' || m[1] === 'urg' || o.m === 'roll' || go1, re = v => `data-a="re:${v}:${r.id}:${id}:${esc(o.own && !go1 ? '' : o.m)}"`; if (go1 && old) return; if (go1) rdAsk(r, id);
  show(() => { board(m, o.only ? `${ic('lock')}Only to you, from ${esc(r.n)}` : esc(r.n) + (old ? ', sent a while ago' : ''), m[3], `<div class="two" ${ask ? '' : 'style="grid-template-columns:1fr"'}><button class="big" ${re('ok')}>${ic('thumb_up')}${o.m === 'roll' ? 'I’m OK' : go1 ? 'I’m ready' : 'OK'}</button>${ask ? `<button class="big o" ${re('no')}>${o.m === 'roll' ? 'Not OK' : go1 ? 'Not yet' : 'Can’t stop'}</button>` : ''}</div>`); $('#card').dataset.sp = r.id + id }, m[1] === 'haz' || m[1] === 'spot' ? 2 : m[1] === 'urg' ? 1.5 : 1, go1 ? 90000 : 14000)
};
A.re = (v, id, i, m) => { closeCard(); const r = byId(id); if (!r) return; tell1(id, { k: 're', to: i, v }); if (v === 'ok' && m === 'five') startBreak(); toast(v === 'ok' ? r.n + ' knows you said OK' : r.n + ' has been told') };
A.undo = id => { const e = sent[id]; if (!e) return closeCard(); delete sent[id]; S.log = S.log.filter(x => x !== e); if (e.m[0] === 'five') A.ridenow(); $('#plant').innerHTML = ''; const to = e.to && S.crew.find(r => r.n === e.to); if (!e.to || to) tell1(to?.id, { k: 'undo', to: id }); closeCard(); say('Cancelled.', 0); toast('Cancelled') };

// mayday: says only what really happened
mayday = who => { if (who === 'You') sos({ mine: 1, id: rnd() }) };
const sos = m => {
  if (card && !card.home) cq.push(card); if (S.pk) unlock(); closeCard(); closeSheet(); $('#toast').innerHTML = ''; const mine = m.mine, r = m.r; m.st = {}; if (S.may?.mine && !mine) { toast(r.n + ' also needs help'); return say('Mayday. ' + r.n + ' also needs help.', 3) }
  S.log.push({ who: mine ? 'You' : r.n, may: 1, t: stamp() }); S.may = m; if (mine && !m.sent) { tell1('', { k: 'may', i: m.id, b: me.b || '', ...(here ? { la: here.la, lo: here.lo, at0: here.t } : {}), say: 'Mayday. I need help.' }); beep(1200, 5) }
  const li = (a, b) => `<li><span>${a}</span><span>${b}</span></li>`, any = () => S.crew.some(o => m.st[o.id]);
  m.draw = () => { const h = $('.may h1'), p = $('.may .hd'), u = $('.may ul'); if (!h) return; h.textContent = mine ? (any() ? 'Mayday sent' : 'Sending mayday') : 'Mayday'; p.textContent = !mine ? `${r.n} ${m.auto ? 'may have crashed and does not answer' : 'needs help'}${away(r) ? '. ' + away(r) : ''}. ` + (r.p ? 'Talk to them, and tap Go there for the way.' : 'Their location is off, so talk to them and go back along the road.') : any() ? (here ? 'Your group can see where you are.' : 'Tell your group where you are. Your location is off.') : up().length ? 'Reaching your group…' : 'No rider is connected right now. BRC keeps trying by itself. Call 112 if you can.'; u.innerHTML = mine ? S.crew.map(o => li(esc(o.n), m.st[o.id] || (o.off ? 'No signal, still trying' : 'Alerting…'))).join('') : (m.b ? li('Blood group', esc(m.b)) : '') + li('You', m.me || 'Not answered'); const w = $('.may .way'); if (w) w.hidden = !r.p };
  $('#layer').innerHTML = `<div class="may" role="alertdialog" aria-label="Mayday" tabindex="-1"><div class="sos"><b>SOS</b></div><div class="g"><h1></h1><p class="hd"></p><ul></ul></div><div class="g bt">${mine ? '' : `<button class="big wht fw" data-a="coming">${ic('two_wheeler')}I’m coming</button><button class="big o fw way" style="color:#fff" data-a="goto:${r.id}" hidden>${ic('near_me')}Go there</button>`}<a class="big ${mine ? 'wht fw' : 'o'}" style="${mine ? '' : 'color:#fff'}" href="tel:112">${ic('call')}Call 112</a><button class="big ${mine ? 'fw o' : ''}" style="${mine ? '' : 'box-shadow:none'}" data-a="endMay:${mine ? 1 : ''}">${mine ? 'I’m OK, cancel mayday' : 'Close alert'}</button></div></div>`; m.draw(); $('.may').focus();
  if (mine) return say(up().length ? 'Sending mayday to your group.' : 'No rider is connected. Mayday keeps trying.', 3); let n = 5, at = 0; m.ring = t => { if (m.me || !n || t < at) return; n--; at = t + 9000; beep(1200, 5); say('Mayday. Mayday. ' + r.n + (m.auto ? ' may have crashed.' : ' needs help.'), 3) }; m.ring(Date.now())
};
A.coming = () => { const m = S.may; if (!m?.r) return; m.me = 'On the way'; tell1(m.r.id, { k: 'mre', to: m.id }); m.draw(); $('[data-a=coming]')?.remove(); say(m.r.n + ' knows you are coming.') };
A.endMay = mine => { const m = S.may; S.may = null; $('#layer').innerHTML = ''; hush(); setTimeout(rest, 300); if (m && mine) { tell1('', { k: 'mayend', to: m.id, say: 'I am OK. Mayday cancelled.' }); toast('Your group is told you’re OK') } };

// starting, joining and leaving
const begin = (host, code, name, crew = [], start = 0) => { sound(); S.host = host; S.code = code; S.name = name; S.cap = S.sweep = S.dest = ''; micWas = undefined; N.begin(host, code, name, info(), JSON.stringify(crew), String(start)); feel(); ears(); camOn() };
// voice commands: the phone listens, this carries them out. Words after the sign's name are what you say; the first is the one BRC shows
const SAID = { fuel: 'low on fuel', five: 'five minute break', wash: 'toilet break', food: 'food break', chai: 'tea break', water: 'water break', photo: 'take a photo', tyre: 'check the tyres', slow: 'go slow', hole: 'bad road', cow: 'animal on the road', jam: 'traffic ahead', rain: 'rain ahead', slip: 'slippery road', cam: 'speed camera', cop: 'police ahead', ready: 'ready to go', roll: 'roll call', wait: 'wait for me', regroup: 'come together', left: 'turn left', right: 'turn right', uturn: 'turn back', flat: 'flat tyre', bike: 'breakdown', ill: 'feeling sick' };
const MORE1 = [['mute', 'mic_off', 'mute me', 'Your mic goes off'], ['unmute', 'mic', 'unmute me', 'Your mic goes on'], ['cancel', 'undo', 'cancel message', 'Takes back your last sign'], ['again', 'hearing', 'say again', 'Plays the last words of your group once more'], ['help', 'sos', 'I need help', 'Asks if you’re OK, then calls your group'], ['fine', 'thumb_up', 'I am fine', 'Only when BRC asks if you’re OK']];
// "Hear again": the last words of the others, or of one rider. The phone keeps them for two minutes, only in its memory
const agBtn = () => S.ag ? ic('stop') + 'Stop' : `<span class="i flip" aria-hidden="true">refresh</span>Hear again`, agDraw = () => { const b = $('#ag'); if (b) { b.innerHTML = agBtn(); b.setAttribute('aria-pressed', !!S.ag) } };
const ride2 = V.ride; V.ride = () => ride2().replace('</section><section class="dock">', `<button class="plain" id="ag" data-a="once" aria-pressed="${!!S.ag}">${agBtn()}</button></section><section class="dock">`).replace('aria-label="Save this place and warn others"', 'aria-label="Warn others, or hear again what they said"');
A.once = id => { if (S.ag) return N.againStop(); if (id) closeSheet(); N.again(id || '') };
const ears = () => N.ears(!!opt.voice, JSON.stringify(Object.fromEntries(Object.keys(SAID).map(k => [k, find(k)[4]]))));
let up8 = null, st8 = '', p8 = 0, looked8 = 0; // the new version, how far it is, and when BRC last looked
const look8 = () => { if (S.v !== 'home' || Date.now() - looked8 < 3 * 36e5) return; looked8 = Date.now(); N.updateLook(false) };
SH.update = () => { const u = up8 || { name: '', news: [] }, bar = `<div class="bar" data-up8><h2>${{ none: 'You have the newest version', look: 'Looking…', offline: up8 ? 'The download stopped' : 'No internet right now', load: `Downloading ${u.name}`, install: 'Almost there', allow: 'One time only', ride: 'Update after your ride', blocked: 'Your phone blocked it', full: 'Not enough space', fail: 'That did not work' }[st8] || `New version ${u.name}`}</h2>${X2}</div>`, get = t => `<button class="big yel" data-a="upGet">${t}</button>`, page = '<button class="big plain" data-a="upPage">Open the download page</button>';
  if (st8 === 'none') return bar + `<p>This is BRC version ${N.version()}.</p>`;
  if (st8 === 'look') return bar;
  if (st8 === 'offline') return bar + '<p>Check your internet and try again.</p>' + (up8 ? get('Try again') : '<button class="big yel" data-a="upLook">Try again</button>');
  if (st8 === 'load') return bar + `<div role="progressbar" aria-valuenow="${p8}" style="height:12px;background:var(--p2);margin:10px 0"><div style="height:100%;width:${p8}%;background:var(--ice)"></div></div><p class="note">${p8}% of ${u.mb} MB. Keep BRC open.</p>`;
  if (st8 === 'install') return bar + '<p>If Android asks, tap <b>Update</b> or <b>Install</b>.</p><p class="note">BRC closes while it is being updated. Tap the notification to open it again.</p>';
  if (st8 === 'allow') return bar + '<p>Your phone needs to know that BRC may install its own updates. Switch on <b>Allow from this source</b>, then come back. The update goes on by itself.</p><button class="big yel" data-a="upAllow">Open the setting</button><p class="note">BRC uses this only for its own updates, and only when you tap Update.</p>';
  if (st8 === 'ride') return bar + '<p>The new version is downloaded. Install it when your ride is over.</p>';
  if (st8 === 'blocked') return bar + '<p>On a Samsung phone, switch off Auto Blocker in the phone’s settings, update BRC, then switch it on again.</p>' + get('Try again') + page;
  if (st8 === 'full') return bar + '<p>Free some space on your phone, then try again.</p>' + get('Try again');
  if (st8 === 'fail') return bar + '<p>Try again, or download the new version from the website and install it over this one.</p>' + get('Try again') + page;
  return bar + `${u.news.length ? `<ul style="margin:0 0 14px;padding-left:20px;line-height:1.5">${u.news.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}${get(`Update now, ${u.mb} MB`)}<button class="big plain" data-a="upLater">Later</button><p class="note">Your name, settings and saved places stay.</p>` };
A.upGet = () => { if (S.v === 'ride' || S.v === 'lobby') { st8 = 'ride'; return sheet('update', 1) } st8 = 'load'; p8 = 0; sheet('update', 1); N.updateGet() };
A.upLater = () => { store.set('later', { code: up8?.code, at: Date.now() }); closeSheet() };
A.upLook = () => { st8 = 'look'; sheet('update', !!$('.sheet')); N.updateLook(true) }; A.upPage = () => N.updatePage(); A.upAllow = () => N.updateAllow();
document.addEventListener('visibilitychange', () => { if (!document.hidden) look8() });
// the voice BRC speaks with: the five best on this phone, and a tap plays each one
let vo8 = null;
A.voices = () => { vo8 = null; sheet('voices'); N.voices() };
SH.voices = () => { const row = (id, t, d) => `<button class="row" role="radio" aria-checked="${vo8.now === id}" data-a="voice:${esc(id)}"><span class="g"><b>${esc(t)}</b><small>${d}</small></span>${vo8.now === id ? ic('check_circle') : ic('volume_up')}</button>`, n = {};
  return `<div class="bar" data-vo8><h2>BRC’s voice</h2>${X2}</div>${!vo8 ? '<p>Looking for the voices on your phone…</p>' : `<p>Tap one to hear it. BRC keeps the one you tapped last.</p><div role="radiogroup" aria-label="BRC’s voice">${vo8.list.map(v => { const k = n[v.label] = (n[v.label] || 0) + 1, more = vo8.list.filter(x => x.label === v.label).length > 1; return row(v.id, v.label + (more ? ' ' + k : ''), 'Works without internet') }).join('')}${row('', 'Your phone’s own voice', 'The one set in your phone')}</div>${vo8.list.length < 5 ? `<p class="note">${vo8.list.length ? 'These are all the good English voices on your phone.' : 'Your phone has no extra English voices yet.'} You can add more, for example Indian or British English.</p>` : ''}<button class="big plain" data-a="moreVoices">Get more voices</button>`}` };
A.voice = (...a) => { const id = a.join(':'); vo8.now = id; sheet('voices', 1); N.voice(id, `Hi ${me?.n || 'rider'}. Arjun says, slow down. Speed camera in 300 metres.`) }; A.moreVoices = () => N.moreVoices();
SH.helmet = () => `<div class="bar"><h2>Helmet record</h2>${X2}</div><p class="note">What your headset did in the last ride. If its buttons do something odd, press each one once in a ride, then share this list.</p><div class="saylist">${N.helmetRecord().split('\n').map(l => `<div class="row"><small style="min-width:64px">${esc(l.slice(0, 8))}</small><span class="g"><b>${esc(l.slice(10))}</b></span></div>`).join('')}</div><button class="big yel" data-a="shareHelmet">${ic('share')}Share this list</button>`;
A.shareHelmet = () => N.share('BRC ' + N.version() + ' helmet record\n' + N.helmetRecord());
SH.say = () => `<div class="bar"><h2>What you can say</h2>${X2}</div><p class="note">Say <b>“Hey buddy”</b> and wait for the beep, or go straight on. For example: “Hey buddy, low on fuel”.</p><div class="saylist">${Object.entries(SAID).map(([k, t]) => `<div class="row">${sign(find(k))}<span class="g"><b>${esc(t)}</b></span></div>`).join('')}${MORE1.map(m => `<div class="row">${ic(m[1])}<span class="g"><b>${m[2]}</b><small>${m[3]}</small></span></div>`).join('')}</div><p class="note">Your phone does the listening${inCar() ? ', but not while you are muted' : ', also while you are muted'}. Your commands are never saved or sent. In strong wind it may not understand you.</p><p class="note">For “say again”, your phone remembers the last 2 minutes of your group’s voices. They stay in its memory, are never saved or sent, and are gone when the ride ends.</p>`;
// crash check: the phone does the feeling and the counting, this only shows it
const canFeel = N.feels(), feel = () => N.crash(!!opt.crash && canFeel && !inCar(), me.b || ''), feelRow = () => { const place = !!opt.loc && JSON.parse(N.where()).allowed; return inCar() ? 'Off in a car. It’s made for a fall from a bike' : !canFeel ? 'This phone has no movement sensor' : !opt.crash ? 'Off. You can switch it on in Settings' : !place ? 'Off, because it needs your location' : 'If you fall, BRC asks if you’re OK' };
let after; const allowed = f => { after = () => askPlace(f); N.ready() };
A.make = () => allowed(() => { quiet(); S.crew = []; sent = {}; begin(true, newCode(), me.n + '’s ride'); go('lobby') });
const join1 = (code, name) => allowed(() => { quiet(); S.crew = []; sent = {}; want = { code }; begin(false, code, name || 'Group ride'); go('join'); clearTimeout(joinT); joinT = setTimeout(() => { if (want && !want.wait) { want.late = 1; $('#view').innerHTML = V.join() } }, 10000) });
A.joinCode = () => { const c = tidy($('#jc').value), t = c.length !== CL || !LONG && /\D/.test(c) ? LONG ? 'The code has 6 letters and numbers' : 'Type all 4 digits' : LONG && [...c].some(x => !AB.includes(x)) ? 'Check the code. It never has 0, 1, I, L, M, O or W' : ''; if (t) { toast(t); $('#jc').focus(); return } join1(c) };
A.joinNear = c => join1(c, near.find(r => r.code === c)?.name);
A.stopJoin = () => { want = null; clearTimeout(joinT); N.leave(); go('join') };
A.rejoin = () => { const l = live(); if (!l) return go('home'); allowed(() => { quiet(); S.crew = []; S.log = l.log; S.start = l.start; S.muted = l.muted; S.hear = 'all'; S.may = null; sent = {}; if (l.host) { begin(true, l.code, l.name, l.crew.map(r => r.id), l.start); go('ride'); toast('Your ride is open again') } else { want = { code: l.code }; begin(false, l.code, l.name); go('join'); joinT = setTimeout(() => { if (want) { want.late = 1; $('#view').innerHTML = V.join() } }, 10000) } }) };
startRide = at => { quiet(); S.start = at || Date.now(); S.log = []; S.brk = 0; S.net = 0; S.call = ''; S.hold = 0; S.down = 0; S.may = null; cq = []; S.hear = 'all'; S.view = 'road'; S.wide = false; S.muted = false; S.tk = 0; S.direct = false; if (inCar() && opt.mic !== 'open') { opt.mic = 'open'; store.set('opt', opt) } N.hear(true); if (S.host && !at) { N.started(String(S.start)); tell1('', { k: 'start', at0: S.start, say: 'The ride has started.' }) } go('ride'); beep(600, 2); saveLive(); comHint(); if (inCar()) later(() => say('Your group hears everyone in the car. Use the mute button in your car when you do not want that.', 0), 2500) };
A.ride = () => { const f = () => opt.check ? sheet('check') : startRide(); f() }; A.begin = () => { closeSheet(); startRide() };
A.keep = () => { N.keep(); const t = setInterval(() => { if (!$('.tst2')) return clearInterval(t); if (ph().free) { clearInterval(t); sheet('check', 1) } }, 1000) };
A.copy = () => N.share(`Join my ride on BRC. Code: ${S.code}`);
const nav0 = A.nav; A.nav = v => { if (S.v === 'lobby') { N.leave(); S.crew = [] } if (v === 'join') want = null; nav0(v); look8() };
const end0 = A.end; A.end = () => { N.leave(); S.may = null; end0(); micWas = undefined };
const kick0 = A.kick; A.kick = n => { const r = S.crew.find(x => x.n === n); kick0(n); if (r && !S.crew.includes(r)) N.kick(r.id) };
const vol0 = A.vol; A.vol = (n, d) => { vol0(n, d); const r = S.crew.find(x => x.n === n); if (r) N.vol(r.id, vol(n)) };
const hear0 = A.hear; A.hear = h => { hear0(h); N.hear(h === 'all') };
const ren0 = A.rename; A.rename = () => { ren0(); tell1('', { k: 'name', v: S.name }) };
const save0 = A.saveMe; A.saveMe = () => { S.form.n = S.form.n.replace(/[^\p{L}\p{N}\p{M} .-]/gu, '').trim(); if (/^you$/i.test(S.form.n)) S.form.n = ''; save0() };
const tog0 = A.tog; A.tog = k => { tog0(k); if (k === 'low') sound(); if (k === 'crash') feel(); if (k === 'voice') ears(); if (k === 'spots') camOn() }; A.tryCrash = () => N.tryCrash(); A.fine = () => N.fine(); A.goOn = () => { closeCard(); N.goOn() }; A.helpnow = () => N.help();
const mm0 = A.micmode; A.micmode = m => { mm0(m); $('#micNote').textContent = rNote(); N.musicFirst(m === 'music') };
// Music first: one tap opens the helmet's mic, the next one closes it. It also closes by itself when nobody talks
const mic0 = mic; mic = () => { mic0(); const b = $('#mic'); if (opt.mic !== 'music' || S.call || !b) return; b.className = S.tk === 2 ? 'on' : 'pt'; b.innerHTML = ic('mic') + `<span>${['Tap to talk', 'Opening…', 'Talking'][S.tk || 0]}</span>`; b.setAttribute('aria-pressed', S.tk === 2); $('[data-r="_me"]')?.classList.toggle('talk', S.tk === 2) };
const down0 = down; down = b => { if (b.id !== 'mic' || opt.mic !== 'music' || S.call) return down0(b); N.talk(!S.tk) };
const st0 = A.soundtest; A.soundtest = () => { st0() }; for (const k of ['demo', 'wide', 'look', 'zoom', 'pick', 'hang', 'meetAt', 'spot', 'again']) A[k] = () => {};
document.addEventListener('input', e => { if (e.target.dataset.opt === 'out') sound() });
A.let1 = (id, y) => { closeCard(); const p = asks.find(a => a.id === id); asks = asks.filter(a => a.id !== id); N.allow(id, y === '1'); if (y !== '1' && p) toast(p.n + ' was not let in') };

// locked screen: who is with you
pocket = A.pocket = () => {
  if (!S.pk) { S.pk = 1; closeCard(); closeSheet(); $('#phone').classList.add('pk'); say('Screen locked.'); $('#pk').innerHTML = `<div class="pkt"><b id="pkc"></b><span id="pks"></span></div><div class="pkg" id="pkg"></div><div class="pkb"><button id="unl" class="hb plain">${ic('lock_open')}<span>Hold to unlock</span></button><button id="may2" class="hb redb" aria-label="Mayday. Press and hold for two seconds"><span>Mayday</span><em>hold 2 sec</em></button></div>` }
  const set = (q, h) => { const e = $(q); if (e && e._h !== h) e.innerHTML = e._h = h }, n = up().length;
  set('#pkc', stamp()); set('#pks', S.call ? 'On a call' : !n ? (S.crew.length ? 'Reconnecting by itself' : 'Nobody else here yet') : opt.mic === 'music' ? (S.tk ? 'Mic is on' : 'Music first. Your mic is closed') : opt.mic === 'open' ? (S.muted ? 'You are muted' : 'Mic is on') : 'Hold to talk'); set('#pkg', S.crew.slice(0, 4).map(r => `<div><small>${r.off ? 'No signal' : 'Connected'}</small><b style="font-size:24px">${esc(r.n)}</b></div>`).join(''))
};

// news from the phone
let earT; $('#phone').insertAdjacentHTML('beforeend', '<div id="ear" aria-live="assertive"></div>');
const E = {
  // in a car: another call has taken over, and the ride waits for its end
  wait: () => show(() => board(['', 'crew', 'call'], 'You are on a call', 'The ride is waiting', '<div class="two" style="grid-template-columns:1fr"><button class="big" data-a="goOn">Back to the ride</button></div>'), 1.5, 3600000),
  // the car's own mute button
  mute: e => { if (S.v !== 'ride' || S.muted === e.on) return; S.muted = e.on; mic(); saveLive(); say(e.on ? 'You are muted.' : 'Your mic is on.'); toast(e.on ? 'You are muted' : 'Your mic is on') },
  crash: e => {
    if (e.left < 0) { if ($('.crash')) { $('#layer').innerHTML = ''; if (e.how !== 'help') { toast(e.test ? 'That was only a test' : e.how === 'riding' ? 'You are riding on. No alert was sent' : 'Good. No alert was sent'); setTimeout(rest, 300) } } return }
    if (!$('.crash')) { if (card && !card.home) cq.push(card); if (S.pk) unlock(); closeCard(); closeSheet(); $('#layer').innerHTML = `<div class="may crash" role="alertdialog" aria-label="Crash check" tabindex="-1"><div class="cd"><span id="cn"></span></div><div class="g"><h1>Are you OK?</h1><p class="hd">${e.test ? 'This is only a test. Nothing is sent. After a real fall, your group gets a mayday at zero.' : 'It looks like you fell. Your group gets a mayday at zero. If you ride on, this stops by itself.'}</p></div><div class="g"><button class="big" data-a="fine">${ic('thumb_up')}I’m OK</button><button class="big o" data-a="helpnow">Get help now</button></div></div>`; $('.may').focus() }
    $('#cn').textContent = e.left
  },
  ear: e => {
    const w = e.what, box = $('#ear'); clearTimeout(earT); if (w === 'wake') { box.innerHTML = `<div>${ic('hearing')}<b>Listening…</b><span>Say “low on fuel”, “go slow”, “turn left”…</span></div>`; earT = setTimeout(() => box.innerHTML = '', 7000); return }
    box.innerHTML = ''; if (w === 'nothing') return toast('I didn’t catch that. Say “Hey buddy” again'); if (S.v !== 'ride') return;
    if (w === 'mute' || w === 'unmute') { const m = w === 'mute'; if (opt.mic === 'music') return N.talk(!m); if (opt.mic === 'ptt') return say('You are using hold to talk.'); S.muted = m; mic(); saveLive(); say(m ? inCar() ? 'You are muted. Use the mute button in your car to talk again.' : 'You are muted.' : 'Your mic is on.'); return toast(m ? 'You are muted' : 'Your mic is on') }
    if (w === 'cancel') { const l = Object.values(sent).pop(); return l && Date.now() - l.at < 120000 ? A.undo(l.id) : say('There is nothing to cancel.') }
    if (SAID[w] && find(w)) { closeSheet(); send(w) }
  },
  // a new version of BRC. The popup comes only on the first screen, and after "Later" it stays away for a day
  update: e => { if (e.s === 'new' && (st8 === 'load' || st8 === 'install')) return; if (e.s === 'new') { const was = up8; up8 = { name: String(e.name), code: +e.code, mb: +e.mb, news: (e.news || []).map(String) }; st8 = 'new'; if (S.v === 'home' && !was) $('#view').innerHTML = V.home(); const l = store.get('later', {}); if (e.asked || S.v === 'home' && !$('.sheet') && !(l.code === up8.code && Date.now() - l.at < 864e5)) sheet('update'); return }
    if (e.s === 'load') p8 = +e.p; st8 = e.s === 'later' ? 'new' : e.s; if ($('.sheet [data-up8]')) sheet('update', 1); else if (e.s !== 'load' && e.s !== 'later' && S.v !== 'ride') sheet('update') },
  again: e => { S.ag = e.s === 'on' ? 1 : 0; agDraw(); if (S.v !== 'ride') return; const who = (e.ids || []).map(i => byId(i)?.n).filter(Boolean); for (const r of S.crew) ride(CSS.escape(r.n))?.classList.toggle('once', e.s === 'on' && who.includes(r.n));
    if (e.s === 'on') toast(who.length ? who.join(' and ') + ', once more' : 'Once more'); if (e.s === 'none') { toast('Nobody spoke in the last 2 minutes'); say('Nobody spoke in the last two minutes.') } },
  mic: e => { S.tk = e.s; mic(); if (e.why === 'fail') { toast('Your helmet did not open its mic. Tap to try again'); say('Your helmet did not open its mic.') } },
  voices: e => { vo8 = { now: e.now, list: e.list }; if (!e.list.some(v => v.id === e.now)) vo8.now = ''; if ($('.sheet [data-vo8]')) sheet('voices', 1) },
  headset: e => { if (S.v !== 'ride') return; toast(e.on ? 'The sound is back in your headset' : 'Your headset is not taking the sound. BRC keeps trying'); say(e.on ? 'Your headset is back.' : 'Your headset is not taking the sound.') },
  mymay: e => sos({ mine: 1, id: e.i, sent: 1, auto: e.auto }),
  spoke: () => { const u = ut; ut = 0; u?.onend?.() }, perm: e => { if (e.ok) { const f = after; after = 0; f?.() } else { $('#layer').innerHTML = `<div class="shade" data-shade><div class="sheet" role="dialog" aria-modal="true" tabindex="-1"><div class="bar"><h2>BRC needs your microphone</h2>${X2}</div><p>Without it your group can’t hear you. Tap Permissions, then Microphone, and allow it.</p><button class="big yel" data-a="perms">Open phone settings</button></div></div>` } },
  near: e => { near = e.rides.map(r => ({ code: tidy(r.code), name: String(r.name).slice(0, 40) })); const n = $('#near'); if (n) n.innerHTML = nearList() },
  link: e => { if (want && e.on && !want.wait) { want.wait = 1; want.late = 0; if (S.v === 'join') $('#view').innerHTML = V.join() } },
  welcome: e => { S.name = String(e.ride).slice(0, 40); S.hostId = e.host; if (!want) return; want = null; clearTimeout(joinT); if (e.start) startRide(e.start); else go('lobby'); say('You are in.', 0) },
  join: e => { const r = add(e.p); redraw(); if (S.v === 'ride' && S.host) toast(r.n + ' joined') },
  up: e => { const r = byId(e.id); if (!r) return; const back = r.seen; r.off = false; r.seen = 0; N.vol(r.id, vol(r.n)); if (S.v === 'ride') { ride(r.n)?.classList.remove('off'); if (back) { toast(r.n + ' is back'); say(r.n + ' is back.', 0) } else { toast(r.n + ' is connected'); say(r.n + ' joined.', 0) } } else if (S.v === 'lobby') { beep(740); say(r.n + ' joined', 0) } tell1(r.id, { k: 'bat', soft: true, v: ph().bat }); redraw(); S.may?.draw?.() },
  down: e => { const r = byId(e.id); if (!r) return; r.off = true; r.seen = Date.now(); redraw(); later(() => { if (S.v !== 'ride' || !r.off || !S.crew.includes(r) || Date.now() - r.seen < 5500) return; beep(440); say(up().length ? r.n + ' lost signal.' : 'Signal lost. Reconnecting by itself.'); toast(up().length ? r.n + ' lost signal' : 'Signal lost. Reconnecting by itself') }, 6000); S.may?.draw?.() },
  blocked: e => { const r = byId(e.id); if (!r || !r.off) return; const t = `Your network and ${r.n}’s block a direct line`; toast(t + '. Try one hotspot, or another SIM'); say('No direct line to ' + r.n + '.') },
  gone: e => { const r = byId(e.id); if (!r) return; S.crew = S.crew.filter(x => x !== r); if (S.v === 'ride') { toast(r.n + ' left the ride'); say(r.n + ' left the ride.') } redraw(); if ($('.sheet .priv') && S.to === r.n) closeSheet() },
  ask: e => { if (asks.some(a => a.id === e.p.id)) return; asks.push(e.p); say(e.p.n + ' wants to join.'); beep(620, 2); show(() => board(['', 'crew', 'person_add'], 'Wants to join your ride', e.p.n, `<div class="two"><button class="big" data-a="let1:${e.p.id}:1">Let in</button><button class="big o" data-a="let1:${e.p.id}:0">No</button></div>`), 1.6, 60000); setTimeout(() => { asks = asks.filter(a => a !== e.p) }, 61000) },
  host: e => { S.hostId = e.id; if (e.id === JSON.parse(N.state()).id) { S.host = true; toast('You now run this ride') } redraw() },
  // comes twice a second from the ride itself, also when the screen is off and Android slows the page's own timers down
  talk: e => { const t = Date.now(); if (document.hidden && S.v === 'ride' && t - ticked > 950) tick(); S.may?.ring?.(t); const s = new Set(e.ids); if (S.v === 'ride') for (const r of S.crew) ride(CSS.escape(r.n))?.classList.toggle('talk', s.has(r.id)) },
  got: e => { const x = sent[e.i], r = byId(e.id); if (x) { x.got[e.id] ||= 1; if (cur === x.id) drawSent(x, 1) } if (S.may?.mine && S.may.id === e.i && r) { if (!S.crew.some(o => S.may.st[o.id])) say('Mayday reached ' + r.n + '.', 3); S.may.st[e.id] ||= 'Alerted'; S.may.draw() } },
  call: e => { S.call = e.on ? 'Phone' : ''; hud(); mic(); tell1('', { k: 'call', soft: true, v: e.on ? 1 : 0 }); if (!e.on) { cq = cq.filter(x => x.ms !== 3600000); if ($('#card [data-a=goOn]')) closeCard() } if (!e.on && S.v === 'ride') { say('Back with the group.'); toast('Back with the group') } },
  refused: () => over('They did not let you in'), full: () => over('This ride is full. 8 riders is the most'), kicked: () => over('You were removed from this ride'), left: () => { if (S.v === 'ride') A.end(); else over('You left the ride') }, error: e => over(e.m),
  back: () => { if ($('.may')) return; if ($('.sheet')) return closeSheet(); if (S.pk) return; if (S.v === 'ride') return sheet('leave'); if (S.v === 'home' || (S.v === 'setup' && !store.get('me', 0))) return N.min(); if (want) return A.stopJoin(); if (S.v === 'avatar') return A.avBack(); A.nav('home') },
  msg: e => { const r = byId(e.id), o = e.o; if (r && M[o.k]) M[o.k](r, o) }
};
const over = t => { N.leave(); want = null; clearTimeout(joinT); store.del('live'); S.crew = []; S.may = null; closeCard(); closeSheet(); go('home'); toast(t) }; A.perms = () => { closeSheet(); N.appSettings() };
const M = {
  msg: recv, start: (r, o) => { if (S.v === 'lobby') startRide(+o.at0 || Date.now()) }, name: (r, o) => { S.name = String(o.v).slice(0, 20); if (S.v === 'lobby') $('#hud').innerHTML = HUD.lobby(); else hud() }, bat: (r, o) => { r.bat = Math.max(0, Math.min(100, o.v | 0)); if (r.bat && r.bat <= 15 && !r.low) { r.low = 1; if (S.v === 'ride') { say(r.n + '’s phone battery is low.'); toast(`${r.n}’s phone is at ${r.bat}%`) } } },
  re: (r, o) => { const x = sent[o.to]; if (!x) return; x.got[r.id] = o.v === 'ok' ? 'ok' : 'no'; if (cur === x.id) drawSent(x, 1); const roll = x.m[0] === 'roll'; if (o.v !== 'ok') { const t = roll ? r.n + ' is not OK' : r.n + ' can’t stop yet'; toast(t); say(t + '.', roll ? 2 : 1) } else if (roll && S.crew.every(c => x.got[c.id] === 'ok')) say('Everyone is OK.') },
  undo: (r, o) => { const id = r.id + String(o.to).replace(/\W/g, ''), x = S.log.find(l => l.id === id); if (!x) return; S.log = S.log.filter(l => l !== x); if ($('#card').dataset.sp === id) closeCard(); if (x.m[0] === 'five') A.ridenow(); toast(`${r.n} cancelled ${x.m[3]}`); say(r.n + ' cancelled ' + x.m[3] + '.') },
  call: (r, o) => { if (S.v === 'ride' && o.v) toast(r.n + ' is on a phone call') },
  may: (r, o) => { if (S.v === 'lobby') startRide(Date.now()); if (okPlace(o)) learn(r, { ...o, at: Date.now() }); sos({ r, id: o.i, auto: !!o.auto, b: /^(A|B|AB|O)[+−]$/.test(o.b) ? o.b : '' }) }, mre: (r, o) => { if (S.may?.id === o.to) { S.may.st[r.id] = 'On the way'; S.may.draw(); say(r.n + ' is coming.', 3) } },
  mayend: (r, o) => { if (S.may?.id === o.to) A.endMay(); toast(r.n + ' is OK. Mayday cancelled'); say(r.n + ' is OK. Mayday cancelled.', 2) }
};
// Where everybody is. The map is OpenStreetMap, a free map made by volunteers, served by OpenFreeMap and drawn by MapLibre: no account, no key, no cost.
// Locations go straight from phone to phone inside the group, only during a ride. The ride itself (Ride.kt) sends them, so it also works with the screen off.
let netWas = true, here = null, facing = null, gl = null, sheetName = '', grouped = true, meet = null, atMeet = false, placeNext = null;
const pins = {}, RAD = Math.PI / 180, SOON = 25000;
const okPlace = o => !!o && Number.isFinite(o.la) && Math.abs(o.la) <= 90 && Number.isFinite(o.lo) && Math.abs(o.lo) <= 180 && !!(o.la || o.lo);
const metres = (a, b) => Math.hypot((b.lo - a.lo) * RAD * Math.cos((a.la + b.la) / 2 * RAD), (b.la - a.la) * RAD) * 6371000;
const towards = (a, b) => (Math.atan2((b.lo - a.lo) * Math.cos(a.la * RAD), b.la - a.la) / RAD + 360) % 360;
// Ahead or behind? On a hill road the bike points everywhere, so the direction alone would be wrong in every bend.
// Each phone remembers the way it and the others came: a friend who is where I have been is behind, and if I am where they have been, they are ahead.
// Only a pass in the same direction counts, so the next bend of a hairpin road and the ride home on the same road stay right.
let track = [];
const step1 = (t, p) => { const l = t[t.length - 1]; if (!l || metres(l, p) > 12) t.push({ la: p.la, lo: p.lo }); if (t.length > 900) t.splice(0, 200) };
const heads = (t, i) => { const a = t[Math.max(0, i - 3)], b = t[i]; return a && b && a !== b ? towards(a, b) : null };
const passed = (p, dir, t) => { // metres ridden since the way in t went past p in the direction dir, leaving out its newest 60 metres
  let end = 0, best = 45, at = Infinity; const kx = 111320 * Math.cos(p.la * RAD), xy = q => [(q.lo - p.lo) * kx, (q.la - p.la) * 111320];
  for (let i = t.length - 1; i > 0; i--) {
    const a = xy(t[i]), b = xy(t[i - 1]), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); end += l; if (end < 60) continue; if (at < Infinity && end > at + 120) break;
    const k = l ? Math.max(0, Math.min(1, -(a[0] * dx + a[1] * dy) / (l * l))) : 0, d = Math.hypot(a[0] + dx * k, a[1] + dy * k); if (d >= best) continue;
    const h = heads(t, i); if (dir !== null && h !== null && Math.cos((h - dir) * RAD) < .25) continue; best = d; at = end
  } return at
};
const course = () => { for (let i = track.length - 1; i >= 0; i--) if (metres(track[i], here) > 200) return towards(track[i], here); return facing };
// 1 ahead, -1 behind, 0 to the side or not known yet
const sideOf = r => {
  if (!here || !r.p) return 0; const t = r.track || [], was = passed(r.p, heads(t, t.length - 1), track), will = passed(here, heads(track, track.length - 1), t);
  if (was !== will) return r.s = will < was ? 1 : -1; if (r.s) return r.s; const c = course(); if (c === null) return 0; const x = Math.cos((towards(here, r.p) - c) * RAD); return Math.abs(x) < .3 ? 0 : Math.sign(x)
};
const ago = t => { const s = (Date.now() - t) / 1000; return s < SOON / 1000 ? '' : s < 90 ? '1 min ago' : s < 5400 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago' };
// the distance by road, once far.js knows it; until then as the crow flies
const byRoad = r => Math.max(metres(here, r.p), Math.abs(r.road || 0)), sideR = r => Math.abs(r.road || 0) > 40 ? Math.sign(r.road) : sideOf(r);
const gapTo = (p, s = 0, m = 0) => { const d = Math.max(metres(here, p), m); return d < 25 ? 'Next to you' : dist(d / 1000) + ['&nbsp;behind', '&nbsp;away', '&nbsp;ahead'][s + 1] };
away = r => { if (!r.p || !here) return ''; const t = ago(r.p.t); return gapTo(r.p, sideR(r), byRoad(r)).replace('&nbsp;', ' ') + (t ? ', ' + t : '') };
const byId2 = i => S.crew.find(r => r.id === i), sharing = () => !!opt.loc && JSON.parse(N.where()).allowed;

// ask once, before the first ride
askPlace = f => { if (typeof opt.loc === 'boolean') return f(); placeNext = f; sheet('place') };
SH.place = () => `<div class="bar"><h2>Show your group where you are?</h2></div><p>During a ride you see each other on the map, with real distances. It helps when someone falls behind or needs help.</p><p class="note">Your location goes straight to your group’s phones and to nobody else. It stops when the ride ends, and you can switch it off any time. Map pictures come from OpenFreeMap, which can see the area you look at but not your name.</p><button class="big yel" data-a="placeYes">${ic('location_on')}Yes, show my group</button><button class="big plain" data-a="placeNo">Not now</button>`;
const goNext = () => { const f = placeNext; placeNext = null; f?.() };
A.placeYes = () => { opt.loc = true; store.set('opt', opt); closeSheet(); N.askPlace() };
A.placeNo = () => { opt.loc = false; store.set('opt', opt); N.showMe(false); closeSheet(); goNext() };
A.placeTog = () => { if (sharing()) { opt.loc = false; store.set('opt', opt); N.showMe(false); here = null; toast('Your location is off') } else { opt.loc = true; store.set('opt', opt); N.askPlace() } afterPlace() };
const afterPlace = () => { if (S.v === 'settings') { const y = $('.scroller').scrollTop; $('#view').innerHTML = V.settings(); $('.scroller').scrollTop = y } refresh(1) };
E.placed = e => { if (!e.ok) { opt.loc = false; store.set('opt', opt); toast('Location is off. You can turn it on in Settings') } afterPlace(); goNext() };
if (sharing()) N.showMe(true);

// news about places
E.here = e => { here = okPlace(e.o) ? { ...e.o, t: Date.now() } : null; if (here) step1(track, here); if (here && here.br >= 0) facing = here.br; refresh(); farLook(); if (here && meet && !atMeet && metres(here, meet) < 80) { atMeet = true; if (S.v === 'ride') { beep(740, 2); say('You are at the meeting point.'); toast('You are at the meeting point') } } };
const learn = (r, o) => { if (okPlace(o)) step1(r.track ||= [], o); if (okPlace(o)) r.p = { la: o.la, lo: o.lo, br: Number.isFinite(o.br) ? o.br : -1, sp: +o.sp || 0, od: Number.isFinite(o.od) ? o.od : NaN, t: Number.isFinite(o.at) ? Math.min(o.at, Date.now()) : Date.now() } };
M.pos = (r, o) => { learn(r, o); refresh(); farLook() }; M.nopos = r => { r.p = null; r.track = []; r.s = 0; refresh(1) };
const up0 = E.up; E.up = e => { up0(e); if (meet?.mine) tell1(e.id, { k: 'meet', la: meet.la, lo: meet.lo, soft: true }) };
const gone0 = E.gone; E.gone = e => { gone0(e); refresh(1) };

// the road shows riders in their true order; the small line under each one says how far
let lineWas = '';
function refresh(now) {
  if (S.v !== 'ride') return;
  for (const r of S.crew) if (r.p && here) { const d = byRoad(r) / 1000, s = sideR(r), k = (s || Math.sign(r.k) || -1) * Math.max(.01, d); if (Math.abs(k - r.k) > .02) r.k = k }
  const order = line().map(r => r.n).join(); if (now || order !== lineWas) { lineWas = order; if (S.view === 'road') pack() }
  if (S.view === 'road') for (const r of S.crew) { const e = $(`.pack [data-r="${CSS.escape(r.n)}"] small`), t = r.off ? lost(r) : ic('chat') + esc(away(r).split(',')[0] || 'Message'); if (e && e._t !== t) e.innerHTML = e._t = t; e?.closest('.r')?.classList.toggle('gone1', !!r.fa) }
  const me1 = $('.pack [data-r="_me"] small'), v = here && here.sp > 1.5 ? kmhOf(here.sp) : '&nbsp;'; if (me1 && me1._t !== v) me1.innerHTML = me1._t = v;
  chart()
}
const kmhOf = v => opt.unit === 'km' ? Math.round(v * 3.6) + ' km/h' : Math.round(v * 2.237) + ' mph';

// the map
const night = () => /dusk|night/.test(document.body.dataset.p), sheetUrl = () => 'https://tiles.openfreemap.org/styles/' + (night() ? 'dark' : 'liberty');
chart = () => {
  if (S.v !== 'ride' || S.view !== 'map') return;
  const m = $('#map'); if (!$('#gl')) { m.innerHTML = `<div id="gl"></div><div class="tower" aria-label="Riders"></div><div id="mno"></div><p id="osm">OpenFreeMap © OpenMapTiles<br>Data from OpenStreetMap</p><button id="fm" data-a="wide" aria-label="Bigger map"></button><div id="zm"><button data-a="zoom:1" aria-label="Zoom in">${ic('add')}</button><button data-a="zoom:-1" aria-label="Zoom out">${ic('remove')}</button><button data-a="zoom:0" aria-label="Show the whole group">${ic('groups')}</button><button data-a="whichWay" aria-label="Which way did they go?">${ic('turn_right')}</button></div>`; loadMap() }
  $('#fm').innerHTML = ic(S.wide ? 'close_fullscreen' : 'open_in_full');
  const l = [...S.crew].sort((a, b) => b.k - a.k), t = l.map(r => `<button data-a="rider:${esc(r.n)}"><i style="background:${r.c}"></i><span>${esc(r.n)}</span><em>${r.off ? 'No signal' : r.p ? ago(r.p.t) || (here ? gapTo(r.p, sideR(r), byRoad(r)) : 'On the map') : 'Location off'}</em></button>`).join('') + (meet ? `<button class="meet" data-a="sheet:meet2">${ic('flag_circle')}<span>Meet</span><em>${here ? gapTo(meet) : 'On the map'}</em></button>` : ''), w = $('.tower'); if (w._h !== t) w.innerHTML = w._h = t;
  const st = JSON.parse(N.where()), no = !opt.loc || !st.allowed ? ['Your group can’t see you', 'Show me', 'placeTog'] : !st.on ? ['Location is switched off on this phone', 'Turn on', 'placeSet'] : !here ? ['Finding where you are…'] : !st.net ? ['No internet, so some of the map is missing'] : null, h = no ? `<span>${no[0]}</span>${no[1] ? `<button data-a="${no[2]}">${no[1]}</button>` : ''}` : '', e = $('#mno'); if (e._h !== h) e.innerHTML = e._h = h;
  // back online: fetch the pictures that were missing
  if (st.net && !netWas) try { gl?.refreshTiles('openmaptiles') } catch {}
  netWas = st.net;
  if (gl) { drawPins(); if (sheetName !== sheetUrl()) gl.setStyle(sheetName = sheetUrl()) }
};
A.placeSet = () => N.placeSettings();
function loadMap() {
  if (window.maplibregl) return startMap(); const c = document.createElement('link'), s = document.createElement('script'); c.rel = 'stylesheet'; c.href = 'map/maplibre-gl.css'; s.src = 'map/maplibre-gl.js'; s.onload = startMap; s.onerror = noMap; document.head.append(c, s);
}
const noMap = () => { const g = $('#gl'); if (g) g.innerHTML = '<p>This phone can’t draw the map. Distances still work.</p>' };
// the free night map is very dark. On a bike you need to see the roads at a glance
const NIGHT = [[/^background/, { 'background-color': '#070d12' }], [/^water$/, { 'fill-color': '#0f3049' }], [/^waterway/, { 'line-color': '#1b4a6b' }], [/wood|park/, { 'fill-color': '#0c1e1b' }], [/residential/, { 'fill-color': '#0a131a' }], [/^building/, { 'fill-color': '#12202a', 'fill-outline-color': '#1d3342' }],
  [/^highway_path/, { 'line-color': '#4a565f' }], [/^highway_minor/, { 'line-color': '#66737d' }], [/casing/, { 'line-color': '#05080b' }], [/^highway_major_(inner|subtle)/, { 'line-color': '#a98a4a' }], [/^highway_motorway_(inner|subtle)/, { 'line-color': '#e0ad3c' }], [/^railway/, { 'line-color': '#3b4650' }], [/^boundary/, { 'line-color': '#5b6771' }],
  [/^highway_name/, { 'text-color': '#cfd7dc', 'text-halo-color': '#05080b', 'text-halo-width': 1.4 }], [/^place/, { 'text-color': '#eef2f4', 'text-halo-color': '#05080b', 'text-halo-width': 1.4 }], [/^water_name/, { 'text-color': '#8fc1e6', 'text-halo-color': '#10222f' }]];
function startMap() {
  if (gl || !$('#gl')) return; const c = here || S.crew.find(r => r.p)?.p; grouped = true;
  try { gl = new maplibregl.Map({ container: $('#gl'), style: sheetName = sheetUrl(), center: c ? [c.lo, c.la] : [79, 22], zoom: c ? 14 : 3.4, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false, maxZoom: 18, minZoom: 2 }) } catch { gl = null; return noMap() }
  gl.touchZoomRotate.disableRotation(); gl.keyboard.disableRotation();
  gl.on('dragstart', () => grouped = false); gl.on('zoomstart', e => { if (e.originalEvent) grouped = false });
  let missed; gl.on('error', () => { clearTimeout(missed); missed = setTimeout(chart, 300) }); // a missing picture is explained by the note on the map
  gl.on('styleimagemissing', e => gl.hasImage(e.id) || gl.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }));
  // names in English letters where the map has them, so signs and map read the same for everyone
  gl.on('style.load', () => { for (const l of gl.getStyle().layers) if (l.type === 'symbol' && JSON.stringify(l.layout?.['text-field'] || '').includes('name')) gl.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']]); if (sheetName.endsWith('dark')) for (const [part, how] of NIGHT) for (const l of gl.getStyle().layers) if (part.test(l.id)) for (const k in how) try { gl.setPaintProperty(l.id, k, how[k]) } catch {} });
  // press and hold to set a meeting point
  let t, from; const stop = () => clearTimeout(t); gl.on('touchstart', e => { stop(); if (e.points.length > 1) return; from = e.point; t = setTimeout(() => askMeet(e.lngLat), 650) }); gl.on('touchmove', e => { if (from && e.point.dist(from) > 9) stop() }); for (const x of ['touchend', 'touchcancel', 'dragstart']) gl.on(x, stop); gl.on('contextmenu', e => { stop(); if (!e.originalEvent.pointerType || e.originalEvent.pointerType === 'mouse') askMeet(e.lngLat) });
  gl.on('moveend', () => { if (gl && cams.length) drawPins() });
  drawPins(1)
}
const endMap = () => { for (const k in pins) { pins[k].m.remove(); delete pins[k] } gl?.remove(); gl = null; const m = $('#map'); m.innerHTML = '' };
function pin(id, p, html, cls) {
  let x = pins[id]; if (!x) { const e = document.createElement('div'); x = pins[id] = { m: new maplibregl.Marker({ element: e, anchor: 'center' }).setLngLat([p.lo, p.la]).addTo(gl), at: [p.lo, p.la], e } }
  if (x.h !== html) x.e.innerHTML = x.h = html; x.e.className = 'maplibregl-marker maplibregl-marker-anchor-center pin2 ' + cls;
  if (x.to && x.to[0] === p.lo && x.to[1] === p.la) return; const a = [...x.at], b = x.to = [p.lo, p.la], t0 = performance.now(), jump = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > .02;
  cancelAnimationFrame(x.r); const step = t => { const k = jump ? 1 : Math.min(1, (t - t0) / 1100); x.at = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; x.m.setLngLat(x.at); if (k < 1) x.r = requestAnimationFrame(step) }; step(t0)
}
function drawPins(first) {
  const keep = new Set(), arrow = p => p.br >= 0 ? `<u style="transform:rotate(${p.br}deg)"></u>` : '';
  if (here) { keep.add('_me'); pin('_me', here, `${arrow(here)}<span class="dot2"></span>`, 'mine') }
  for (const r of S.crew) if (r.p) { keep.add(r.id); const old = r.off || Date.now() - r.p.t > SOON; pin(r.id, r.p, `<button data-a="rider:${esc(r.n)}" aria-label="${esc(r.n)}, ${esc(away(r))}">${arrow(r.p)}${ini(r.n, r.c)}<b>${esc(r.n)}<small>${old ? ago(r.p.t) || 'No signal' : here ? gapTo(r.p, sideOf(r)) : ''}</small></b></button>`, (old ? 'old ' : '') + (S.may?.r === r ? 'help' : '')) }
  if (meet) { keep.add('_meet'); pin('_meet', meet, `<button data-a="sheet:meet2" aria-label="Meeting point"><span class="sign crew">${ic('flag')}</span></button>`, 'flag2') }
  if (turnAt) { keep.add('_turn'); pin('_turn', turnAt, `<span class="sign crew">${ic(WSIGN[turnAt.w] || 'groups')}</span>`, 'flag2 turn1') }
  // saved cameras and cops, only those in view, so the map stays quick
  if (gl.getZoom() > 10) { const b = gl.getBounds(); let n = 0; for (const s of cams) if (b.contains([s.lo, s.la]) && n++ < 40) { keep.add('c' + s.key); pin('c' + s.key, s, `<button data-a="spot:${esc(s.key)}" aria-label="${camSign(s.m)[3]}">${sign(camSign(s.m))}</button>`, 'flag2 cam2') } }
  for (const k in pins) if (!keep.has(k)) { pins[k].m.remove(); delete pins[k] }
  if (grouped) frame1(first)
}
let framed = 0;
function frame1(first) {
  const p = [here, ...S.crew.map(r => r.p), meet, turnAt].filter(Boolean); if (!p.length || (!first && Date.now() - framed < 2500)) return; framed = Date.now(); const el = $('#gl'), small = !S.wide, o = { duration: first ? 0 : 900 };
  if (p.length === 1) return void gl.easeTo({ center: [p[0].lo, p[0].la], zoom: Math.max(gl.getZoom(), 15), ...o });
  const b = new maplibregl.LngLatBounds(); p.forEach(q => b.extend([q.lo, q.la])); gl.fitBounds(b, { padding: small ? { top: 128, bottom: 78, left: 64, right: 64 } : { top: 190, bottom: 150, left: 62, right: 84 }, maxZoom: 16.5, ...o })
}
A.zoom = z => { if (!gl) return; if (+z) { grouped = false; gl.zoomTo(gl.getZoom() + +z, { duration: 250 }) } else { grouped = true; frame1(1); drawPins() } };
A.wide = () => { S.wide = !S.wide; look('map'); setTimeout(() => { gl?.resize(); if (grouped && gl) frame1(1) }, 60) };
const look0 = look; look = A.look = v => { look0(v); if (v === 'map') setTimeout(() => { gl?.resize(); if (gl) drawPins(1) }, 40) };
A.see = i => { const r = byId2(i); closeSheet(); look('map'); grouped = false; const f = () => gl ? gl.easeTo({ center: [r.p.lo, r.p.la], zoom: 15.5, duration: 700 }) : setTimeout(f, 200); if (r?.p) f() };
A.goto = i => { const p = i === 'meet' ? meet : byId2(i)?.p; if (p) N.goTo(p.la, p.lo, i === 'meet' ? 'Meeting point' : byId2(i).n) }; E.nomaps = () => toast('No map app on this phone');
placeRow = r => r.p ? `<p class="note">${here ? esc(away(r)) : 'On the map'}</p><div class="two"><button class="big plain" data-a="see:${r.id}">${ic('map')}Show on map</button><button class="big plain" data-a="goto:${r.id}">${ic('near_me')}Go there</button></div>` : '<p class="note">This rider’s location is off.</p>';

// a meeting point for everyone
const askMeet = c => { const p = { la: Math.round(c.lat * 1e5) / 1e5, lo: Math.round(c.lng * 1e5) / 1e5 }; A.meetYes = () => { closeCard(); setMeet(p, 'You'); tell1('', { k: 'meet', ...p, say: 'New meeting point.' }); beep(); say('Meeting point sent to your group.'); toast('Your group can see the meeting point') }; beep(600); board(['', 'crew', 'flag'], here ? gapTo(p).replace('&nbsp;', ' ') : 'On the map', 'Meet here?', `<div class="two"><button class="big" data-a="meetYes">Yes, tell everyone</button><button class="big o" data-a="closeCard">No</button></div>`) };
const setMeet = (p, by) => { meet = { la: p.la, lo: p.lo, by, mine: by === 'You' }; atMeet = !!here && metres(here, meet) < 80; chart() };
M.meet = (r, o) => { if (!okPlace(o) || S.v !== 'ride') return; const same = meet && meet.la === o.la && meet.lo === o.lo; setMeet(o, r.n); if (same) return; const w = here ? ', ' + gapTo(meet).replace('&nbsp;', ' ') : ''; beep(1040, 2); say(r.n + ' set a meeting point' + w + '.'); show(Object.assign(() => board(['', 'crew', 'flag'], esc(r.n) + ' set a meeting point', here ? gapTo(o) : 'See it on the map', `<div class="two"><button class="big" data-a="meetSee">See the map</button><button class="big o" data-a="closeCard">OK</button></div>`), { meet: 1 })) };
const dropMeet = () => { meet = null; cq = cq.filter(x => !x.f.meet); if (card?.f?.meet) closeCard() };
M.nomeet = r => { if (!meet) return; dropMeet(); toast(r.n + ' cancelled the meeting point'); say(r.n + ' cancelled the meeting point.'); chart() };
A.meetSee = () => { closeCard(); grouped = true; look('map') }; A.noMeet = () => { dropMeet(); closeSheet(); tell1('', { k: 'nomeet', say: 'Meeting point cancelled.' }); toast('Meeting point cancelled for everyone'); chart() };
SH.meet2 = () => meet ? `<div class="bar"><h2>Meeting point${here ? ', ' + gapTo(meet) : ''}</h2>${X}</div><p class="note">${meet.mine ? 'You set this. Your whole group can see it.' : 'Set by ' + esc(meet.by) + '.'}</p><button class="big yel" data-a="goto:meet">${ic('near_me')}Go there</button><button class="big plain" data-a="noMeet">Cancel meeting point</button>` : '';

// saved speed cameras and cops. The phone remembers them and warns, also with the screen off (Cams.kt). Here they are only shown
let cams = JSON.parse(N.cams()), nearCam = null; const camSign = m => find(m) || (m === 'cam' ? ['cam', 'spot', 'speed_camera', 'Speed camera', ''] : ['cop', 'spot', 'local_police', 'Cops', '']);
const byCam = s => by({ by: s.by || 'You', at: s.at }), leftOf = s => s.m === 'cam' ? 'It stays until someone removes it.' : 'It disappears 2 hours after someone last saw them.';
camOn = () => N.camsOn(!!opt.spots, opt.unit !== 'km');
camSet = () => `<div><h3>Speed cameras</h3><button class="row" role="switch" aria-checked="${!!opt.spots}" data-a="tog:spots"><span class="g"><b>Warn me before saved cameras</b><small>${sharing() ? 'Your group marks one, and BRC remembers it' : 'Needs your location, so switch that on above'}</small></span><span class="sw"></span></button><button class="big plain" data-a="sheet:spots">${ic('speed_camera')}Saved places${cams.length ? ` (${cams.length})` : ''}</button></div>`;
nextSpot = () => nearCam ? [nearCam.s / 1000, { key: nearCam.key, id: nearCam.m }] : null;
trip = () => { const e = $('#trip'), x = S.v === 'ride' && nearCam && chip(), h = x ? `<button class="near" data-a="${x[1]}" aria-label="${x[2]}">${x[3]}${x[5]}</button>` : S.v === 'ride' && allStill && !rd ? `<button data-a="send:ready">${ic('thumb_up')}Everyone ready?</button>` : ''; if (e && e._h !== h) e.innerHTML = e._h = h };
E.cam = e => {
  const m = camSign(e.m), d = e.s / 1000, mine = () => $('#card').innerHTML && $('#card').dataset.sp === e.key; if (S.v !== 'ride') return;
  if (e.stage < 0 || e.stage === 3) { if (nearCam?.key === e.key) nearCam = null } else if (!nearCam || nearCam.key === e.key || e.s < nearCam.s) nearCam = e; trip();
  if (e.stage === 1) { beep(880, 2); say(`${m[3]} in ${spoken(d)}.`, 2); if ($('.may')) return; if ($('.sheet')) return toast(`${m[3]} in ${dist(d)}`); show(() => { const d = (nearCam?.key === e.key ? nearCam.s : e.s) / 1000; board(m, byCam(e), `${m[3]} in ${dist(d).replace(' ', '\u00a0')}`, '<div class="two" style="grid-template-columns:1fr"><button class="big" data-a="closeCard">OK</button></div>'); $('#card').dataset.sp = e.key }, 2, 9000) }
  if (e.stage === 2) { beep(980, 2); say(`${m[3]}. ${spoken(d)}.`, 2); if (S.view === 'road') plant(m); if (!mine()) toast(`${m[3]} in ${dist(d)}`) }
  if (e.stage === 3) { if (mine()) closeCard(); if (e.m === 'cop' && !$('.may') && !$('.sheet')) { say('Are the cops still there?', 0); show(() => { board(m, byCam(e), 'Cops still there?', `<div class="two"><button class="big" data-a="still:${e.key}">Yes</button><button class="big o" data-a="gone:${e.key}">No, gone</button></div>`); $('#card').dataset.sp = e.key }, 1, 12000) } }
};
E.cams = e => {
  cams = JSON.parse(N.cams()); if (nearCam && !cams.some(s => s.key === nearCam.key)) { nearCam = null; trip() } chart(); if ($('.sheet [data-cams]')) sheet('spots', 1);
  // the sign I just sent: its card also says whether the place was saved
  const l = Object.values(sent).pop(); if (e.m && l && l.m[0] === e.m) { l.note = e.saved ? e.new ? '. Place saved' : '. Place was already saved' : sharing() ? '. Not saved, BRC is still finding where you are' : '. Not saved, your location is off'; if (cur === l.id) drawSent(l, 1) }
  if (e.from) { toast(`${e.from} shared ${e.n} saved ${e.n > 1 ? 'places' : 'place'}`); say(`${e.from} shared saved cameras.`, 0) }
};
M.nocam = (r, o) => toast(`${r.n} says: ${camSign(o.m)[3].toLowerCase()} not there any more`);
SH.spot = () => { const s = cams.find(s => s.key === S.spot); if (!s) return ''; const m = camSign(s.m); return `<div class="bar"><div class="priv" style="flex:1"><span style="font-size:42px;display:flex" class="bigs">${sign(m)}</span><div><h2>${m[3]}${here ? ', ' + gapTo(s).replace(/(\d) /, '$1&nbsp;') : ''}</h2></div></div>${X}</div><p class="note">${byCam(s)}. ${leftOf(s)}</p><button class="big plain" data-a="gone:${esc(s.key)}">Not there any more</button>` };
SH.spots = () => { const l = here ? [...cams].sort((a, b) => metres(here, a) - metres(here, b)) : cams; return `<div class="bar" data-cams><h2>Saved places</h2>${X}</div>${l.length ? `${S.v === 'ride' && up().length ? `<button class="big yel" data-a="camShare">${ic('share')}Share with this group</button>` : ''}<div>${l.slice(0, 100).map(s => `<div class="row">${sign(camSign(s.m))}<span class="g"><b>${camSign(s.m)[3]}${here ? ', ' + dist(metres(here, s) / 1000) : ''}</b><small>${byCam(s)}</small></span><button class="ib" data-a="drop:${esc(s.key)}" aria-label="Remove">${ic('delete')}</button></div>`).join('')}</div>${l.length > 100 ? `<p class="note">The nearest 100 of ${l.length}.</p>` : ''}<p class="note">Cameras stay until someone removes them. Cops disappear after 2 hours. BRC warns you only on the same road, in the same direction.</p>` : '<p class="note">Nothing saved yet. Tap Speed camera or Cops while riding, or say “Hey buddy, speed camera”. BRC remembers the place for your whole group.</p>'}` };
A.spot = k => { if (!cams.some(s => s.key === k)) return; closeCard(); S.spot = k; sheet('spot') };
A.still = k => { N.camStill(k); closeCard(); toast('Thanks. Other riders will still be warned') };
A.gone = k => { closeSheet(); closeCard(); N.camGone(k); toast('Removed. Nobody will be warned here now') }; A.drop = k => N.camGone(k);
A.camShare = () => { N.camShare(); closeSheet(); toast('Your saved places are on their way to your group') };
const wipe1 = A.wipe; A.wipe = () => { if ($('[data-a=wipe]').dataset.sure) N.camWipe(); wipe1() };

// starting and ending
const go2 = go; go = v => { if (v !== 'ride' && gl) endMap(); if (v !== 'ride') { nearCam = null; meet = null; atMeet = false; lineWas = '' } if (v === 'home') { here = null; facing = null; track = [] } go2(v); if (v === 'ride') refresh(1) };
const tick2 = realTick; realTick = () => { tick2(); if (beat % 5 === 0) refresh() };

// "Far behind": BRC notices by itself when somebody lost the group. Every phone works it out alone. The rules, in order:
// - Each phone counts the metres it rides and sends them along with its place. Riders who were side by side and are now 1300 metres apart on that count are
//   1300 metres apart by road. That stays right on a hill road, where 2 kilometres of bends fit into 200 metres, and after a stretch without signal.
// - If two riders are further apart on the map than on the count, they are on different roads.
// - Riders within the limit of each other belong together. The biggest bunch is the group. Whoever is not in it got separated: behind, ahead, or away on another road.
// - Only riders who rode side by side with the group count. Friends who are still on their way to the start do not.
// - The gap must last, and must not be closing: at a red light or after a photo they usually catch up by themselves.
// - One message when it happens, one more when it is three times as far, and one when they are back.
const farRule = () => {
  const st = new Map(), side = new Map(); let frames = 0;
  // people: everybody whose place is fresh, also me: { id, p: { la, lo, sp, br, od } }. Returns what to tell: { how: 'behind' | 'ahead' | 'away' | 'back', who: [ids], m: metres, n: 1 or 2, still }
  const rule = (people, limit, now) => {
    const out = [], S = p => st.get(p.id), X = p => p.p.od - S(p).off, G = new Map(), key = (a, b) => a.id + ' ' + b.id;
    for (const p of people) {
      if (!st.has(p.id)) st.set(p.id, { off: 0, f: ++frames, od: 0 }); const s = S(p);
      if (p.p.od < s.od - 50) { s.f = ++frames; s.off = 0 } s.od = p.p.od; // that phone started counting again
      if (now - (s.seen || 0) > 25000) { s.since = 0; s.near = 0 } s.seen = now; if (!(p.p.sp < .8)) s.moved = now; s.moved ||= now
    }
    rule.road.clear(); if (people.length < 2) return out;
    // side by side: close, and in the same direction or both standing. Then the two counts are set equal, again and again, so small mistakes do not add up
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      const a = people[i], b = people[j], k = key(a, b), d = metres(a.p, b.p), ride = a.p.br >= 0 && b.p.br >= 0 && Math.cos((a.p.br - b.p.br) * RAD) > .6, stand = !(a.p.br >= 0) && !(b.p.br >= 0) && d < 60;
      // seconds side by side. In tight bends two neighbours point in different directions half of the time: that takes a second off, but does not start it over
      const c0 = k + '?', was = side.get(c0) || [0, now], dt = Math.min(5000, now - was[1]), on = d < 120 && ride || stand; if (d >= 150) side.delete(c0); else side.set(c0, [Math.max(0, Math.min(30000, was[0] + (on ? dt : -dt / 2))), now]);
      if (!(d < 150 && ride) && !stand) { side.delete(k + '!'); continue } const long = d < 120 && (side.get(c0)?.[0] || 0) >= 20000;
      const lead = ride ? d * Math.cos((towards(a.p, b.p) - a.p.br) * RAD) : 0, off = X(b) - X(a) - lead, A = S(a), B = S(b);
      if (A.f !== B.f) { if (long) { const f = B.f; for (const s of st.values()) if (s.f === f) { s.off += off; s.f = A.f } } }
      else if (Math.abs(off) < 100) { if (ride) { A.off -= off * .2; B.off += off * .2 } }
      // the count says far apart, the map says side by side: true when somebody rode back to fetch a friend, but not on two bends above each other
      else if (d < 50 && Math.abs(a.p.sp - b.p.sp) < 3) { const c = k + '!'; if (!side.has(c)) side.set(c, now); if (now - side.get(c) < 30000) continue; side.delete(c); const n = p => people.filter(o => metres(o.p, p.p) < 300).length; n(b) > n(a) ? A.off -= off : B.off += off }
      else side.delete(k + '!')
    }
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) { const a = people[i], b = people[j], d = metres(a.p, b.p), g = S(a).f === S(b).f ? X(b) - X(a) : 0, same = Math.abs(g) >= d * .94 - 150, m = same ? Math.max(d, Math.abs(g)) : d, s = same && Math.abs(g) > 40 ? Math.sign(g) : 0, know = same && S(a).f === S(b).f; rule.road.set(key(a, b), know ? g : null); rule.road.set(key(b, a), know ? -g : null); G.set(key(a, b), [m, s]); G.set(key(b, a), [m, -s]) }
    if (!limit) return out;
    // bunches: whoever was already reported must come closer than the limit to count as back
    const bunch = new Map(people.map(p => [p.id, p.id])), root = i => { while (bunch.get(i) !== i) i = bunch.get(i); return i };
    for (const a of people) for (const b of people) if (a !== b && G.get(key(a, b))[0] <= limit * (S(a).told || S(b).told ? .7 : 1)) bunch.set(root(a.id), root(b.id));
    const sets = {}; for (const p of people) (sets[root(p.id)] ||= []).push(p); const all = Object.values(sets);
    const near = (A, B) => { let best = [Infinity, 0]; for (const a of A) for (const b of B) if (S(a).f === S(b).f) { const g = G.get(key(a, b)); if (g[0] < best[0]) best = g } return best }; // b is ahead of a: 1
    const main = all.reduce((A, B) => B.length > A.length || B.length === A.length && near(A, B)[1] > 0 ? B : A);
    for (const p of main) { const s = S(p); s.since = 0; s.near ||= now }
    const back = main.filter(p => S(p).told && now - S(p).near >= 6000); if (back.length) { for (const p of back) S(p).told = 0; out.push({ how: 'back', who: back.map(p => p.id) }) }
    for (const B of all) if (B !== main) {
      const [m, s1] = near(B, main), how = s1 > 0 ? 'behind' : s1 < 0 ? 'ahead' : 'away', tell = [];
      for (const p of B) { const s = S(p); s.near = 0; if (!s.since) { s.since = now; s.past = [] } s.past.push([now, m]); while (s.past.length > 1 && now - s.past[1][0] >= 15000) s.past.shift();
        if (now - s.since < 15000 || !main.some(o => S(o).f === s.f)) continue; const closing = s.past[0][1] - m > 15 && !(now - s.since > 90000 && m > limit * 1.5);
        if (!s.told && !closing || s.told === 1 && m >= limit * 3 && now - s.at > 60000) tell.push(p) }
      if (tell.length) { for (const p of tell) { S(p).told = (S(p).told || 0) + 1; S(p).at = now } out.push({ how, who: tell.map(p => p.id), m, n: S(tell[0]).told, still: tell.every(p => now - S(p).moved > 45000) }) }
    }
    return out
  };
  rule.road = new Map(); return rule // "a b": how many metres b is ahead of a by road, or null when that is not known
};

// the messages, the card and the setting
let farOf = farRule(), farAt = 0; const FAR = () => opt.far ?? 1000, farName = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0];
const farSay = m => opt.unit === 'km' ? m < 975 ? Math.round(m / 50) * 50 + ' metres' : (m / 1000).toFixed(1).replace('.0', '') + ' kilometres' : (m / 1609).toFixed(1).replace('.0', '') + ' miles';
const farLook = () => {
  const now = Date.now(); if (S.v !== 'ride' || now - farAt < 2900) return; farAt = now; const l = S.crew.filter(r => !r.off && r.p && Number.isFinite(r.p.od) && now - r.p.t < 25000).map(r => ({ id: r.id, p: r.p }));
  if (here && Number.isFinite(here.od) && now - here.t < 25000) l.unshift({ id: '_me', p: here }); const news = farOf(l, FAR(), now); for (const r of S.crew) r.road = farOf.road.get('_me ' + r.id) ?? null; for (const e of news) farTell(e)
};
const farTell = e => {
  const me9 = e.who.includes('_me'), l = e.who.filter(i => i !== '_me').map(i => byId2(i)?.n).filter(Boolean), n = farName(l), is = l.length > 1 ? 'are' : 'is', d = farSay(e.m), k = dist(e.m / 1000); for (const i of e.who) { const r = byId2(i); if (r) r.fa = e.how !== 'back' } refresh(1);
  if (!me9 && !n || S.may) return; if (e.how === 'back') { if (card?.f?.far) closeCard(); cq = cq.filter(x => !x.f.far); const t = me9 ? 'You are back with the group' : `${n} ${is} back with the group`; say(t + '.', 0); return toast(t) }
  const rest1 = S.crew.filter(r => !e.who.includes(r.id)), them = rest1.length === 1 ? rest1[0].n : 'The group', other = { behind: 'ahead', ahead: 'behind' }[e.how], stop = e.still && !me9 && l.length === 1 && e.how !== 'ahead';
  const title = me9 ? e.how === 'away' ? 'You are far from the group' : `You are far ${e.how}` : stop ? `${n} has stopped` : e.how === 'away' ? `${n} ${is} far away` : `${n} ${is} far ${e.how}`;
  const t = !me9 && e.how === 'away' && !stop ? `${n} ${is} ${d} away. Maybe on another road.` : me9 ? title + (other ? `. ${them} is ${d} ${other}.` : `. ${d}. Check your road.`) : e.n > 1 && other ? `${n} ${is} now ${d} ${e.how}.` : `${title}, ${d} ${stop ? other ? 'behind' : 'away' : 'by road'}.`;
  beep(620, 2); say(t); if ($('.sheet')) return toast(title + ', ' + k);
  const over = me9 && other ? `${them === 'The group' ? 'The group' : them} is ${k} ${other}` : e.how === 'away' ? `${k} away, maybe on another road` : `${k} ${e.how} by road`, btn = me9 ? e.how === 'behind' ? ['send:wait', 'Wait for me'] : ['farMap', 'See the map'] : e.how === 'behind' ? ['send:regroup', 'Regroup'] : ['farMap', 'See the map'];
  show(Object.assign(() => board(['', 'crew', 'groups'], over, title, `<div class="two"><button class="big" data-a="${btn[0]}">${btn[1]}</button><button class="big o" data-a="closeCard">OK</button></div>`), { far: 1 }), .8, 20000) // a message from a rider goes before it
};
A.farMap = () => { closeCard(); grouped = true; look('map') };
const go7 = go; go = v => { if (v !== 'ride') { farOf = farRule(); farAt = 0; for (const r of S.crew) { r.fa = false; r.road = null } } go7(v) };
const farSet = () => `<div class="f" style="margin-bottom:18px"><span>Tell me when someone is this far from the group</span><div class="seg">${[[0, 'Off'], [500, dist(.5)], [1000, dist(1).replace('.0', '')], [2000, dist(2).replace('.0', '')]].map(([m, t]) => `<button data-a="far:${m}" aria-pressed="${FAR() === m}">${t}</button>`).join('')}</div><p class="note">${sharing() ? 'Measured along the road, for riders who were already with you. Nothing while they are catching up.' : 'Needs your location, so switch that on above.'}</p></div>`;
A.far = m => { opt.far = +m; store.set('opt', opt); $$('[data-a^="far:"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === 'far:' + m)); farOf = farRule() };

// "Which way did they go?": every phone remembers the road the others took. The rules, in order:
// - Two riders came apart where their two roads were last the same. Nothing is said before both have gone 90 metres on from there and are 70 metres off each other's road.
//   A rider who is only behind is still on the same road, however many bends lie between them.
// - The way most riders took is the group's way. Whoever is on the other one hears it, once for each turning, with the direction and how far back it was.
// - A stretch without signal leaves a hole in the road. Near a hole nothing is said, and the other phone fills it when it is back.
const wayRule = () => {
  const HOLE = 100, T = new Map(), last = l => l[l.length - 1], mod = a => ((a + 540) % 360) - 180, angle = (a, b) => Math.abs(mod(a - b));
  // a new place, at least 12 metres on. One that jumped to the side and back again was the GPS and not the road, so it goes when the next one comes
  const add = (id, p) => {
    let l = T.get(id); if (!l) T.set(id, l = []); let e = last(l), d = e ? metres(e, p) : 0; if (e && d < 12 || p.ac > 50) return;
    const f = l[l.length - 2]; if (f && !e.gap && d > 18 && e.m - f.m > 18 && metres(f, p) < .6 * (e.m - f.m + d)) { l.pop(); e = f; d = metres(e, p); if (d < 12) return }
    l.push({ la: p.la, lo: p.lo, m: (e?.m || 0) + d, t: p.t, gap: d > HOLE || d > 40 && p.t - e?.t > 9000 }); if (l.length > 1400) l.splice(0, 400) };
  // the place on the road l nearest to p, not further back than from metres. dir: only pieces that go roughly that way. Next to a hole it is less strict
  const near = (l, p, dir = null, cos = -.3, from = -1) => {
    let best = { d: Infinity, m: 0 }; const kx = 111320 * Math.cos(p.la * RAD);
    for (let i = l.length - 1; i > 0 && l[i].m > from; i--) { const ax = (l[i - 1].lo - p.lo) * kx, ay = (l[i - 1].la - p.la) * 111320, bx = (l[i].lo - p.lo) * kx, by = (l[i].la - p.la) * 111320, dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy;
      if (dir !== null && !l[i].gap && (dx * Math.sin(dir * RAD) + dy * Math.cos(dir * RAD)) < cos * Math.sqrt(n)) continue; const k = n ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / n)) : 0, d = Math.max(0, Math.hypot(ax + dx * k, ay + dy * k) - (l[i].gap ? Math.sqrt(n) / 2 : 0)); if (d < best.d) best = { d, m: l[i - 1].m + k * (l[i].m - l[i - 1].m) } }
    return best };
  const at = (l, m) => { if (m <= l[0].m) return l[0]; let a = 0, b = l.length - 1; if (m >= l[b].m) return l[b]; while (b - a > 1) { const c = a + b >> 1; l[c].m <= m ? a = c : b = c } const k = (m - l[a].m) / (l[b].m - l[a].m); return { la: l[a].la + (l[b].la - l[a].la) * k, lo: l[a].lo + (l[b].lo - l[a].lo) * k } };
  const dirOf = (l, a, b) => towards(at(l, a), at(l, b)), head = l => dirOf(l, last(l).m - 30, last(l).m), hole = (l, a, b) => l.some(q => q.gap && q.m > a && q.m - HOLE < b);
  // two roads that only cross are not the same road: the 90 metres before must match too
  const along = (me, l, m) => [35, 60, 90].every(b => { if (m - b < 0) return true; const p = at(l, m - b), q = near(me, p, dirOf(l, m - b - 15, m - b + 15), .3); return q.d < 28 });
  // where my road and the friend's road were last the same, or null when they still are
  const apart = (me, l) => {
    if (l.length < 4) return null; const a = near(l, last(me), head(me)); if (a.d < 70) return null; const b = near(me, last(l), head(l)); if (b.d < 70) return null; const end = last(l).m;
    for (let i = l.length - 1; i > 0 && l[i].m > end - 3000; i--) { if (l[i].gap) return null; const q = near(me, l[i], towards(l[i - 1], l[i]), .5, last(me).m - 1500); if (q.d > 20 || !along(me, l, l[i].m)) continue; const j = { p: l[i], his: l[i].m, my: q.m }; return end - j.his >= 90 && last(me).m - j.my >= 90 && !hole(me, j.my - 60, j.my + 200) && !hole(l, j.his - 60, j.his + 200) ? j : null }
    return null };
  // what the friend did there: left, right, back, keep left, keep right or straight on. Measured three times, because a wrong direction is worse than none: when they disagree it is 'other'
  const word1 = (me, l, j, a, b) => { const before = dirOf(l, j.his - 80, j.his - 30), t = mod(dirOf(l, j.his + a, j.his + b) - before), mine = dirOf(me, j.my + a, j.my + b), k = mod(dirOf(l, j.his + a, j.his + b) - mine); return Math.abs(t) > 150 ? 'back' : Math.abs(t) >= 38 ? k && Math.abs(k) < 150 && Math.sign(k) !== Math.sign(t) ? 'other' : t < 0 ? 'left' : 'right' : Math.abs(k) < 75 && Math.abs(mod(mine - before)) < 38 ? k < 0 ? 'keepleft' : 'keepright' : 'straight' };
  const word = (me, l, j) => { const w = [word1(me, l, j, 5, 60), word1(me, l, j, 20, 90), word1(me, l, j, 0, 45)], side = x => x.endsWith('left') ? 'left' : x.endsWith('right') ? 'right' : x; return w.filter(x => side(x) === side(w[0])).length > 1 && !(w.some(x => side(x) === 'left') && w.some(x => side(x) === 'right')) ? w[0] : side(w[1]) === side(w[2]) ? w[1] : 'other' };
  let told = -1e9, seen = 0, on = null;
  // friends: everybody else in the ride, { id, on: their place is fresh }. Returns { how: 'other', who, word, m, p } or { how: 'back', who } or null
  const rule = (friends, sp) => {
    const me = T.get('_me'); if (!me || me.length < 6) return null; const mine = last(me).m, off = [];
    if (on) { const l = T.get(on.id); if (l) { const q = near(l, last(me), head(me), .3); if (q.d < 25 && q.m > on.his + 30) { const who = on.who; on = null; seen = 0; return { how: 'back', who } } } if (mine - on.my > 6000) on = null }
    for (const { id } of friends) { const l = T.get(id), j = l && apart(me, l); if (j && mine - j.my < 1500) off.push({ id, j, l }) }
    if (!off.length) { seen = 0; return null }
    // the latest turning counts. Riders who came past it on my road are with me, and those who are about to reach it have not chosen yet
    const top = off.reduce((a, b) => b.j.my > a.j.my ? b : a), others = off.filter(o => top.j.my - o.j.my < 60), J = top.j.my, rest = friends.filter(f => T.get(f.id)?.length > 3 && !others.some(o => o.id === f.id)).map(f => { const l = T.get(f.id), a = near(l, last(me), head(me)), b = near(me, last(l), head(l)); return a.d < 40 || b.d < 40 && b.m > J + 40 ? 1 : f.on && b.d < 40 && b.m > J - 500 ? 1 : 0 }), same = rest.reduce((a, b) => a + b, 0);
    if (others.length <= same || J < told + 150 || !(sp > 2.2)) { seen = 0; return null } if (++seen < 2) return null;
    const w = word(me, top.l, top.j); if (angle(dirOf(me, J - 55, J - 5), dirOf(me, J + 20, J + 90)) > 150) return null; // I turned round myself
    told = J; seen = 0; on = { id: top.id, his: top.j.his, my: J, who: others.map(o => o.id) }; return { how: 'other', who: on.who, word: w, m: mine - J, p: { la: top.j.p.la, lo: top.j.p.lo } } };
  // the friend whose road goes on in front of me the furthest, and where I am on it
  const lead = friends => { const me = T.get('_me'); if (!me || me.length < 2) return null; let best = null; for (const id of friends) { const l = T.get(id); if (!l || l.length < 3) continue; const q = near(l, last(me), head(me), .3); if (q.d < 45 && (!best || last(l).m - q.m > best.go)) best = { id, l, m: q.m, go: last(l).m - q.m } } return best };
  // asked for: where the road of the group goes from here. The first real corner, not every bend
  const next = friends => { const b = lead(friends); if (!b) { const me = T.get('_me'); return on && me ? { missed: on, m: last(me).m - on.my } : null } if (b.go < 60) return { id: b.id, close: 1 };
    const { l, m } = b, end = last(l).m; for (let s = 0; m + s + 40 < end; s += 10) { if (hole(l, m + s - 60, m + s + 60)) return { id: b.id, straight: s, hole: 1 }; const t = mod(dirOf(l, m + s + 12, m + s + 55) - dirOf(l, m + s - 50, m + s - 8)); if (Math.abs(t) >= 48) { let k = s, top = Math.abs(t); while (k < s + 60 && m + k + 50 < end) { k += 10; const u = Math.abs(mod(dirOf(l, m + k + 12, m + k + 55) - dirOf(l, m + k - 50, m + k - 8))); if (u <= top) break; top = u } return { id: b.id, turn: top > 150 ? 'back' : t < 0 ? 'left' : 'right', m: k } } } return { id: b.id, straight: end - m } };
  // my own last kilometres for a phone that missed them, and theirs for me
  const give = () => { const l = T.get('_me') || [], o = []; for (let i = l.length - 1; i >= 0 && o.length < 260 && last(l).m - l[i].m < 5000; i--) if (!o.length || o[0].gap || metres(o[0], l[i]) >= 20) o.unshift(l[i]); return o.map(q => q.la.toFixed(5) + ',' + q.lo.toFixed(5)).join(';') };
  const take = (id, s) => { const n = String(s).slice(0, 9000).split(';').map(q => { const [la, lo] = q.split(',').map(Number); return { la, lo } }).filter(okPlace), l = T.get(id) || []; if (n.length < 3) return;
    if (l.length > 3 && !l.slice(-120).some(q => q.gap) && metres(last(l), last(n)) < HOLE && last(l).m > 500) return; T.set(id, []); for (const q of n) add(id, q) }; // mine is whole, so it stays
  return { add, rule, next, lead, give, take, drop: id => T.delete(id), roads: T, at }
};

// Left at a stop. The group stood together for three minutes, half of it has ridden off, and somebody has not moved at all
const stopRule = () => {
  const st = new Map(); let stop = null;
  return (people, now) => {
    for (const p of people) { let s = st.get(p.id); if (s && s.p !== p.p) s.out = metres(s.at, p.p) > 35 ? (s.out || 0) + 1 : 0; if (!s || s.out > 1 || p.p.sp > 3) st.set(p.id, s = { at: { la: p.p.la, lo: p.p.lo }, since: now }); s.now = now; s.p = p.p }
    // who stands together, and since when
    const still = people.filter(p => now - st.get(p.id).since >= 180000), mid = still.map(a => [a, still.filter(b => metres(a.p, b.p) < 150)]).sort((a, b) => b[1].length - a[1].length)[0], bunch = mid?.[1] || [];
    if (bunch.length > 1 && (!stop || stop.told || bunch.length >= stop.who.length || now - stop.at > 1800000 || bunch.some(p => metres(p.p, stop.p) > 300))) { if (!stop || !stop.told || metres(mid[0].p, stop.p) > 300 || bunch.length > 1 && stop.who.every(i => bunch.some(p => p.id === i))) stop = { who: bunch.map(p => p.id), p: { ...mid[0].p }, at: now, told: false, since: 0 } }
    const here1 = still.length > 1 && stop && !stop.told && still.length === people.length; if (!stop || stop.told) return { all: false };
    const l = stop.who.map(i => people.find(p => p.id === i)).filter(Boolean), gone = l.filter(p => metres(p.p, stop.p) > 300), left = l.filter(p => { const s = st.get(p.id); return s.since <= stop.at && metres(p.p, stop.p) < 160 });
    if (!gone.length || !left.length || gone.length < stop.who.length / 2) { stop.since = 0; return { all: here1 } }
    if (!(stop.since ||= now) || now - stop.since < 10000) return { all: false }; stop.told = true; return { all: false, left: left.map(p => p.id), gone: gone.map(p => p.id), m: Math.min(...gone.map(p => metres(p.p, stop.p))) }
  }
};

// the messages, the line on the map, and the answer to "which way?"
let wayOf = wayRule(), stopOf = stopRule(), wayAt = 0, turnAt = null, allStill = false; opt.way ??= true;
const WAY = { left: 'turned left', right: 'turned right', back: 'turned back', keepleft: 'kept left', keepright: 'kept right', straight: 'rode straight on', other: 'took another road' }, WSIGN = { left: 'turn_left', keepleft: 'turn_left', right: 'turn_right', keepright: 'turn_right', back: 'u_turn_left' };
const waySign = w => ['', 'crew', WSIGN[w] || 'groups'], wayWho = l => l.length > 1 ? 'The group' : byId2(l[0])?.n || 'The group';
const wayLook = () => {
  const now = Date.now(); if (S.v !== 'ride' || now - wayAt < 2900) return; wayAt = now; const fresh = r => !r.off && r.p && now - r.p.t < 25000;
  const l = S.crew.filter(fresh).map(r => ({ id: r.id, p: r.p })); if (here && now - here.t < 25000) l.unshift({ id: '_me', p: here }); const x = stopOf(l, now), was = allStill; allStill = x.all && l.length === up().length + 1; if (was !== allStill) trip();
  if (!opt.way) return; if (x.left) stopTell(x); const e = here && wayOf.rule(S.crew.map(r => ({ id: r.id, on: fresh(r) })), here.sp); if (e) wayTell(e)
};
const wayTell = e => {
  const n = wayWho(e.who); if (e.how === 'back') { turnAt = null; if (card?.f?.way) closeCard(); cq = cq.filter(x => !x.f.way); refresh(1); if (S.may) return; const t = `You are on ${n === 'The group' ? 'the group' : n}’s road again`; say(t + '.', 0); return toast(t) }
  turnAt = { ...e.p, w: e.word }; refresh(1); if (S.may) return; const t = `${n} ${WAY[e.word]}`; beep(620, 2); say(`${t}, ${farSay(e.m)} back. You are on another road.`); if ($('.sheet')) return toast(`${t}, ${dist(e.m / 1000)} back`);
  show(Object.assign(() => board(waySign(e.word), `${dist(e.m / 1000)} back. You are on another road`, t, `<div class="two"><button class="big" data-a="farMap">See the map</button><button class="big o" data-a="closeCard">OK</button></div>`), { way: 1 }), 1.2, 20000)
};
const stopTell = x => {
  if (S.may) return; const mine = x.left.includes('_me'), l = x.left.filter(i => i !== '_me').map(i => byId2(i)?.n).filter(Boolean), n = farName(l), d = farSay(x.m), t = mine ? 'Your group has left' : `${n} ${l.length > 1 ? 'are' : 'is'} still at the stop`; if (!mine && !n) return;
  beep(620, 2); say(mine ? `Your group has ridden off. They are ${d} away.` : `${t}, ${d} back.`); if ($('.sheet')) return toast(t);
  show(() => board(['', 'crew', 'groups'], mine ? `They are ${dist(x.m / 1000)} away` : `${dist(x.m / 1000)} back`, t, `<div class="two"><button class="big" data-a="send:${mine ? 'wait' : 'regroup'}">${mine ? 'Wait for me' : 'Regroup'}</button><button class="big o" data-a="closeCard">OK</button></div>`), 1.2, 20000)
};
// "Hey buddy, which way?": where the others went from here
A.whichWay = () => {
  closeSheet(); const l = S.crew.filter(r => r.p || r.track?.length).map(r => r.id), x = sharing() && here ? wayOf.next(l) : null, many = l.length > 1, who = x?.id ? S.crew.filter(r => r.id === x.id || (r.road || 0) > 60).map(r => r.id) : [], n = who.length > 1 && many ? 'The group' : byId2(x?.id)?.n || 'The group'; let t, over = 'The way your group took', title, w = '';
  if (!x) t = !sharing() || !here ? 'I need your location for that.' : !l.length ? 'I can’t see the others. Their location is off.' : 'Nobody rode in front of you here.';
  else if (x.missed) { const m = x.missed; w = m.word; title = `${wayWho(m.who)} ${WAY[m.word]}`; over = `${dist(x.m / 1000)} back`; t = `${title}, ${farSay(x.m)} behind you.` }
  else if (x.close) t = `${n} is right in front of you.`;
  else if (x.turn) { w = x.turn; const far1 = x.m >= 40; title = w === 'back' ? `Turned back after ${dist(x.m / 1000)}` : far1 ? `${w === 'left' ? 'Left' : 'Right'} in ${dist(x.m / 1000)}` : `${w === 'left' ? 'Left' : 'Right'} here`; t = w === 'back' ? `${n} turned back after ${farSay(x.m)}.` : far1 ? `Straight on for ${farSay(x.m)}, then ${w}.` : `${n} went ${w} here.` }
  else t = x.straight < 60 ? 'I lost their road here.' : x.hole ? `Straight on for ${farSay(x.straight)}. After that I don’t know.` : `Straight on. ${n} did not turn for the next ${farSay(x.straight)}.`;
  say(t); show(Object.assign(() => board(waySign(w), over, title || t.replace(/\.$/, ''), `<div class="two"><button class="big" data-a="farMap">See the map</button><button class="big o" data-a="closeCard">OK</button></div>`), { way: 1 }), 1.2, 12000)
};
MORE1.unshift(['way', 'turn_right', 'which way', 'Tells you where your group turned']);
// the road of whoever rides in front, as a line on the map
const wayLine = () => {
  if (!gl || S.v !== 'ride' || S.view !== 'map') return; const b = opt.way && here ? wayOf.lead(S.crew.filter(r => r.p).map(r => r.id)) : null, on = turnAt && wayOf.roads.get(S.crew.find(r => wayOf.roads.has(r.id) && metres(wayOf.roads.get(r.id).reduce((a, q) => metres(q, turnAt) < metres(a, turnAt) ? q : a), turnAt) < 40)?.id), l = b?.go > 40 ? [wayOf.at(b.l, b.m), ...b.l.filter(q => q.m > b.m)] : on ? on.filter(q => q.m > on.at(-1).m - 4000) : [];
  const data = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: l.length > 1 ? l.map(q => [q.lo, q.la]) : [] } };
  try { const s = gl.getSource('way'); if (s) return s.setData(data); if (!gl.isStyleLoaded()) return; const top = gl.getStyle().layers.find(q => q.type === 'symbol')?.id, look1 = { 'line-cap': 'round', 'line-join': 'round' }; gl.addSource('way', { type: 'geojson', data }); gl.addLayer({ id: 'way1', type: 'line', source: 'way', layout: look1, paint: { 'line-color': '#05080b', 'line-width': 9, 'line-opacity': .7 } }, top); gl.addLayer({ id: 'way2', type: 'line', source: 'way', layout: look1, paint: { 'line-color': '#ffd23c', 'line-width': 5 } }, top) } catch {}
};
const chart5 = chart; chart = j => { chart5(j); wayLine() };
// every phone keeps its own road whole. After a stretch without signal the others get the piece they missed
const E_here = E.here; E.here = e => { E_here(e); if (here) { wayOf.add('_me', here); wayLook() } };
const M_pos = M.pos; M.pos = (r, o) => { M_pos(r, o); if (r.p) wayOf.add(r.id, { ...r.p, ac: o.ac }); wayLook() };
const path1 = id => { const l = sharing() && here ? wayOf.give() : ''; if (l.includes(';')) tell1(id, { k: 'path', soft: true, l }) }; M.path = (r, o) => wayOf.take(r.id, o.l); M.askpath = r => path1(r.id);
const E_up = E.up; E.up = e => { E_up(e); path1(e.id) }; const E_gone = E.gone; E.gone = e => { wayOf.drop(e.id); E_gone(e) }; const M_nopos = M.nopos; M.nopos = r => { wayOf.drop(r.id); M_nopos(r) };
if (JSON.parse(N.state()).active) setTimeout(() => tell1('', { k: 'askpath', soft: true }), 1500); // BRC was closed and opened during a ride
const go8 = go; go = v => { if (v !== 'ride') { wayOf = wayRule(); stopOf = stopRule(); turnAt = null; allStill = false } go8(v) };
const wayRow = () => `<button class="row" role="switch" aria-checked="${!!opt.way}" data-a="tog:way"><span class="g"><b>Missed turns and stops</b><small>${sharing() ? 'Tells you when the group turned off, or somebody is still at the stop' : 'Needs your location, so switch that on above'}</small></span><span class="sw"></span></button>`;

// "Ready to go?": a head count before the group rides off. One rider asks, everybody answers with a tap, with "Hey buddy, ready to go", or by riding off.
// Phones with an older BRC show it as an ordinary sign with an OK button, and that counts too.
let rd = null, rdMe = null; const rdOut = () => S.crew.filter(r => rd.e.got[r.id] !== 'ok');
const rdDraw = (e, still) => { const l = S.crew, w = l.filter(r => e.got[r.id] !== 'ok'), off = w.filter(r => r.off), on = w.filter(r => !r.off), t = !w.length ? 'Everyone is ready' : `${l.length - w.length + 1} of ${l.length + 1} ready`;
  board(e.m, !w.length ? 'Have a good ride' : [on.length ? 'Waiting for ' + farName(on.map(r => esc(r.n))) : '', off.length ? 'No signal from ' + farName(off.map(r => esc(r.n))) : ''].filter(Boolean).join('. '), t, `<div class="acks">${l.map(r => `<span>${ini(r.n, r.c)}${l.length > 3 ? '' : esc(r.n)}${ic(e.got[r.id] === 'ok' ? 'thumb_up' : r.off ? 'wifi_off' : e.got[r.id] === 'no' ? 'front_hand' : 'more_horiz')}</span>`).join('')}</div><div class="two"><button class="big" data-a="closeCard">Done</button><button class="big o" data-a="undo:${e.id}">Cancel it</button></div>`, still) };
const rdCheck = () => { if (!rd || S.v !== 'ride') return; const w = rdOut(), on = w.filter(r => !r.off); if (cur === rd.e.id) rdDraw(rd.e, 1); if (on.length) return; const e = rd.e; clearInterval(rd.t); rd = null; trip(); if (!w.length) { beep(880, 2); say('Everyone is ready.'); tell1('', { k: 'allready', say: 'Everyone is ready.' }); if (cur !== e.id) toast('Everyone is ready') } else { say(`Everyone else is ready. No signal from ${farName(w.map(r => r.n))}.`) } if (cur === e.id) { clearTimeout(ct); ct = setTimeout(() => { if (cur === e.id) closeCard() }, w.length ? 9000 : 5000) } };
const send5 = send; send = A.send = id => {
  if (id !== 'ready') return send5(id); if (!S.crew.length) { closeSheet(); return toast('Nobody else is here yet') } if (rd) clearInterval(rd.t); rdMe = null; const e = out1('ready', find('ready')); clearTimeout(ct); ct = setTimeout(() => { if (cur === e.id) closeCard() }, 180000); say('Asking your group.');
  rd = { e, n: 0, t: setInterval(() => { if (!rd || rd.e !== e || S.v !== 'ride') return clearInterval(rd?.t); const w = rdOut().filter(r => !r.off); if (++rd.n > 6) { clearInterval(rd.t); rd = null; return trip() } if ((rd.n === 1 || rd.n === 3) && w.length) say(`Still waiting for ${farName(w.map(r => r.n))}.`) }, 28000) }; trip(); rdCheck()
};
// the question on the other phones. Asked once more after half a minute, unless you answered or rode off
const rdAsk = (r, id) => { rdMe = { r, id, at: Date.now() }; const q = rdMe; later(() => { if (rdMe !== q || S.v !== 'ride' || here?.sp > 4) return; beep(1040, 2); say(`${r.n} asks. Ready to go?`) }, 30000) };
const rdSay = () => { const q = rdMe; if (!q || Date.now() - q.at > 200000 || !S.crew.includes(q.r)) return false; A.re('ok', q.r.id, q.id, 'ready'); say(q.r.n + ' knows you are ready.'); return true };
const re5 = A.re; A.re = (v, id, i, m) => { re5(v, id, i, m); if (m === 'ready') { if (v === 'ok') rdMe = null; toast(byId(id)?.n + (v === 'ok' ? ' knows you’re ready' : ' knows you need a moment')) } };
const Mre5 = M.re; M.re = (r, o) => { const x = sent[o.to]; if (x?.m[0] !== 'ready') return Mre5(r, o); const was = x.got[r.id]; x.got[r.id] = o.v === 'ok' ? 'ok' : 'no'; if (x.to) { if (cur === x.id) drawSent(x, 1); return say(`${r.n} is ${o.v === 'ok' ? '' : 'not '}ready${o.v === 'ok' ? '' : ' yet'}.`) } if (o.v !== 'ok') { if (was !== 'no') say(r.n + ' needs a moment.'); toast(r.n + ' needs a moment') } if (rd?.e === x) rdCheck(); else if (cur === x.id) rdDraw(x, 1) };
M.allready = r => { if (S.v !== 'ride') return; rdMe = null; if ($('#card [data-a*=":ready"]')) closeCard(); say('Everyone is ready.'); toast('Everyone is ready') };
const Mun5 = M.undo; M.undo = (r, o) => { if (rdMe && rdMe.r === r && rdMe.id === String(o.to).replace(/\W/g, '')) rdMe = null; Mun5(r, o) };
const un5 = A.undo; A.undo = id => { if (rd?.e.id === id) { clearInterval(rd.t); rd = null; trip() } un5(id) };
// whoever rides off is ready, also without an answer
const Mp5 = M.pos; M.pos = (r, o) => { Mp5(r, o); if (!rd || rd.e.got[r.id] === 'ok') return; r.mv = r.p?.sp > 4 ? (r.mv || 0) + 1 : 0; if (r.mv > 1) { rd.e.got[r.id] = 'ok'; rdCheck() } };
const Eg5 = E.gone; E.gone = e => { Eg5(e); rdCheck() }; const Ed5 = E.down; E.down = e => { Ed5(e); later(rdCheck, 9000) };
const go9 = go; go = v => { if (v !== 'ride') { if (rd) clearInterval(rd.t); rd = null; rdMe = null } go9(v) };
const ear5 = E.ear; E.ear = e => { if (S.v !== 'ride' || e.what !== 'way' && e.what !== 'ready') return ear5(e); clearTimeout(earT); $('#ear').innerHTML = ''; if (e.what === 'way') return A.whichWay(); if (!rdSay()) { closeSheet(); send('ready') } };

// The ride card: a picture of your ride, made on this phone and sent nowhere. The first and last 500 metres of the road are left out, so nobody sees where you live.
// There is no top speed on it, on purpose.
const rcDist = m => opt.unit === 'km' ? [m < 99500 ? (m / 1000).toFixed(1) : String(Math.round(m / 1000)), 'km'] : [(m / 1609.34).toFixed(1), 'miles'], rcTime = ms => { const m = Math.max(1, Math.round(ms / 60000)), h = m / 60 | 0; return h ? `${h} h ${two(m % 60)}` : `${m} min` };
let rcRide = null, rcPic = '';
// the road without its ends, in metres around its middle, thin and smooth. null when the ride was too short to hide them
const rcRoad = pts => {
  if (pts.length < 4) return null; const p0 = pts[0], kx = 111320 * Math.cos(p0[0] * RAD), l = pts.map(p => [(p[1] - p0[1]) * kx, (p0[0] - p[0]) * 111320]), c = [0]; for (let i = 1; i < l.length; i++) c.push(c[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const all1 = c.at(-1); if (all1 < 2000) return null;
  const from = l[0], to = l.at(-1), out = p => Math.hypot(p[0] - from[0], p[1] - from[1]) > 500 && Math.hypot(p[0] - to[0], p[1] - to[1]) > 500, parts = []; let now1 = null; // also where the road comes past home again in the middle of the ride
  for (let i = 0; i < l.length; i++) if (c[i] > 500 && c[i] < all1 - 500 && out(l[i])) (now1 ||= (parts.push([]), parts.at(-1))).push(l[i]); else now1 = null; const good = parts.filter(p => p.length > 1); return good.length ? good : null
};
const rcCut = (x, X, Y, W, H, k) => { x.beginPath(); x.moveTo(X + k, Y); x.lineTo(X + W, Y); x.lineTo(X + W, Y + H - k); x.lineTo(X + W - k, Y + H); x.lineTo(X, Y + H); x.lineTo(X, Y + k); x.closePath() };
const rcImg = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')) });
const rcDraw = async d => {
  const W = 1080, H = 1350, c = document.createElement('canvas'), x = c.getContext('2d'), F = (w, s, f = 'Overpass') => x.font = `${w} ${s}px ${f}, sans-serif`; c.width = W; c.height = H; try { await Promise.all(['800 80px Overpass', '600 30px Overpass', '400 40px Michroma'].map(f => document.fonts.load(f))) } catch {}
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#101c25'); g.addColorStop(.55, '#080f15'); g.addColorStop(1, '#05080b'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic';
  // head
  x.fillStyle = '#8fd0ff'; F(400, 25, 'Michroma'); x.fillText('BIKE RADIO CHANNEL', 72, 112); x.fillStyle = '#a3b3be'; F(600, 30); x.textAlign = 'right'; x.fillText(d.date, W - 72, 112); x.textAlign = 'left'; x.fillStyle = '#f7bf16'; x.fillRect(72, 142, 92, 6);
  let s = 84; do F(800, s); while (x.measureText(d.name).width > W - 144 && (s -= 4) > 40); x.fillStyle = '#fff'; x.fillText(d.name, 72, 240, W - 144);
  // the road
  const X = 72, Y = 290, w = W - 144, h = 560; rcCut(x, X, Y, w, h, 34); x.fillStyle = '#0d1821'; x.fill(); x.save(); x.clip(); x.strokeStyle = '#ffffff0b'; x.lineWidth = 2; x.beginPath(); for (let i = X + 58; i < X + w; i += 72) { x.moveTo(i, Y); x.lineTo(i, Y + h) } for (let i = Y + 64; i < Y + h; i += 72) { x.moveTo(X, i); x.lineTo(X + w, i) } x.stroke();
  if (d.road) { const a = d.road.flat(), x0 = Math.min(...a.map(p => p[0])), x1 = Math.max(...a.map(p => p[0])), y0 = Math.min(...a.map(p => p[1])), y1 = Math.max(...a.map(p => p[1])), k = Math.min((w - 130) / Math.max(1, x1 - x0), (h - 130) / Math.max(1, y1 - y0)), at1 = p => [X + w / 2 + (p[0] - (x0 + x1) / 2) * k, Y + h / 2 + (p[1] - (y0 + y1) / 2) * k];
    x.lineJoin = x.lineCap = 'round'; for (const [col, wide, blur] of [['#1d5fa8', 24, 34], ['#8fd0ff', 9, 0]]) { x.strokeStyle = col; x.lineWidth = wide; x.shadowColor = '#3d9be8'; x.shadowBlur = blur; x.globalAlpha = blur ? .5 : 1; for (const p of d.road) { x.beginPath(); p.map(at1).forEach((q, i) => i ? x.lineTo(...q) : x.moveTo(...q)); x.stroke() } } x.shadowBlur = 0; x.globalAlpha = 1;
    for (const p of [d.road[0][0], d.road.at(-1).at(-1)]) { const q = at1(p); x.fillStyle = '#0d1821'; x.strokeStyle = '#f7bf16'; x.lineWidth = 6; x.beginPath(); x.arc(q[0], q[1], 13, 0, 7); x.fill(); x.stroke() } }
  else { x.fillStyle = '#a3b3be'; F(600, 34); x.textAlign = 'center'; x.fillText(d.m ? 'A short ride, so the road stays private' : 'Location was off, so no road is shown', X + w / 2, Y + h / 2 + 10); x.textAlign = 'left' } x.restore();
  // numbers
  const l = d.facts; let q9 = 54, wide1; do { F(400, q9, 'Michroma'); wide1 = l.map(f => Math.max(110, x.measureText(f[0]).width)) } while (wide1.reduce((a, b) => a + b, 0) + 44 * (l.length - 1) > w && --q9 > 22); const gap9 = Math.min(120, (w - wide1.reduce((a, b) => a + b, 0)) / Math.max(1, l.length - 1)); let x9 = X; // all numbers in one size
  l.forEach(([a, b], i) => { x.fillStyle = '#fff'; F(400, q9, 'Michroma'); x.fillText(a, x9, 944); x.fillStyle = '#a3b3be'; F(600, 28); x.fillText(b, x9, 990); x9 += wide1[i] + gap9 });
  // riders
  const n = d.crew.length, step = Math.min(168, w / n), r0 = Math.min(56, step * .4); for (let i = 0; i < n; i++) { const r = d.crew[i], cx = X + r0 + 4 + i * step, cy = 1108, o = AVA.read(r.v), im = o && await rcImg(AVA.svg(o, r.c, 'chip')); x.save(); x.beginPath(); x.arc(cx, cy, r0, 0, 7); x.fillStyle = '#22343f'; x.fill(); if (im) { x.clip(); x.drawImage(im, cx - r0, cy - r0, r0 * 2, r0 * 2) } x.restore(); x.strokeStyle = r.c; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, r0, 0, 7); x.stroke(); x.textAlign = 'center'; if (!im) { x.fillStyle = '#fff'; F(800, r0 * .8); x.fillText([...r.n].slice(0, 2).join(''), cx, cy + r0 * .29) } let q = 27, name = r.n; F(700, q); while (x.measureText(name).width > step - 10 && --q > 17) F(700, q); while (x.measureText(name).width > step - 10 && name.length > 3) name = name.slice(0, -2) + '…'; x.fillStyle = '#e8f0f5'; x.fillText(name, cx, cy + r0 + 42); x.textAlign = 'left' }
  x.fillStyle = '#22343f'; x.fillRect(72, 1258, w, 2); x.fillStyle = '#a3b3be'; F(600, 27); x.fillText('Made with BRC. Free and open source.', 72, 1306); return c.toDataURL('image/png')
};
const rcFacts = () => { const d = rcRide; return [...(d.m > 100 ? [rcDist(d.m)] : []), [rcTime(d.m > 100 ? d.roll : d.took), d.m > 100 ? 'riding' : 'together'], ...(d.stops ? [[String(d.stops), d.stops > 1 ? 'stops' : 'stop']] : []), [String(d.crew.length), d.crew.length > 1 ? 'riders' : 'rider']] };
const end5 = A.end; A.end = () => { let t = {}; try { t = JSON.parse(N.trip()) } catch {} rcPic = ''; rcRide = { name: S.name || 'Our ride', date: new Date(S.start || Date.now()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), crew: [{ n: me.n, c: me.c, v: me.v }, ...S.crew.map(r => ({ n: r.n, c: r.c, v: r.v }))].slice(0, 8), m: t.m || 0, roll: t.roll || 0, stops: t.stops || 0, took: Date.now() - S.start, bat: t.b0 > 0 && !t.plug && t.b0 >= t.b1 ? [t.b0, t.b1] : null, road: rcRoad(t.pts || []) }; end5(); rcDraw({ ...rcRide, facts: rcFacts() }).then(u => { rcPic = u; const i = $('#rcard'); if (i) i.innerHTML = rcShow() }).catch(e => console.error('card ' + e)) };
const rcShow = () => rcPic ? `<img src="${rcPic}" alt="Your ride card: ${esc(rcRide.name)}, ${rcFacts().map(f => f.join(' ')).join(', ')}"><div class="two"><button class="big yel" data-a="rcShare">${ic('share')}Share</button><button class="big plain" data-a="rcSave">Save picture</button></div><p class="note">Made on your phone. BRC sends it nowhere. The first and last 500 metres are left out, so nobody sees where you live. There is no top speed on it, because a ride is not a race.</p>` : '<p class="note">Drawing your ride card…</p>';
V.done = () => { const d = rcRide; if (!d) return `<div class="scroller"><h3>The story of this ride</h3>${story()}</div><div class="pad"><button class="big yel" data-a="nav:home">Done</button></div>`; return `<div class="scroller"><div class="stats">${rcFacts().map(f => `<div><b>${f[0]}</b>${f[1]}</div>`).join('')}</div><div id="rcard">${rcShow()}</div>${d.bat ? `<div class="row">${ic('battery_full')}<span class="g"><b>${d.bat[0] === d.bat[1] ? 'Battery: hardly any used' : `Battery: ${d.bat[0]}% to ${d.bat[1]}%`}</b><small>${rcTime(d.took)} with BRC, including everything else your phone did</small></span></div>` : ''}<h3>The story of this ride</h3>${story()}</div><div class="pad"><button class="big yel" data-a="nav:home">Done</button></div>` };
A.rcSave = () => { if (rcPic) N.picture(rcPic.split(',')[1], false) }; A.rcShare = () => { if (rcPic) N.picture(rcPic.split(',')[1], true) };
E.pic = e => toast(e.ok ? 'Saved in your pictures' : 'Your phone could not save the picture');

// what other apps do and riders hate. Everything here must stay true: whoever changes BRC so that a line is wrong, takes the line out and says so
const NEVER = [
  ['No account', 'You want to talk to your friends, not fill in forms. A name you make up is enough.'],
  ['No subscription, no trial, no card number', 'A crash check should not depend on who paid this month. Every part of BRC is free for everyone.'],
  ['No adverts, and no begging for stars', 'Nothing on a rider’s screen should fight for attention.'],
  ['No following you around', 'BRC uses your location only during a ride, and only your group gets it. When the ride ends, it stops.'],
  ['No public rides', 'Where a ride starts is often where you live. Nothing is posted anywhere, and the ride card leaves out both ends.'],
  ['No top speed and no ranking', 'A ride is not a race. BRC shows nobody how fast you went.'],
  ['No recordings', 'Voices go straight from phone to phone, encrypted. For “say again” your phone keeps the last 2 minutes in its memory, and then they are gone.'],
  ['No “tap here to reconnect”', 'You are wearing gloves. When the signal comes back, BRC connects again by itself.'],
  ['No ruined music', 'Talking does not make your music quieter, unless you want that. Only alarms and road warnings do. With “Music first” it also stays in full quality until you talk yourself.'],
  ['No secrets', 'All of BRC’s code is open. Anyone can read what it does, and what it does not do.']];
SH.never = () => `<div class="bar"><h2>What BRC never does</h2>${X2}</div><p class="note">Riders told other apps what they hate. This is what we left out, and why.</p><div class="never">${NEVER.map(n => `<div><b>${n[0]}</b><p>${n[1]}</p></div>`).join('')}</div><p class="note">And what BRC cannot do yet: it needs mobile internet or a shared hotspot, it is not on iPhone, and it is still a test version.</p>`;
// The rider's own intercom. BRC treats every Bluetooth unit the same, cheap or expensive: the phones carry the voices, so riders with different brands share one group.
// What differs is the buttons, so this page says what they do in a ride. BRC knows the unit by its Bluetooth name, and the rider can also pick it.
// brand, models, Bluetooth names, voice assistant (= talk, in Music first), ends a call (= closes the voice link), play and pause, how sure:
// 2 read in the maker's own guide in December 2026, 1 from a copy of a guide or a close relative, 0 no guide found
const COMS = [
  ['BluArmor', 'C10, C20, C40, C50, C60, HS1', /blu\s?armou?r|^(C10|C20|C40|C50|C60|HS1)(\b|_|\+|pro)/i, 'Press the centre button twice', 'Press the centre button once', 'Press the centre button once', 2],
  ['BluArmor', 'C30', /^C30(\b|_)/i, '', '', '', 0],
  ['Cardo', 'Packtalk Edge, Packtalk Neo', /packtalk.*(edge|neo)|^pt (edge|neo)/i, 'Tap the phone button once', 'Tap the phone button once', 'Tap > to play, press the wheel to stop', 2],
  ['Cardo', 'Packtalk, Packtalk Bold', /packtalk( bold)?$/i, 'Tap the phone button once', 'Tap any button once', 'Tap > to play, press the wheel to stop', 2],
  ['Cardo', 'Freecom 2x', /freecom ?2/i, 'Tap the phone button once', 'Press the wheel once', 'Tap > to play, press the wheel to stop', 2],
  ['Cardo', 'Freecom 4x', /freecom ?4/i, 'Tap the phone button once', 'Press the wheel once', 'Tap > to play, press the wheel to stop', 1],
  ['Cardo', 'Spirit HD', /spirit ?hd/i, 'Tap the phone and intercom button once', 'Tap the same button once', 'Tap > to play', 2],
  ['Cardo', 'Spirit', /spirit/i, 'Tap the phone and intercom button once', 'Tap the same button once', 'Tap > to play', 1],
  ['Cardo', 'Packtalk Pro and others', /packtalk|cardo/i, '', '', '', 0],
  ['Sena', '5S, 10S, 20S EVO, 30K, 50S, 60S, 60X, SPIDER ST1', /(^|sena ?)(5S|10S|20S|30K|50[SRC]|60[SX])\b|spider st1/i, 'Tap the phone button once', 'Tap the phone button once', 'Hold the jog dial or centre button for 1 second', 2],
  ['Sena', 'SF1, SF2, SF4, SPIDER RT1, PHANTOM', /\bSF[124]\b|spider rt1|phantom/i, 'Hold the centre button for 3 seconds', 'Hold the centre button for 2 seconds', 'Hold the centre button for 1 second', 2],
  ['Sena', 'R35, 3S and others', /sena|\bR35\b|\b3S\b/i, '', '', '', 0],
  ['EJEAS', 'MS8', /\bMS8\b/i, 'Hold the phone button for 1 second', 'Press the phone button once', 'Press the phone button once', 2],
  ['EJEAS', 'Q8, V6 Pro', /ejeas|vnetphone|^(Q8|V6)\b/i, 'Hold the phone button', 'Press the phone button once', 'Press the phone button once', 1],
  ['Lexin', 'B4FM', /lexin|\bLX-?B4/i, 'Press the power button twice, quickly', 'Press the power button once', 'Press the power button once', 2],
  ['Edyell', 'C5, C5S, C8 Pro', /embh|\bC5S?\b|\bC8\b|edyell(?!.*tw2)/i, 'Press the M button once, if yours has one', 'Press the power button once', 'Press the play button once', 1],
  ['Edyell', 'TW2S', /tw2s?/i, 'Press the round button twice', 'Press the round button once', 'Press the round button once', 1],
  ['Low-cost units', 'Y10', /\bYP?10\b|qinlife/i, 'Press the microphone button once', '', '', 1],
  ['Low-cost units', 'BT12', /\bBT-?12\b/i, '', 'Press the phone button once', '', 1],
  ['Others', 'Studds Link, Royal Enfield MotoWave, any other', null, '', '', '', 0]
];
const comName = () => ph().headset || '', comFound = () => { const n = comName(); return n ? COMS.findIndex(c => c[2]?.test(n)) : -1 };
// what the rider picked goes first, but only for the headset they picked it for
const com = () => { const p = store.get('com', null), n = comName(); if (p && COMS[p.i] && (p.n === n || !n)) return COMS[p.i]; const f = comFound(); return f < 0 ? null : COMS[f] };
const comTitle = c => c[0] === 'Others' ? comName() || 'Another intercom' : c[0] === 'Low-cost units' ? c[1] : c[0] + (comName() && c[2]?.test(comName()) ? '' : ' ' + c[1]);
SH.coms = () => { const c = com(), n = comName(), row = (i, t, d) => `<div class="row">${ic(i)}<span class="g"><b>${t}</b><small>${d}</small></span></div>`;
  return `<div class="bar"><h2>${c ? esc(comTitle(c)) : 'Your intercom'}</h2>${X2}</div><p>Every rider can use a different one. BRC connects the phones, so cheap and expensive intercoms ride in the same group.</p>${n ? `<p class="note">Connected now: ${esc(n)}</p>` : '<p class="note">No headset is connected. Pick yours to see its buttons.</p>'}${c ? `<div class="f">${c[3] ? row('mic', 'To talk in Music first', c[3] + ', then wait for the beep') : ''}${c[4] ? row('call', 'Closes your mic link', c[4] + '. In Hands-free, BRC opens it again by itself') : ''}${c[5] ? row('volume_up', 'Play and pause music', c[5]) : ''}</div><p class="note">${c[6] === 2 ? 'From the maker’s own guide.' : c[6] ? 'We could not check this in the maker’s own guide, so try it at home first.' : 'We have no button guide for this one yet. It works as a headset like any other. Press each button once in a ride, then share the Helmet record.'}</p>` : ''}<button class="big plain" data-a="sheet:comlist">${c ? 'Not yours? Choose another' : 'Choose your intercom'}</button>` };
SH.comlist = () => `<div class="bar"><h2>Choose your intercom</h2>${X2}</div>${[...new Set(COMS.map(c => c[0]))].map(b => `<div><h3>${b}</h3>${COMS.map((c, i) => c[0] === b ? `<button class="row" data-a="com:${i}"><span class="g"><b>${c[1]}</b></span>${ic('chevron_right')}</button>` : '').join('')}</div>`).join('')}`;
A.com = i => { store.set('com', { i: +i, n: comName() }); sheet('coms'); if (S.v === 'settings') { const b = $('[data-coms]'); if (b) b.innerHTML = comRow() } };
const comRow = () => { const c = com(); return `${ic('headset_mic')}Your intercom${c ? ': ' + esc(comTitle(c)) : ''}` };
// the first seconds of a ride: how to talk with this helmet
const comHint = () => { const c = com(); if (opt.mic === 'music' && !inCar() && comName()) later(() => { if (S.v === 'ride') toast(c && c[3] ? 'To talk: ' + c[3].charAt(0).toLowerCase() + c[3].slice(1) + ', or tap the mic' : 'To talk: tap the mic') }, 3500) };

// The rider's own avatar: a grown-up figure in riding gear, made of seven parts with five to seven choices each. It is drawn from a code of ten digits, so sending it
// to the group is only that code. Places: face, skin, beard, hair, hair colour, glasses, body, shoulders, thighs, legs
const AVA = (() => {
  const SKIN = ['#f0cdb0', '#deb08a', '#c69068', '#a8734d', '#83543a', '#5c3a2a'], HAIRC = ['#15151a', '#33241c', '#5d3d29', '#8b9096', '#5b1f2b'];
  const PARTS = [
    ['face', 'Face', ['Oval', 'Round', 'Square', 'Long', 'Heart', 'Strong']], ['hair', 'Hair', ['Shaved', 'Short', 'Side part', 'Curly', 'Long', 'Ponytail', 'Turban']],
    ['glasses', 'Glasses', ['None', 'Round', 'Square', 'Half frame', 'Aviator', 'Sport']], ['body', 'Body', ['Slim', 'Average', 'Athletic', 'Broad', 'Full', 'Curvy']],
    ['shoulders', 'Shoulders', ['Narrow', 'Slim', 'Medium', 'Wide', 'Very wide']], ['thighs', 'Thighs', ['Slim', 'Lean', 'Medium', 'Strong', 'Very strong']], ['legs', 'Legs', ['Short', 'Medium short', 'Medium', 'Medium long', 'Long']]
  ];
  const ORDER = ['face', 'skin', 'beard', 'hair', 'tint', 'glasses', 'body', 'shoulders', 'thighs', 'legs'], MAX = { face: 6, skin: 6, beard: 5, hair: 7, tint: 5, glasses: 6, body: 6, shoulders: 5, thighs: 5, legs: 5 };
  const START = { face: 0, skin: 2, beard: 0, hair: 1, tint: 0, glasses: 0, body: 1, shoulders: 2, thighs: 2, legs: 2 };
  // whatever another phone sends: ten digits, each within its choices, or nothing
  const read = s => { if (!/^\d{10}$/.test(s || '')) return null; const o = {}; for (let i = 0; i < 10; i++) { const k = ORDER[i], v = +s[i]; if (v >= MAX[k]) return null; o[k] = v } return o };
  const code = o => ORDER.map(k => o[k]).join('');

  const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const f1 = n => Math.round(n * 100) / 100, P = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`, L = (d, c, w, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  // a shape that is the same left and right of x = 120: points for the right side, from top to bottom
  const both = (...seg) => { // seg: [x, y] or [cx1, cy1, cx2, cy2, x, y], x measured from the middle
    const first = seg[0]; let r = `M${f1(120 + first[0])} ${f1(first[1])}`, back = [], px = first[0], py = first[1];
    for (const s of seg.slice(1)) { if (s.length === 2) { r += `L${f1(120 + s[0])} ${f1(s[1])}`; back.unshift(['L', px, py]) } else { r += `C${f1(120 + s[0])} ${f1(s[1])} ${f1(120 + s[2])} ${f1(s[3])} ${f1(120 + s[4])} ${f1(s[5])}`; back.unshift(['C', s[2], s[3], s[0], s[1], px, py]) } px = s[s.length - 2]; py = s[s.length - 1] }
    r += `L${f1(120 - px)} ${f1(py)}`; for (const b of back) r += b[0] === 'L' ? `L${f1(120 - b[1])} ${f1(b[2])}` : `C${f1(120 - b[1])} ${f1(b[2])} ${f1(120 - b[3])} ${f1(b[4])} ${f1(120 - b[5])} ${f1(b[6])}`;
    return r + 'z' };
  const FACE = [[22, 17.4, 6.5, 97], [24.4, 20.8, 9.5, 95], [23, 21.4, 14, 96], [20.6, 16.4, 7, 101], [23.4, 15.2, 3.6, 97], [22.6, 19.4, 9.5, 99.5]]; // cheek, jaw, chin, where the chin ends
  const skull = (k, g = 0) => { const [c, j, h, y] = FACE[k]; return both([0, 35 - g], [(c + g) * .62, 35 - g, c + g, 44 - g, c + g, 60], [c + g, 69, j + 1.5 + g, 77, j + g, 82.5], [j - 1.2 + g, y - 7.5, h + 4 + g, y + g * .8 - .6, h * .5, y + g], [h * .3, y + g + .25, h * .12, y + g + .3, 0, y + g + .3]) };
  let uid = 0;

  function head(o, col, id) {
    const s = SKIN[o.skin], dk = mix(s, '#2a0f0a', .34), lt = mix(s, '#fff4e6', .3), hc = HAIRC[o.tint], hl = mix(hc, '#dfeaf2', .2), hd = mix(hc, '#000000', .45), [c, j, h, cy] = FACE[o.face], lip = mix(s, '#8f2f33', o.skin > 3 ? .34 : .42), brow = o.tint === 3 ? '#5c6066' : mix(hc, '#000000', .15);
    let back = '', out = '', top = '';
    // hair that hangs behind the head
    if (o.hair === 4) back = P(both([0, 28], [22, 28, c + 9, 40, c + 9.5, 66], [c + 10, 92, c + 13, 118, c + 10, 150], [c + 6, 156, 12, 152, 6, 146]), hd);
    if (o.hair === 5) back = P(`M132 34C150 30 160 44 158.500 70C157 96 162 120 151 146C143 140 142 116 143.500 94C145 72 143 58 132 50z`, hd) + L(`M150 44C156 64 151 104 152 136M146 46C151 70 147 100 148 124`, hl, .9, 'opacity=".5"');
    // ears
    if (o.hair !== 4) out += [-1, 1].map(q => P(`M${120 + q * (c - 1.5)} 62C${120 + q * (c + 4.6)} 59 ${120 + q * (c + 5)} 68 ${120 + q * (c + 2.4)} 73C${120 + q * (c + 1)} 76.500 ${120 + q * (c - 2)} 76 ${120 + q * (c - 2.5)} 73z`, q < 0 ? s : dk) + L(`M${120 + q * (c + 2.6)} 64.500C${120 + q * (c + 3)} 67.500 ${120 + q * (c + 1.4)} 70 ${120 + q * (c + .6)} 72`, dk, .8, 'opacity=".7"')).join('');
    const sk = skull(o.face);
    out += `<clipPath id="${id}f"><path d="${sk}"/></clipPath>` + P(sk, s) + `<g clip-path="url(#${id}f)">` + P(`M124 30H150V104H112C126 98 134 86 134 70C134 56 131 44 124 30z`, dk, 'opacity=".3"') + `<ellipse cx="108" cy="48" rx="11" ry="8" fill="${lt}" opacity=".35"/>` +
      P(`M${120 - c} 74C${120 - j + 3} 80 ${120 - 11} 80 ${120 - 9} 88L${120 - h} 100H${120 - c}z`, dk, 'opacity=".14"') + `<ellipse cx="107.500" cy="76" rx="5.500" ry="3.200" fill="${mix(s, '#c2473f', .4)}" opacity=".25"/><ellipse cx="132.500" cy="76" rx="5.500" ry="3.200" fill="${mix(s, '#c2473f', .4)}" opacity=".22"/>`;
    // beard, under the mouth
    if (o.beard === 1 || o.beard >= 3) { const e = o.beard === 1 ? 0 : 1, d = `M${120 - c - 2} 66L${120 - c + 2.6} 68C${120 - c + 3.4} 77 ${120 - 14.5} 80.500 ${120 - 10.2} 82.500C${120 - 6} 81.200 ${120 - 3} 81 120 82.200C123 81 126 81.200 130.200 82.500C134.500 80.500 ${120 + c - 3.4} 77 ${120 + c - 2.6} 68L${120 + c + 2} 66V104H${120 - c - 2}z`; out += P(d, e ? hc : hd, `opacity="${e ? .97 : .24}"`) + (e ? P(`M124 82C140 82 142 74 142 66H150V104H118C124 98 126 90 124 82z`, '#000', 'opacity=".22"') : '') }
    out += '</g>';
    if (o.beard === 4) out += P(both([0, cy - 9], [j - 3, cy - 12], [c - 1.6, cy - 24], [j + 3.4, cy - 14, h + 8, cy + 9.5, 0, cy + 10.5]), hc) + P(`M121 ${cy - 6}C${120 + j - 2} ${cy - 8} ${120 + j + 1} ${cy - 12} ${120 + j + 1.6} ${cy - 13}C${120 + j + 1} ${cy - 1} ${120 + h + 5} ${cy + 9.5} 121 ${cy + 10.5}z`, '#000', 'opacity=".22"') + L(`M112 ${cy - 1}C114 ${cy + 4} 116 ${cy + 7} 119 ${cy + 8.5}M128 ${cy}C127 ${cy + 4} 125 ${cy + 6} 123 ${cy + 7.5}`, hl, .7, 'opacity=".35"');
    // nose
    out += L('M117.600 67C117.200 71 116.600 74 116 76.500', dk, .8, 'opacity=".35"') + L('M120.600 64V75', lt, 1.7, 'opacity=".35"') + P('M115 78.200C114.600 76.600 116 75.600 117 76.400C118.600 77.900 121.400 77.900 123 76.400C124 75.600 125.400 76.600 125 78.200C123.600 80.600 121.600 79.900 120 80.700C118.400 79.900 116.400 80.600 115 78.200z', dk, 'opacity=".55"') + L('M117.200 79.100h.7M122.100 79.100h.7', '#2a100c', 1, 'opacity=".6"');
    // mouth, with a hint of a smile
    if (o.beard === 2 || o.beard >= 3) out += P('M120 82.200C117 80.700 113 81.800 110.200 86.300C113.500 86.900 117 86 120 84.900C123 86 126.500 86.900 129.800 86.300C127 81.800 123 80.700 120 82.200z', hc) + L('M119 82.800C116 82.300 113.500 83.600 112 85.300', hl, .6, 'opacity=".4"');
    const m = o.beard === 2 || o.beard >= 3 ? 1.1 : 0;
    out += P(`M112.800 ${86 + m}C115.500 ${84.700 + m} 118 ${84.500 + m} 120 ${85.200 + m}C122 ${84.500 + m} 124.500 ${84.700 + m} 127.200 ${86 + m}C124 ${87 + m} 116 ${87 + m} 112.800 ${86 + m}z`, mix(lip, '#2a0f0a', .22)) + P(`M113.600 ${86.400 + m}C116 ${90.300 + m} 124 ${90.300 + m} 126.400 ${86.400 + m}C123 ${87.200 + m} 117 ${87.200 + m} 113.600 ${86.400 + m}z`, lip) + L(`M112.400 ${85.900 + m}C116 ${87 + m} 124 ${87 + m} 127.600 ${85.900 + m}`, '#3a1512', .7, 'opacity=".75"') + L(`M117 ${88.600 + m}h5`, lt, .8, 'opacity=".4"');
    // eyes and brows
    for (const q of [-1, 1]) { const T = `transform="translate(${120 + q * 10.2} 66) scale(${q} 1)"`, a = 'M-5.300 1C-3.500 -2.300 2 -3.600 5.600 -.4C3.600 2.200 -2.500 3 -5.300 1z';
      out += `<g ${T}>` + `<ellipse cx="0" cy="-1" rx="7.500" ry="5" fill="${dk}" opacity=".16"/>` + `<clipPath id="${id}e${q}"><path d="${a}"/></clipPath>` + P(a, '#eef1f2') + `<g clip-path="url(#${id}e${q})"><circle cx=".2" cy="-.3" r="2.900" fill="#3b2418"/><circle cx=".2" cy="-.3" r="1.400" fill="#0d0705"/><circle cx="${-q * .8 + .2}" cy="-1.400" r=".75" fill="#fff"/>` + L('M-5.300 -.2C-3.500 -3 2 -4 5.600 -1', '#000', 1.6, 'opacity=".28"') + '</g>' + L('M-5.500 .9C-3.500 -2.500 2 -3.800 5.900 -.6', '#140b09', 1.15) + L('M-4.600 -3.300C-2 -5.400 2.500 -5.600 5.400 -3.300', dk, .7, 'opacity=".6"') + L('M-3.500 2.500C-.5 3.400 2.500 2.900 4.400 1.300', dk, .6, 'opacity=".5"') +
        P('M-6.400 -6C-3.500 -8.900 2.500 -9.900 7.600 -7.200C3 -8 -2 -7.200 -6 -4.300C-6.600 -4.700 -6.700 -5.400 -6.400 -6z', brow) + '</g>' }
    // hair in front
    const line = `C${120 + c - 1} 56 ${120 + c - 3} 51 ${120 + 16} 47`, H = {
      0: () => P(`M${120 - c - .4} 62C${120 - c - .8} 44 ${120 - 15} 34 120 34C${120 + 15} 34 ${120 + c + .8} 44 ${120 + c + .4} 62${line}C130 45.500 110 45.500 104 47C${120 - c + 3} 51 ${120 - c + 1} 56 ${120 - c - .4} 62z`, hc, 'opacity=".5"'),
      1: () => P(`M${120 - c - .8} 66C${120 - c - 2.2} 44 ${120 - 17} 30 120 29.500C${120 + 17} 30 ${120 + c + 2.2} 44 ${120 + c + .8} 66C${120 + c - .6} 60 ${120 + c - 2} 55 ${120 + 17} 50C132 47 128 48.500 124 46.500C120 48.500 116 46 111 48C108 47 105 48.500 ${120 - 17} 50C${120 - c + 2} 55 ${120 - c + .6} 60 ${120 - c - .8} 66z`, hc) + P(`M126 30C${120 + 18} 33 ${120 + c + 2.2} 46 ${120 + c + .8} 66C${120 + c - .6} 60 ${120 + c - 2} 55 ${120 + 17} 50C138 42 133 35 126 30z`, '#000', 'opacity=".25"') + L('M108 45C109 40 112 36 117 33.500M115 44.500C116 40 119 36.500 124 34.500M124 44C126 40 128 38 131 37', hl, 1, 'opacity=".45"'),
      2: () => P(`M${120 - c - 1} 66C${120 - c - 3} 46 103 31 111 28.500C126 24 ${120 + c + 1} 32 ${120 + c + 2.4} 48C${120 + c + 2.6} 56 ${120 + c + 1.4} 62 ${120 + c + .8} 66C${120 + c - .4} 60 ${120 + c - 1.5} 56 138 51C128 50.500 116 47 108.500 41C107 46 103 50 ${120 - c + 2} 54C${120 - c + .8} 58 ${120 - c - .2} 62 ${120 - c - 1} 66z`, hc) + L('M109 40.500C116 34 128 32.500 137 38M110.500 42.500C119 38 130 38 139 44M108.500 40C106.500 36 107 32 111 29.500', hl, 1, 'opacity=".5"') + P(`M134 33C${120 + c + 2} 38 ${120 + c + 2.6} 52 ${120 + c + .8} 66C${120 + c - .4} 60 ${120 + c - 1.5} 56 138 51C141 45 139 38 134 33z`, '#000', 'opacity=".22"'),
      3: () => { const p = [[-c - .5, 57, 5], [-c - 1.6, 49, 6], [-19.500, 41, 6.500], [-12.500, 34.500, 7], [-4, 31.500, 7], [5, 31.500, 7], [13, 35, 7], [20, 41.500, 6.500], [c + 1.6, 49.500, 6], [c + .5, 57, 5], [-14, 43, 6], [-6, 40.500, 6.500], [3, 40.500, 6.500], [11.500, 42.500, 6], [17.500, 48, 5]]; return p.map(([x, y, r]) => `<circle cx="${f1(120 + x)}" cy="${y}" r="${r}" fill="${x > 9 ? mix(hc, '#000000', .25) : hc}"/>`).join('') + p.map(([x, y, r]) => L(`M${f1(120 + x - r * .55)} ${f1(y - r * .1)}a${r * .55} ${r * .55} 0 0 1 ${r * .9} ${-r * .35}`, hl, .9, 'opacity=".45"')).join('') },
      4: () => [-1, 1].map(q => P(`M120 28.500C${120 + q * 19} 27.500 ${120 + q * (c + 8)} 40 ${120 + q * (c + 8.5)} 64C${120 + q * (c + 9)} 92 ${120 + q * (c + 12)} 118 ${120 + q * (c + 8)} 146C${120 + q * (c + 1)} 142 ${120 + q * (c - 3)} 122 ${120 + q * (c - .5)} 98C${120 + q * (c + 1.5)} 80 ${120 + q * (c - 1)} 58 ${120 + q * 4} 41C${120 + q * 1.5} 38 120 34 120 28.500z`, q > 0 ? mix(hc, '#000000', .22) : hc) + L(`M${120 + q * 5} 37C${120 + q * 18} 44 ${120 + q * (c + 4)} 62 ${120 + q * (c + 4.5)} 92C${120 + q * (c + 5)} 110 ${120 + q * (c + 6)} 126 ${120 + q * (c + 5)} 138M${120 + q * 8} 33.500C${120 + q * 20} 38 ${120 + q * (c + 6.5)} 54 ${120 + q * (c + 6.6)} 84`, hl, .9, 'opacity=".4"')).join(''),
      5: () => P(`M${120 - c - .6} 65C${120 - c - 2.5} 44 104 29.500 120 29.500C136 29.500 ${120 + c + 2.5} 44 ${120 + c + .6} 65C${120 + c - .8} 58 ${120 + c - 4} 50 134 46.500C128 44.500 112 44.500 106 46.500C${120 - c + 4} 50 ${120 - c + .8} 58 ${120 - c - .6} 65z`, hc) + L(`M107 46C110 39 118 34 130 35M113 45C117 40 124 37.500 134 39M${120 - c + 1} 56C102 46 107 38 117 32`, hl, .9, 'opacity=".5"') + P(`M131 31C${120 + c} 38 ${120 + c + 2.5} 50 ${120 + c + .6} 65C${120 + c - .8} 58 ${120 + c - 4} 50 134 46.500C137 42 136 36 131 31z`, '#000', 'opacity=".22"') + '',
      6: () => { const t = col, td = mix(col, '#000000', .35), tl = mix(col, '#ffffff', .28); return P(`M${120 - c - 3} 60C${120 - c - 9} 40 104 17 122 17C142 17 ${120 + c + 9} 38 ${120 + c + 3} 60C${120 + c - 1} 53 134 48 120 42.500C106 48 ${120 - c + 1} 53 ${120 - c - 3} 60z`, t) + P(`M126 17.500C144 20 ${120 + c + 9} 40 ${120 + c + 3} 60C${120 + c - 1} 53 136 49 126 45C138 38 138 26 126 17.500z`, td, 'opacity=".6"') + L(`M${120 - c - 4.5} 53C104 47 122 36 134 19.500M${120 - c - 6} 46C102 40 114 30 121 17.500M${120 + c + 4.5} 53C138 48 128 43 121 37.500M${120 + c + 6} 45C143 41 136 36 129 30`, td, 1.1, 'opacity=".75"') + L(`M${120 - c - 4} 50.500C104 44 119 34 130 19M${120 - c - 4.5} 43C104 36 110 29 116 19`, tl, .9, 'opacity=".5"') + P('M113.500 45.200L120 39.500L126.500 45.200L120 42.500z', mix(col, '#ffffff', .75), 'opacity=".85"') } };
    top += H[o.hair]();
    // glasses
    const arm = w => L(`M${120 - w} 64.500L${120 - c - .5} 64M${120 + w} 64.500L${120 + c + .5} 64`, '#1a2329', 1.3), G = {
      1: () => arm(18) + [-1, 1].map(q => `<circle cx="${120 + q * 10.4}" cy="66.600" r="7.700" fill="#cfe9f7" fill-opacity=".14" stroke="#1a2329" stroke-width="1.300"/>` + L(`M${120 + q * 10.4 - 4.6} 64.500l3-3.200`, '#fff', .9, 'opacity=".6"')).join('') + L('M117.300 65.200C118.700 63.900 121.300 63.900 122.700 65.200', '#1a2329', 1.3),
      2: () => arm(18.500) + [-1, 1].map(q => `<rect x="${120 + q * 10.700 - 8.200}" y="60.400" width="16.400" height="12.600" rx="3" fill="#cfe9f7" fill-opacity=".12" stroke="#14191d" stroke-width="1.900"/>` + L(`M${120 + q * 10.7 - 5} 66l3.400-3.600`, '#fff', .9, 'opacity=".55"')).join('') + L('M117.600 64.600C118.800 63.700 121.200 63.700 122.400 64.600', '#14191d', 1.8),
      3: () => arm(18.500) + [-1, 1].map(q => P(`M${120 + q * 2.700} 61.600H${120 + q * 19}V66C${120 + q * 18.500} 71 ${120 + q * 14} 73 ${120 + q * 10.700} 73C${120 + q * 6.500} 73 ${120 + q * 3} 71 ${120 + q * 2.700} 66z`, '#cfe9f7', 'opacity=".13"') + L(`M${120 + q * 2.700} 61.900H${120 + q * 19.200}`, '#1a2329', 2.2) + L(`M${120 + q * 19} 63V66C${120 + q * 18.500} 71 ${120 + q * 14} 73 ${120 + q * 10.700} 73C${120 + q * 6.500} 73 ${120 + q * 3} 71 ${120 + q * 2.700} 66V63`, '#b9cbd6', .6)).join('') + L('M117.600 62.600C118.800 61.900 121.200 61.900 122.400 62.600', '#1a2329', 1.5),
      4: () => `<linearGradient id="${id}a" x2="0" y2="1"><stop stop-color="#141a1f"/><stop offset="1" stop-color="#5d5236"/></linearGradient>` + arm(19) + [-1, 1].map(q => { const d = `M${120 + q * 2.600} 62.200C${120 + q * 7} 60.600 ${120 + q * 15} 60.600 ${120 + q * 19.500} 62.200C${120 + q * 20.200} 69 ${120 + q * 16.500} 76.200 ${120 + q * 11.500} 76.200C${120 + q * 6} 76.200 ${120 + q * 2.600} 70 ${120 + q * 2.600} 62.200z`; return P(d, `url(#${id}a)`, 'opacity=".93"') + L(d, '#d2ab4b', .9) + L(`M${120 + q * 11 - 6} 66l4-3.600`, '#fff', 1.1, 'opacity=".5"') }).join('') + L('M117.400 63C119 61.900 121 61.900 122.600 63M116.500 60.900H123.500', '#d2ab4b', .9),
      5: () => { const d = `M${120 - c - .6} 61.500C110 58 130 58 ${120 + c + .6} 61.500C${120 + c + 1} 67 ${120 + c - 3} 74 131 74.600C126 74.800 123.500 71 120 70.600C116.500 71 114 74.800 109 74.600C${120 - c + 3} 74 ${120 - c - 1} 67 ${120 - c - .6} 61.500z`; return `<linearGradient id="${id}s"><stop stop-color="#0b1a26"/><stop offset=".45" stop-color="#2f7fb3"/><stop offset=".75" stop-color="#8fd0ff"/><stop offset="1" stop-color="#f7bf16"/></linearGradient>` + P(d, `url(#${id}s)`) + L(`M${120 - c - .6} 61.500C110 58 130 58 ${120 + c + .6} 61.500`, '#0a1015', 1.8) + L(`M${120 - c + 3.500} 65C107 63 113 62.600 118 62.800`, '#fff', 1.2, 'opacity=".55"') } };
    if (G[o.glasses]) top += G[o.glasses]();
    return { back, out, top };
  }

  const BODY = [[9.4, 29.5, 24.5, 26.5, 8.4], [10.6, 34, 30.5, 30.5, 10], [12.6, 40, 30, 30.5, 12.8], [13, 42.5, 39, 35.5, 13.6], [12.8, 43, 51.5, 45, 14.2], [9.2, 32.5, 24, 37, 8.8]]; // neck, chest, waist, hip, arm
  const limb = (x1, y1, r1, x2, y2, r2) => { const a = Math.atan2(y2 - y1, x2 - x1), b = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / Math.hypot(x2 - x1, y2 - y1)))), p = (x, y, r, t) => `${f1(x + r * Math.cos(t))} ${f1(y + r * Math.sin(t))}`; return `M${p(x1, y1, r1, a + b)}A${r1} ${r1} 0 1 1 ${p(x1, y1, r1, a - b)}L${p(x2, y2, r2, a - b)}A${r2} ${r2} 0 0 1 ${p(x2, y2, r2, a + b)}z` };

  function figure(o, col, id, bust) {
    const s = SKIN[o.skin], sd = mix(s, '#2a0f0a', .34), [n, ch, wa, hi, ar] = BODY[o.body], curvy = o.body === 5, sw = ch + 8.5 + [-5.5, -2.8, 0, 4, 8][o.shoulders], th = [12.4, 14.6, 17, 19.8, 22.8][o.thighs] + (o.body === 4 ? 2 : o.body === 0 ? -.8 : 0), len = [160, 174, 188, 202, 216][o.legs];
    const COAT = '#1c2830', COAT2 = '#141d24', JEAN = '#2a3742', RIM = '#8fd0ff', cd = mix(col, '#000000', .34), cl = mix(col, '#ffffff', .25), HEM = 250, CR = 274, KN = CR + len * .47, AN = CR + len, FL = AN + 21;
    const lit = (d, c, x = '') => P(d, RIM, 'opacity=".38" transform="translate(-1 -.3)"') + P(d, c, x) + P(d, `url(#${id}b)`);
    let b = '';
    // legs
    const c0 = Math.max(hi * .5, th + .3), top = Math.max(hi, c0 + th), kx = c0 + 1.5, ax = c0 + 2.6, kn = 5 + th * .4, ca = 5.4 + th * .42, an = 6 + th * .13;
    if (!bust) for (const q of [-1, 1]) { const X = v => f1(120 + q * v), d = `M${X(-1)} ${HEM - 6}L${X(Math.min(top, hi + 1.5) - .5)} ${HEM - 6}C${X(Math.min(top, hi + 4) + 1.6)} ${CR - 12} ${X(c0 + th + 1.2)} ${CR + 20} ${X(c0 + th - .6)} ${CR + 34}C${X(c0 + th - 2)} ${KN - 26} ${X(kx + kn + .6)} ${KN - 14} ${X(kx + kn)} ${KN}C${X(kx + kn - .2)} ${KN + 12} ${X(kx + ca + 1.2)} ${KN + 20} ${X(kx + ca + .6)} ${KN + 34}C${X(kx + ca - .8)} ${KN + 58} ${X(ax + an + .8)} ${AN - 26} ${X(ax + an)} ${AN}L${X(ax - an)} ${AN}C${X(ax - an - .6)} ${AN - 30} ${X(kx - ca + .8)} ${KN + 56} ${X(kx - ca + .4)} ${KN + 32}C${X(kx - ca + .6)} ${KN + 18} ${X(kx - kn + .6)} ${KN + 10} ${X(kx - kn)} ${KN}C${X(kx - kn - .6)} ${KN - 20} ${X(.8)} ${CR + 40} ${X(.5)} ${CR + 2}L${X(-1)} ${CR}z`;
      b += lit(d, JEAN) + P(`M${X(kx - kn + 2)} ${KN - 12}C${X(kx - 2)} ${KN - 16} ${X(kx + 3)} ${KN - 16} ${X(kx + kn - 2)} ${KN - 12}L${X(kx + kn - 2.4)} ${KN + 12}C${X(kx + 3)} ${KN + 17} ${X(kx - 3)} ${KN + 17} ${X(kx - kn + 2.4)} ${KN + 12}z`, '#1b252d') + L(`M${X(kx - kn + 3.5)} ${KN - 4}H${X(kx + kn - 3.5)}M${X(kx - kn + 3.7)} ${KN + 3}H${X(kx + kn - 3.7)}`, '#3a4b58', 1) + L(`M${X(c0 + th - 3.4)} ${CR + 14}C${X(c0 + th - 3.6)} ${CR + 40} ${X(kx + kn - .5)} ${KN - 30} ${X(kx + kn - 1.6)} ${KN - 16}`, '#465966', .9, 'opacity=".8"') + L(`M${X(2.500)} ${CR + 6}L${X(c0 * .9)} ${CR + 13}M${X(3)} ${CR + 14}L${X(c0 * .7)} ${CR + 19}`, '#141c22', 1, 'opacity=".7"');
      // boots
      b += lit(`M${X(ax - an - 1.6)} ${AN - 24}C${X(ax - 3)} ${AN - 27} ${X(ax + 3)} ${AN - 27} ${X(ax + an + 1.6)} ${AN - 24}L${X(ax + an + 1.2)} ${AN + 4}C${X(ax + an + 5)} ${AN + 9} ${X(ax + an + 6.500)} ${AN + 14} ${X(ax + an + 5.600)} ${AN + 18}H${X(ax - an - .8)}C${X(ax - an - 2.4)} ${AN + 12} ${X(ax - an - 1)} ${AN + 6} ${X(ax - an - .8)} ${AN + 2}z`, '#11181d') + P(`M${X(ax - an - 1.4)} ${AN + 17}H${X(ax + an + 6)}V${FL}H${X(ax - an - 1.4)}z`, '#060a0d') + L(`M${X(ax - an)} ${AN - 14}H${X(ax + an)}M${X(ax - an + .2)} ${AN - 4}H${X(ax + an - .2)}`, '#46555f', 1.5) + L(`M${X(ax + 1)} ${AN + 9}C${X(ax + 5)} ${AN + 8} ${X(ax + 8)} ${AN + 10} ${X(ax + an + 4)} ${AN + 13}`, '#3a4852', .9) }
    // arms, a little away from the body
    const ex = Math.max(sw + 5.5, wa + ar + 3), wx = Math.max(ex + 1, hi + ar + 1.5), sx = sw - ar * .62;
    if (!bust) for (const q of [-1, 1]) { const X = v => 120 + q * v, up = limb(X(sx), 131, ar + 1.8, X(ex - 1), 191, ar * .9), lo = limb(X(ex - 1), 192, ar * .93, X(wx), 243, ar * .68);
      b += P(`M${X(wx - ar * .62)} 246C${X(wx - ar * .8)} 256 ${X(wx - 6.4)} 262 ${X(wx - 5)} 270C${X(wx - 3.600)} 277 ${X(wx + 3.800)} 277 ${X(wx + 4.600)} 269C${X(wx + 5.800)} 261 ${X(wx + ar * .74)} 254 ${X(wx + ar * .62)} 246z`, '#2b3943') + P(`M${X(wx - 4)} 249C${X(wx - 9.400)} 254 ${X(wx - 9.600)} 261 ${X(wx - 7.200)} 265C${X(wx - 5.200)} 265 ${X(wx - 4.600)} 260 ${X(wx - 3)} 257z`, '#202c35') + L(`M${X(wx - 2)} 265v6.500M${X(wx + 1)} 265v7M${X(wx + 3.300)} 263v6`, '#131b21', .9) + L(`M${X(wx - 4)} 256.500H${X(wx + 4.500)}`, col, 2, 'opacity=".9"') +
        lit(lo, COAT) + lit(up, col) + P(limb(X(ex - 1.6), 186, ar * .8, X(ex - .6), 202, ar * .72), COAT2) + L(`M${X(ex - ar * .5 - 1)} 190H${X(ex + ar * .5 - 1)}M${X(ex - ar * .5 - .8)} 196H${X(ex + ar * .5 - .8)}`, '#33434f', 1) + L(`M${X(wx - ar * .66)} 232.500L${X(wx + ar * .7)} 231.500`, '#dfeaf2', 1.7, 'opacity=".75"') + L(`M${X(wx - ar * .64)} 241.500H${X(wx + ar * .66)}`, cd, 2.6) }
    // neck
    b += P(both([n, 84], [n, 104], [n + 1, 111, n + 7, 116, n + 13, 119]), s) + P(both([n, 84], [n, 106]), sd, 'opacity=".5"');
    // jacket
    const U = 160, hipx = hi + 1.5, dr = `M${120 - n - 3} 110C${120 - n - 11} 116.500 ${120 - sw + 10} 115.500 ${120 - sw + 1.5} 125C${120 - ch - 3} 138 ${120 - ch - 1} 148 ${120 - ch} ${U}` + (curvy ? `C${120 - ch - 2.4} 172 ${120 - ch + 1.5} 184 ${120 - wa - 1.5} 200C${120 - wa} 214 ${120 - hipx + 3} 228 ${120 - hipx} ${HEM}` : `C${120 - ch + .4} 182 ${120 - wa - 1} 200 ${120 - wa} 216C${120 - wa - .4} 230 ${120 - hipx + .6} 238 ${120 - hipx} ${HEM}`) + `L${120 + hipx} ${HEM}` + (curvy ? `C${120 + hipx - 3} 228 ${120 + wa} 214 ${120 + wa + 1.5} 200C${120 + ch - 1.5} 184 ${120 + ch + 2.4} 172 ${120 + ch} ${U}` : `C${120 + hipx - .6} 238 ${120 + wa + .4} 230 ${120 + wa} 216C${120 + wa + 1} 200 ${120 + ch - .4} 182 ${120 + ch} ${U}`) + `C${120 + ch + 1} 148 ${120 + ch + 3} 138 ${120 + sw - 1.5} 125C${120 + sw - 10} 115.500 ${120 + n + 11} 116.500 ${120 + n + 3} 110z`;
    b += `<clipPath id="${id}j"><path d="${dr}"/></clipPath>` + lit(dr, COAT) + `<g clip-path="url(#${id}j)">` + P(`M60 100H180V146C160 152 140 155 120 163C100 155 80 152 60 146z`, col) + P(`M60 146C80 152 100 155 120 163C140 155 160 152 180 146V149.500C160 155.500 140 158.500 120 166.500C100 158.500 80 155.500 60 149.500z`, '#dfeaf2', 'opacity=".8"') +
      P(`M${120 - wa - 14} 170C${120 - wa + 6} 190 ${120 - wa + 7} 222 ${120 - hi + 6} ${HEM}H${120 - hi - 20}V170zM${120 + wa + 14} 170C${120 + wa - 6} 190 ${120 + wa - 7} 222 ${120 + hi - 6} ${HEM}H${120 + hi + 20}V170z`, COAT2) + (curvy ? L(`M${120 - ch + 3} 168C${120 - ch + 7} 176 ${120 - 9} 177.500 ${120 - 4} 172M${120 + ch - 3} 168C${120 + ch - 7} 176 ${120 + 9} 177.500 ${120 + 4} 172`, '#000', 1.5, 'opacity=".17"') : o.body === 2 ? L(`M${120 - ch + 7} 172C${120 - ch + 12} 178 ${120 - 9} 178 ${120 - 3} 172M${120 + ch - 7} 172C${120 + ch - 12} 178 ${120 + 9} 178 ${120 + 3} 172`, '#000', 1.6, 'opacity=".25"') : o.body === 4 ? L(`M${120 - wa + 12} 226C${120 - 12} 236 ${120 + 12} 236 ${120 + wa - 12} 226`, '#000', 1.8, 'opacity=".25"') : '') +
      L(`M120 112V${HEM}`, '#0a1015', 2.4) + L(`M120.800 114V${HEM}`, '#6d8494', .7) + L(`M${120 - wa * .72} 204L${120 - wa * .42} 222M${120 + wa * .72} 204L${120 + wa * .42} 222`, '#5b7080', 1.1) + P(`M${120 - 60} ${HEM - 7}H${120 + 60}V${HEM}H${120 - 60}z`, '#0f171c') + P(dr, `url(#${id}b)`) + '</g>' +
      P(both([n, 103.5], [n + .6, 110, 5, 117, 0, 123]), mix(s, sd, .5)) +
      [-1, 1].map(q => P(`M${120 + q * (n + .2)} 102.500C${120 + q * (n + 3.500)} 101.500 ${120 + q * (n + 6)} 104 ${120 + q * (n + 6.500)} 108C${120 + q * (n + 6.500)} 114 ${120 + q * 8} 121 ${120 + q * .6} 126V119.500C${120 + q * 6} 115 ${120 + q * (n + .6)} 110 ${120 + q * (n + .2)} 102.500z`, q < 0 ? '#22303a' : COAT2)).join('') + L(`M${120 - n - 3.500} 102.600C${120 - n - 6} 104.500 ${120 - n - 6.500} 110 ${120 - n - 2} 116`, cl, 1, 'opacity=".75"') + `<rect x="${120 + ch * .38}" y="134" width="10" height="5" rx="1" fill="#0f171c" opacity=".75"/>` + L(`M${120 + ch * .38 + 2} 136.500h6`, '#dfeaf2', .9, 'opacity=".8"');
    return { b, floor: FL };
  }

  // whole: the full figure with its feet on the ground. head: only head and collar, for the small pictures. box: what to show
  // drawn once and kept: only the names inside the drawing change, because two drawings on one page may not share them
  const kept = new Map(), svg = (o, col = '#a0252b', what = 'whole', box = '') => { if (!/^#[0-9a-f]{6}$/i.test(col)) col = '#a0252b'; const k = [code(o), col, what, box].join(); let t = kept.get(k); if (!t) { if (kept.size > 90) kept.clear(); kept.set(k, t = draw(o, col, what, box)) } return t.replaceAll('ID8', 'a' + ++uid) };
  const draw = (o, col, what, box) => { const id = 'ID8', small = what !== 'whole', h = head(o, col, id), f = figure(o, col, id, small), dy = 540 - f.floor;
    const defs = `<defs><linearGradient id="${id}b"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></linearGradient></defs>`;
    return `<svg viewBox="${box || (what === 'head' ? '80 14 80 92' : what === 'chip' ? '78 17 84 84' : '20 42 200 508')}" aria-hidden="true" focusable="false">${defs}${what === 'whole' ? `<ellipse cx="120" cy="541" rx="52" ry="6" fill="#000" opacity=".45"/>` : ''}<g transform="translate(0 ${small ? 0 : f1(dy)})">${h.back}${f.b}${h.out}${h.top}</g></svg>` };
  return { PARTS, SKIN, HAIRC, BEARD: ['None', 'Stubble', 'Moustache', 'Short beard', 'Full beard'], TINT: ['Black', 'Dark brown', 'Brown', 'Grey', 'Burgundy'], TONE: ['Very light', 'Light', 'Wheat', 'Brown', 'Dark brown', 'Deep'], START, MAX, read, code, svg, dy: o => 540 - figure(o, '#000000', 'x').floor };
})();

// where the avatar is seen: everywhere the two letters of a rider were
const avOf = n => n === me?.n ? me.v : S.crew.find(r => r.n === n)?.v, ini0 = ini;
ini = (n, c) => { const o = AVA.read(avOf(n)); return o ? `<span class="av pic" style="--c:${c}" aria-hidden="true">${AVA.svg(o, c, 'chip')}</span>` : ini0(n, c) };

// the avatar maker: the figure on top, seven parts below it, a few choices each
let av8 = null, part8 = 'face', from8 = 'home';
const avWho = () => from8 === 'setup' ? S.form : me, avCol = () => avWho()?.c || COL[0];
A.avatar = from => { from8 = from === 'setup' ? 'setup' : 'home'; av8 = { ...(AVA.read(avWho()?.v) || AVA.START) }; part8 = 'face'; go('avatar') };
// how close the picture is, and which height of the figure is in the middle
const ZOOM = { face: [3.1, 68], hair: [2.7, 66], glasses: [3.1, 68], body: [1, 0], shoulders: [1.8, 150], thighs: [1.75, 318], legs: [1, 0] };
const avView = () => { const [z, y] = ZOOM[part8], o = (AVA.dy(av8) + y - 42) / 508 * 100; return z === 1 ? 'transform:none' : `transform-origin:50% ${o.toFixed(2)}%;transform:translateY(${(50 - o).toFixed(2)}%) scale(${z})` };
const avPart = () => AVA.PARTS.find(p => p[0] === part8), avSw = (k, l, names, t) => `<div class="f"><span>${t}</span><div class="cols">${l.map((c, i) => `<button data-a="avSet:${k}:${i}" style="background:${c}" aria-pressed="${av8[k] === i}" aria-label="${names[i]}"></button>`).join('')}</div></div>`;
const avTiles = (k, names, what, box) => `<div class="avs">${names.map((n, i) => { const o = { ...av8, [k]: i }; return `<button data-a="avSet:${k}:${i}" aria-pressed="${av8[k] === i}">${AVA.svg(o, avCol(), what, box?.(o))}<span>${n}</span></button>` }).join('')}</div>`;
const avOpts = () => { const [k, , names] = avPart(), d = o => AVA.dy(o); return k === 'face' ? `${avSw('skin', AVA.SKIN, AVA.TONE, 'Skin')}<div class="f"><span>Shape</span>${avTiles('face', names, 'head')}</div><div class="f"><span>Beard</span>${avTiles('beard', AVA.BEARD, 'head')}</div>`
  : k === 'hair' ? avSw('tint', AVA.HAIRC, AVA.TINT, 'Hair colour') + `<div class="f"><span>Style</span>${avTiles('hair', names, 'head')}</div>` : k === 'glasses' ? avTiles('glasses', names, 'head')
  : k === 'shoulders' ? avTiles(k, names, 'whole', o => `52 ${d(o) + 92} 136 118`) : k === 'thighs' ? avTiles(k, names, 'whole', o => `58 ${d(o) + 244} 124 108`) : k === 'body' ? avTiles(k, names, 'whole', o => `28 ${d(o) + 96} 184 176`) : avTiles(k, names, 'whole') };
HUD.avatar = () => '';
V.avatar = () => `<div class="bar"><button class="ib" data-a="avBack" aria-label="Back">${ic('arrow_back')}</button><h2>Your avatar</h2>${AVA.read(avWho()?.v) ? '<button class="big plain tst2" data-a="avOff">Use letters</button>' : ''}</div><div class="avst"><div id="avz" style="${avView()}">${AVA.svg(av8, avCol())}</div></div>
<div class="avtab" role="tablist" aria-label="Part">${AVA.PARTS.map(p => `<button role="tab" data-a="avPart:${p[0]}" aria-selected="${p[0] === part8}">${p[1]}</button>`).join('')}</div><div class="scroller" id="avopt">${avOpts()}</div><div class="pad"><button class="big yel" data-a="avSave">Save avatar</button></div>`;
A.avPart = k => { part8 = k; $$('.avtab button').forEach(b => b.setAttribute('aria-selected', b.dataset.a === 'avPart:' + k)); $('.avtab [aria-selected=true]').scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); $('#avz').style.cssText = avView(); $('#avopt').innerHTML = avOpts(); $('#avopt').scrollTop = 0 };
A.avSet = (k, i) => { const p = $('#avopt').scrollTop; av8[k] = +i; $('#avz').innerHTML = AVA.svg(av8, avCol()); $('#avz').style.cssText = avView(); $('#avopt').innerHTML = avOpts(); $('#avopt').scrollTop = p; $(`#avopt [data-a="avSet:${k}:${i}"]`)?.focus({ preventScroll: true }) };
const avDone = v => { if (from8 === 'setup') { S.form.v = v; go('setup') } else { me.v = v; store.set('me', me); go('home') } };
A.avSave = () => { avDone(AVA.code(av8)); toast('Avatar saved') }; A.avOff = () => { avDone(''); toast('Your group sees your letters again') }; A.avBack = () => go(from8 === 'setup' ? 'setup' : 'home');
// the way in: from the first screen, and while setting up name and bike
const setupA = V.setup; V.setup = () => setupA().replace('<div class="f"><span>What you ride or drive</span>', () => `<div class="f"><span>Your avatar, optional</span><button class="row avrow" data-a="avatar:setup"><span class="av pic" style="--c:${S.form.c}">${AVA.svg(AVA.read(S.form.v) || AVA.START, S.form.c, 'chip')}</span><span class="g"><b>${AVA.read(S.form.v) ? 'Change your avatar' : 'Make your avatar'}</b><small>Your group sees it instead of your letters</small></span>${ic('chevron_right')}</button></div><div class="f"><span>What you ride or drive</span>`);
const homeA = V.home; V.home = () => homeA().replace(/<button class="big plain" data-a="editMe">[\s\S]*?<\/button>/, b => `<div class="two">${b}<button class="big plain" data-a="avatar:home"><span class="av pic" style="--c:${me?.c}">${AVA.svg(AVA.read(me?.v) || AVA.START, me?.c, 'chip')}</span>Your avatar</button></div>`);
const lobbyA = V.lobby; V.lobby = () => lobbyA().replace('</h3>', () => `</h3><div class="acks avline">${[me, ...S.crew].map(r => `<span>${ini(r.n, r.c)}${esc(r.n)}</span>`).join('')}</div>`);
window.brc = e => E[e.e]?.(e);
// opening the app while a ride is already on
const nowOn = JSON.parse(N.state()); if (nowOn.active) setTimeout(() => { const l = live() || {}; S.host = nowOn.host; S.code = nowOn.code; S.name = nowOn.name; S.hostId = nowOn.hostId; S.cap = S.sweep = S.dest = ''; S.crew = []; nowOn.peers.forEach(x => { const r = add(x); if (x.pos) learn(r, x.pos) }); if (nowOn.spot) E.here({ o: nowOn.spot }); if (nowOn.start) { Object.assign(S, { start: nowOn.start, log: l.log || [], muted: !!l.muted, tk: nowOn.talk, hear: 'all' }); go('ride') } else if (nowOn.host || nowOn.hostId) go('lobby'); else { want = { code: nowOn.code }; go('join') } feel(); ears(); camOn(); if (nowOn.may) { E.mymay({ i: nowOn.may, auto: true }); for (const x of nowOn.peers) if (x.may) S.may.st[x.id] = x.may > 1 ? 'On the way' : 'Alerted'; S.may.draw() } else if (nowOn.ask >= 0) E.crash({ left: nowOn.ask, test: nowOn.askTest }) }, 0); else sound(); setTimeout(look8, 1200)
}

// Website only: lets the page around this phone tap signs and change how the app looks
if (window.SITE) {
  S.phase = SITE.phase; phase();
  addEventListener('message', e => {
    const d = e.data; if (e.source !== parent || !d?.brcSite) return;
    if (d.change) { custom(d.change, true); if (d.change.ride) S.name = String(d.change.ride).slice(0, 20); if (S.v === 'ride') { $('#phone').classList.toggle('gl', opt.glove); $('#view').innerHTML = V.ride(); hud(); pack(); size() } }
    if (d.send && S.v === 'ride') A.send(d.send);
    if (d.mayday && S.v === 'ride') mayday('You');
    if ('sleep' in d) document.documentElement.classList.toggle('zz', d.sleep);
  });
  setTimeout(() => parent.postMessage({ brc: 1, who: SITE.who, t: 'open' }, '*'), 60);
}
$('#land').innerHTML = ART.land(); $('#demo .list').innerHTML = demoList(); phase();
const hot = null; // these phones start in a ride, never from saved state
 hot?.snapshot?.(() => ({ S: { ...S, may: 0, ptt: false } }));
const boot = d => { if (d?.S) S = { ...S, ...d.S }; if (!me) editMe(); else go(d?.S && V[S.v] ? S.v : 'home') };
hot?.ready ? hot.ready(boot) : boot(hot?.data);
}

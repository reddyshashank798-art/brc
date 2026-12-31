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

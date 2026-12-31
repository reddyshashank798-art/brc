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

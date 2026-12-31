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

{
const $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const ic = n => `<span class="i" aria-hidden="true">${n}</span>`, esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rupees = n => '₹' + n.toLocaleString('en-IN');
// if one file doesn't arrive on a weak connection, the rest of the page still works
const idle = new Proxy({}, { get: () => () => {} }), road = typeof Road === 'undefined' ? idle : Road, phones = typeof Phones === 'undefined' ? idle : Phones, signs = typeof SIGNS === 'undefined' ? [] : SIGNS;
const sign = m => `<span class="sign ${m[1] === 'own' ? 'crew' : m[1]}">${ic(m[2])}</span>`;

// ---------- sound: wind made from noise, and the browser's own voice ----------
window.Sound = (() => {
  let ctx, wind, gust;
  const wake = () => { try { ctx ??= new AudioContext(); ctx.resume() } catch {} return ctx };
  return {
    wake,
    beep(f = 880, n = 1) { if (!wake()) return; for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * .22; o.frequency.value = f; g.gain.setValueAtTime(.09, t); g.gain.exponentialRampToValueAtTime(.001, t + .18); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + .2) } },
    say(text, volume = 1, end, voice) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.volume = volume; u.lang = voice?.lang || 'en-IN'; if (voice) u.voice = voice; if (end) u.onend = u.onerror = end; speechSynthesis.speak(u) } catch { end?.() } },
    blow(level) {
      if (!wake()) return; const t = ctx.currentTime;
      if (!wind) {
        const len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0); let low = 0;
        for (let i = 0; i < len; i++) { low = low * .97 + (Math.random() * 2 - 1) * .03; d[i] = low * 9 + (Math.random() * 2 - 1) * .12 }
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), depth = ctx.createGain(); src.buffer = b; src.loop = true; f.type = 'lowpass'; gust = f;
        wind = ctx.createGain(); wind.gain.value = 0; lfo.frequency.value = .23; depth.gain.value = 160; lfo.connect(depth).connect(f.frequency); src.connect(f).connect(wind).connect(ctx.destination); src.start(); lfo.start();
      }
      gust.frequency.setTargetAtTime(350 + level * 1500, t, .2); wind.gain.setTargetAtTime(level ? .04 + level * .36 : 0, t, level ? .25 : .3);
    }
  };
})();

// ---------- one signal colour for the whole site ----------
let signal = '#e9b31a', dress = () => {};
const tintSite = c => { signal = c; const n = parseInt(c.slice(1), 16), dark = (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 105; document.documentElement.style.setProperty('--sig', c); document.documentElement.style.setProperty('--sig-ink', dark ? '#ffffff' : '#0a0c0e'); road.tint(c); dress() };

// ---------- the road follows the scroll ----------
const apart = $('#apart'), answer = $('#answer'), get = $('#get'), trio = $('.trio'), xray = $('.xray'), steps = $$('.step'), gapEl = $('#gap'), nav = $('#nav');
const HERE = { ax: 1.12, az: 6.8, bx: -1.2, bz: 8.6, cx: -.02, cz: 11.8, kx: 5, kz: 34, kv: 0, av: 1, bv: 1, cv: 1, link: 1, dawn: 0, bend: .12, speed: 1, brake: 0, reach: 170 };
const PATH = [ // how the group comes apart, from the first step to the last
  [0, { ...HERE, reach: 0, link: 0 }], [.24, { ...HERE, reach: 0, link: 0, az: 11, bz: 14, cz: 21, bend: .2 }], [.36, { ...HERE, reach: 0, link: 0, az: 24, bz: 34, cz: 52, kx: 2.2, kz: 17, kv: 1, bend: .3 }],
  [.50, { ...HERE, reach: 0, link: 0, az: 70, bz: 96, cz: 140, kx: -.05, kz: 13, kv: 1, bend: .3, av: 0, bv: 0, cv: 0 }], [.64, { ...HERE, reach: 0, link: 0, az: 300, bz: 330, cz: 420, kx: -.1, kz: 24, kv: 1, bend: .3, av: 0, bv: 0, cv: 0 }],
  [.80, { ...HERE, reach: 0, link: 0, az: 900, bz: 1000, cz: 1150, kx: -.1, kz: 110, kv: 1, bend: 1.1, av: 0, bv: 0, cv: 0 }], [.9, { ...HERE, reach: 0, link: 0, az: 1300, bz: 1400, cz: 1500, kx: 0, kz: 340, kv: 0, bend: 1.6, av: 0, bv: 0, cv: 0 }], [1, { ...HERE, reach: 0, link: 0, az: 1300, bz: 1400, cz: 1500, kx: 0, kz: 340, kv: 0, bend: 1.6, av: 0, bv: 0, cv: 0 }]
];
const mix = (p, path) => { let i = 1; while (i < path.length - 1 && p > path[i][0]) i++; const [a, A] = path[i - 1], [b, B] = path[i], t = clamp((p - a) / (b - a)), o = {}; for (const k in A) o[k] = A[k] + (B[k] - A[k]) * t; return o };
const seen = new Map(), over = new IntersectionObserver(l => { for (const e of l) seen.set(e.target, e.isIntersecting); road.show([...seen.values()].some(Boolean)) });
$$('.scene').forEach(s => over.observe(s));
const tones = $$('main > section, footer'), links = $$('#nav nav a');
function scroll() {
  const h = innerHeight, max = document.documentElement.scrollHeight - h; nav.style.setProperty('--p', max > 0 ? scrollY / max : 0);
  let cur = tones[0]; for (const s of tones) if (s.getBoundingClientRect().top <= 40) cur = s;
  nav.className = cur.classList.contains('ice') ? 'ice' : cur.classList.contains('sig') ? 'sig' : '';
  const back = { apart: ['top', 'apart', 'shout'], cost: ['cost'], phones: ['answer', 'inside', 'phones', 'map', 'signs'], make: ['make', 'source'], today: ['today', 'never', 'ask'], soon: ['soon'] };
  for (const a of links) a.classList.toggle('on', cur.id !== 'top' && !!back[a.hash.slice(1)]?.includes(cur.id));
  // the side phones slide out from behind the middle one
  if (!calm) trio.style.setProperty('--out', clamp((h * .98 - trio.getBoundingClientRect().top) / (h * .5)).toFixed(3));
  // the phone comes apart
  xray.style.setProperty('--open', clamp((h * .92 - xray.getBoundingClientRect().top) / (h * .62)).toFixed(3));
  if (get.getBoundingClientRect().top < h) { get.classList.toggle('risen', get.querySelector('.words p').getBoundingClientRect().bottom < h * .6); return road.to({ ...HERE, reach: 0, dawn: 1, az: 7.4, bz: 9.4, cz: 13 }) }
  // BRC switches on: the wave runs out, finds the others in the dark, and they ride back together
  const up = clamp((h - answer.getBoundingClientRect().top) / answer.offsetHeight * 1.25);
  if (up > 0) { const on = clamp((up - .42) / .30), back = clamp((up - .62) / .34); return road.to({ ...HERE, reach: on ** 1.6 * 170, link: clamp((up - .66) / .1), az: 6.8 + 30 * (1 - back) ** 2, bz: 8.6 + 42 * (1 - back) ** 2, cz: 11.8 + 58 * (1 - back) ** 2, bend: .12 + .4 * (1 - back) }) }
  const r = apart.getBoundingClientRect();
  if (r.top > h * .75) return road.to(HERE);
  road.to(mix(clamp((h * .5 - r.top) / (r.height - h * .7)), PATH));
}
// the riders start just under the headline, whatever the screen size
const lead = $('.hero .words'), settle = () => { const h = $('#road').clientHeight, under = lead.offsetTop + lead.offsetHeight; road.horizon(clamp(.5 - (under + 78) / h, -.30, innerWidth > innerHeight ? -.12 : -.15)); scroll() };
addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', settle); document.fonts?.ready.then(settle);
const tagA = $('#tagA'), tagB = $('#tagB'), tagC = $('#tagC'); let turn = -1, gapWas = '';
road.follow((m, place) => {
  const lock = (el, x, z, v, talks) => {
    const [px, py, k] = place(x, 0, z), w = Math.max(30, 1.32 * k), t = Math.max(40, 1.74 * k), found = m.reach > z; el.style.opacity = clamp((v - .3) * 2) * (found ? 1 : clamp((34 - z) / 12));
    el.style.transform = `translate(${(px - w / 2).toFixed(1)}px,${(py - t + .05 * k).toFixed(1)}px)`; el.style.width = w.toFixed(0) + 'px'; el.style.height = t.toFixed(0) + 'px';
    const on = m.link > .5, word = talks ? 'Talking' : on ? 'On the line' : z < 16 ? 'In sight' : 'No contact'; el.classList.toggle('talk', talks); el.classList.toggle('lost', !on); if (el._w !== word) el.lastChild.textContent = el._w = word;
  };
  const t = m.link > .8 ? (performance.now() / 2400 | 0) % 6 : -1; if (t !== turn) { turn = t; road.to({ tc: +(t === 0), tb: +(t === 2), ta: +(t === 4) }) }
  lock(tagA, m.ax, m.az, m.av, t === 4); lock(tagB, m.bx, m.bz, m.bv, t === 2); lock(tagC, m.cx, m.cz, m.cv, t === 0);
  if ((m.dawn > .5) !== !!tagA.parentNode._d) tagA.parentNode.classList.toggle('day', tagA.parentNode._d = m.dawn > .5);
  const g = m.cz < 950 ? Math.round(m.cz) + ' m' : (m.cz / 1000).toFixed(1) + ' km'; if (g !== gapWas) gapEl.textContent = gapWas = g;
});
road.start(); settle();

// ---------- try shouting ----------
const spd = $('#spd'), far = $('#far'), wave = $('#wave'), g2 = wave.getContext('2d'); let viaBRC = false, playing = false, live = null, myVoice = null, playingVoice = null, lv = { w: 0, v: 0 }, waveOn = false;
const windAt = v => 90 + 20 * Math.log(v / 60) / Math.log(160 / 60), shoutAt = d => 88 - 20 * Math.log10(d / .3);
const fill = el => el.style.setProperty('--v', (el.value - el.min) / (el.max - el.min) * 100 + '%');
function shout() {
  const w = Math.round(windAt(+spd.value)), v = Math.round(shoutAt(+far.value)), gap = w - v; fill(spd); fill(far);
  $('#spdo').textContent = spd.value + ' km/h'; $('#faro').textContent = far.value + ' m'; $('#wdb').textContent = w + ' dB'; $('#vdb').textContent = viaBRC ? 'At the ear' : v + ' dB'; $('#vname').textContent = viaBRC ? 'Your voice, through BRC' : 'Your shout, at Sak';
  const bar = d => clamp((d - 30) / 80); $('#wbar').style.transform = `scaleX(${bar(w)})`; $('#vbar').style.transform = `scaleX(${viaBRC ? 1 : bar(v)})`;
  lv = { w: bar(w), v: viaBRC ? .78 : 10 ** (-gap / 28) * bar(w), clear: viaBRC };
  $('#verdict').textContent = viaBRC ? `Now your voice plays inside Sak’s helmet. While the phones can reach each other, distance doesn’t matter.` : `The wind is ${gap} dB louder than your shout. ` + (gap > 40 ? 'Sak hears nothing at all.' : gap > 25 ? 'Sak hears nothing.' : 'Sak might notice a noise, but not the words.');
  if (playing) Sound.blow(viaBRC ? .12 : clamp((w - 76) / 34));
}
function wavy(t) {
  if (!waveOn) return; const w = wave.clientWidth, h = wave.clientHeight, k = Math.min(devicePixelRatio || 1, 2); if (wave.width !== Math.round(w * k)) { wave.width = Math.round(w * k); wave.height = Math.round(h * k) }
  g2.setTransform(k, 0, 0, k, 0, 0); g2.clearRect(0, 0, w, h); const mid = h / 2, gap = 5, s = t / 1000;
  const noise = i => { const x = Math.sin(i * 127.1 + Math.floor(s * 14 + i * .37) * 3.7) * 43758.5; return x - Math.floor(x) };
  wavy.n ??= []; g2.lineCap = 'round';
  for (let i = 0, x = 2; x < w; x += gap, i++) { // wind
    const was = wavy.n[i] ?? .5, n = wavy.n[i] = was + (noise(i) - was) * .22, a = Math.max(1.5, (.25 + .75 * n) * lv.w * h * .49);
    g2.strokeStyle = lv.clear ? '#1d3f57' : '#4f87ad'; g2.lineWidth = 2.4; g2.beginPath(); g2.moveTo(x, mid - a); g2.lineTo(x, mid + a); g2.stroke();
  }
  g2.strokeStyle = signal; g2.shadowColor = signal; g2.shadowBlur = lv.clear ? 16 : 0; g2.lineWidth = lv.clear ? 4 : 3; g2.lineJoin = 'round'; g2.beginPath(); // your voice
  for (let x = 0; x <= w; x += 3) { const u = x / w, words = live ? .25 + live() * 2.2 : Math.max(0, Math.sin(u * 19 - s * 2.6)) ** .7, y = mid + Math.sin(u * w * .115 - s * 11) * Math.min(1.1, words) * Math.sin(Math.PI * u) ** .5 * Math.max(1, (live ? .8 : lv.v) * h * .42) * (.75 + .25 * Math.sin(u * 61)); x ? g2.lineTo(x, y) : g2.moveTo(x, y) }
  g2.stroke(); g2.shadowBlur = 0; if (!calm) requestAnimationFrame(wavy);
}
const hear = $('#hear'), quiet = () => { playing = false; Sound.blow(0); try { playingVoice?.stop() } catch {} try { speechSynthesis.cancel() } catch {} hear.innerHTML = ic('play_arrow') + '<span>Hear it</span>' };
new IntersectionObserver(l => { const v = l.at(-1).isIntersecting; if (v && !waveOn) { waveOn = true; requestAnimationFrame(wavy) } else if (!v) { waveOn = false; if (playing) quiet() } }).observe(wave);
for (const el of [spd, far]) el.addEventListener('input', () => { shout(); if (calm) wavy(0) });
const faint = () => viaBRC ? 1 : clamp(10 ** (-(windAt(+spd.value) - shoutAt(+far.value)) / 40), .04, 1), next = () => playing && setTimeout(line, 1100);
const line = () => {
  if (!playing) return; if (!myVoice) return Sound.say(viaBRC ? 'Sak, I need fuel. Next pump.' : 'Sak! I need fuel! Sak!', faint(), next);
  const c = Sound.wake(), src = c.createBufferSource(), g = c.createGain(), hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = viaBRC ? 180 : 420; g.gain.value = faint() * 1.4; src.buffer = myVoice; src.connect(hp).connect(g).connect(c.destination); src.onended = next; src.start(); playingVoice = src;
};
// your own voice: recorded for three seconds, kept only in this page's memory
const mineB = $('#mine'), micNote = $('#micnote'), micSay = t => mineB.lastChild.textContent = t;
if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || window.claude) mineB.hidden = true, mineB.style.display = 'none';
mineB.addEventListener('click', async () => {
  if (live || !Sound.wake()) return; quiet(); let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch { micNote.textContent = 'The microphone isn’t available, so you’ll hear your browser’s voice instead.'; return }
  try {
    const c = Sound.wake(), a = c.createAnalyser(), d = new Float32Array(512), bits = [], rec = new MediaRecorder(stream), t0 = performance.now(); c.createMediaStreamSource(stream).connect(a); let level = 0;
    live = () => { a.getFloatTimeDomainData(d); let e = 0; for (const v of d) e += v * v; return level += (Math.min(1, Math.sqrt(e / d.length) * 6) - level) * .02 };
    mineB.classList.add('rec'); micSay('Shout now: “I need fuel!”'); micNote.textContent = 'Recording for three seconds. It stays on this page and is never sent anywhere.';
    const bar = setInterval(() => mineB.style.setProperty('--t', clamp((performance.now() - t0) / 3000) * 100 + '%'), 60); rec.ondataavailable = e => bits.push(e.data); const done = new Promise(f => rec.onstop = f); rec.start(); setTimeout(() => rec.state !== 'inactive' && rec.stop(), 3000); await done; clearInterval(bar);
    myVoice = await c.decodeAudioData(await new Blob(bits, { type: rec.mimeType }).arrayBuffer()); micNote.textContent = 'That’s what Sak would hear. Now switch on BRC.'; hear.click();
  } catch { micNote.textContent = 'That recording didn’t work. Try again, or press Hear it.' }
  finally { stream.getTracks().forEach(t => t.stop()); live = null; mineB.classList.remove('rec'); micSay(myVoice ? 'Record again' : 'Use my own voice') }
});
hear.addEventListener('click', () => { if (playing) return quiet(); playing = true; hear.innerHTML = ic('pause') + '<span>Stop</span>'; shout(); setTimeout(line, 700) });
$('#brcon').addEventListener('click', e => { viaBRC = !viaBRC; e.currentTarget.setAttribute('aria-pressed', viaBRC); e.currentTarget.textContent = viaBRC ? 'Talking through BRC' : 'Now talk through BRC'; shout(); if (calm) wavy(0) });
shout();

// ---------- the bill ----------
const MODELS = [['BluArmor C20', 9999], ['Sena 50S', 38999], ['Cardo Packtalk Edge', 39599]]; let model = 1, riders = 3;
$('#models').insertAdjacentHTML('beforeend', MODELS.map((m, i) => `<label><input type="radio" name="model" value="${i}" ${i === model ? 'checked' : ''}>${m[0]}<b>${rupees(m[1])}</b></label>`).join(''));
const ISO = (x, y, z) => `${(170 + (x - y) * .866).toFixed(1)},${(372 + (x + y) * .5 - z).toFixed(1)}`, A1 = 95, FLOOR = `<polygon points="${ISO(-A1, -A1, 0)} ${ISO(A1, -A1, 0)} ${ISO(A1, A1, 0)} ${ISO(-A1, A1, 0)}" fill="#0d1a23" stroke="#33505f" stroke-dasharray="4 6"/>`;
// one slab for each rider; a dearer intercom makes a thicker slab
function tower(svg, price) {
  const high = 4 + price / 39599 * 22, step = high + 6; let out = FLOOR;
  for (let i = 0; i < riders; i++) {
    const a = 6 + i * step, b = a + high, face = (p, f) => `<polygon points="${p.join(' ')}" fill="${f}" stroke="#8fd0ff" stroke-width="1.2" stroke-linejoin="round"/>`;
    out += `<g ${i >= tower.n || price !== tower.p ? `class="slab" style="animation-delay:${(price !== tower.p ? i : 0) * .05}s"` : ''}>${face([ISO(-A1, A1, a), ISO(A1, A1, a), ISO(A1, A1, b), ISO(-A1, A1, b)], '#143247')}${face([ISO(A1, A1, a), ISO(A1, -A1, a), ISO(A1, -A1, b), ISO(A1, A1, b)], '#0d2230')}${face([ISO(-A1, -A1, b), ISO(A1, -A1, b), ISO(A1, A1, b), ISO(-A1, A1, b)], '#1d4967')}${step > 20 ? `<text x="346" y="${(372 - (a + b) / 2 + 5).toFixed(0)}" fill="#b9c6cf" font-size="15" font-weight="600">${rupees(price)}</text>` : ''}</g>`;
  }
  if (step <= 20) out += `<text x="346" y="${(372 - riders * step / 2).toFixed(0)}" fill="#b9c6cf" font-size="15" font-weight="600">${riders} × ${rupees(price)}</text>`;
  svg.innerHTML = out; tower.n = riders; tower.p = price;
}
$('#bill2 svg').innerHTML = FLOOR.replace('#33505f', 'var(--sig)').replace(' stroke-dasharray="4 6"', ' stroke-width="1.6"') + '<g transform="matrix(.866,.5,-.866,.5,170,372) scale(.33) translate(-256 -258)" color="#e8f0f5" opacity=".9"><use href="#crest"/></g>';
function count(el, to) { const from = el._v ?? to; el._v = to; cancelAnimationFrame(el._r); if (calm || from === to) return void (el.textContent = rupees(to)); const t0 = performance.now(), f = t => { const k = clamp((t - t0) / 450), e = 1 - (1 - k) ** 3; el.textContent = rupees(Math.round(from + (to - from) * e)); if (k < 1) el._r = requestAnimationFrame(f) }; el._r = requestAnimationFrame(f); clearTimeout(el._t); el._t = setTimeout(() => { cancelAnimationFrame(el._r); el.textContent = rupees(to) }, 520) }
function bill() {
  const [, p] = MODELS[model]; $('#unit').textContent = rupees(p); $('#riders').textContent = riders; $('#less').disabled = riders === 2; $('#more').disabled = riders === 8;
  tower($('#bill1 svg'), p); count($('#bill1 .sum'), p * riders); count($('#bill2 .sum'), 0); $('#saved').textContent = `${riders} riders keep ${rupees(p * riders)} for fuel, food and longer roads.`;
}
$('#models').addEventListener('change', e => { model = +e.target.value; bill() });
$('#less').addEventListener('click', () => { riders = Math.max(2, riders - 1); bill() }); $('#more').addEventListener('click', () => { riders = Math.min(8, riders + 1); bill() });
bill();

// ---------- the phone taken apart ----------
const PARTS = [['mic', 'mic', 'Microphone', 'Picks up your voice. It’s the one you already use for calls.'], ['sound', 'volume_up', 'Speaker or headset', 'Plays your group. A Bluetooth headset in your helmet works best.'], ['wifi', 'wifi', 'Wi-Fi radio', 'Carries voices straight from phone to phone when you ride close. No mobile data needed.'], ['brc', 'phone_android', 'BRC, the free app', 'Joins the three into one open line.']];
const box = (x, y, w, h, r, more = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="none" stroke="var(--l)" stroke-width="1.3" ${more}/>`, plate = o => `<rect x="4" y="4" width="252" height="532" rx="36" fill="var(--f)" stroke="var(--l)" stroke-width="1.6" stroke-opacity="${o}"/>`;
const rows = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), rings = (x, y, k) => `<circle class="ring" cx="${x}" cy="${y}" r="${k}"/><circle class="ring" cx="${x}" cy="${y}" r="${k}"/>`;
const LAYERS = [
  ['case', 0, plate(1) + box(22, 24, 74, 74, 20) + `<circle cx="46" cy="48" r="13" fill="none" stroke="var(--l)"/><circle cx="72" cy="74" r="13" fill="none" stroke="var(--l)"/><g color="var(--l)" opacity=".5" transform="translate(130 290) scale(.24) translate(-256 -258)"><use href="#crest"/></g>`],
  ['power', 54, plate(.35) + box(44, 180, 172, 250, 10) + rows(9, i => `<path d="M56 ${204 + i * 25}h148" stroke="var(--l)" stroke-opacity=".28"/>`)],
  ['wifi', 108, plate(.35) + box(30, 34, 200, 118, 10) + box(46, 52, 52, 46, 4) + box(112, 52, 38, 30, 4) + box(112, 94, 60, 40, 4) + rows(6, i => `<path d="M${188 + i * 6} 100v36" stroke="var(--l)" stroke-opacity=".5"/>`) + `<path class="key" d="M46 22h168M214 22v22" fill="none" stroke="var(--l)" stroke-width="4" stroke-linecap="round"/><rect class="key" x="170" y="52" width="44" height="30" rx="4" fill="#1a3a50" stroke="var(--l)"/>` + rings(192, 40, 74)],
  ['mic', 162, plate(.35) + box(18, 18, 224, 504, 26, 'stroke-opacity=".4"') + `<circle class="key" cx="72" cy="500" r="8" fill="#1a3a50" stroke="var(--l)" stroke-width="2"/><path d="M72 488v-60h40" fill="none" stroke="var(--l)" stroke-opacity=".5"/>` + rings(72, 500, 52)],
  ['sound', 216, plate(.35) + `<rect class="key" x="98" y="16" width="64" height="8" rx="4" fill="#1a3a50" stroke="var(--l)"/>` + rows(8, i => `<rect class="key" x="${140 + i * 11}" y="494" width="5" height="16" rx="2.500" fill="#1a3a50" stroke="var(--l)"/>`) + rings(180, 502, 62)],
  ['brc', 292, plate(1).replace('var(--f)', '#0a1a24b8') + `<circle cx="130" cy="22" r="5" fill="none" stroke="var(--l)"/><path d="M20 230h220" stroke="var(--l)" stroke-opacity=".5"/><g fill="none" stroke="var(--l)"><circle cx="78" cy="216" r="11"/><circle cx="108" cy="216" r="11"/><path d="M78 205l12-14h12l8 14"/><circle cx="162" cy="216" r="11"/><circle cx="192" cy="216" r="11"/><path d="M162 205l12-14h12l8 14"/></g>` + rows(6, i => box(18 + i % 3 * 77, 246 + (i / 3 | 0) * 66, 70, 58, 9, 'stroke-opacity=".7"')) + box(18, 382, 108, 34, 9, 'stroke-opacity=".5"') + box(134, 382, 108, 34, 9, 'stroke-opacity=".5"') + box(18, 432, 70, 58, 9) + box(172, 432, 70, 58, 9) + `<circle class="key" cx="130" cy="461" r="31" fill="#1a3a50" stroke="var(--l)" stroke-width="2"/>` + rings(130, 461, 58)]
];
const stack = $('.stack'), parts = $('.parts'); stack.innerHTML = LAYERS.map(l => `<svg viewBox="0 0 260 540" data-p="${l[0]}" style="--z:${l[1] - 130}">${l[2]}</svg>`).join('');
parts.innerHTML = PARTS.map(p => `<button data-p="${p[0]}" aria-pressed="false">${ic(p[1])}<b>${p[2]}</b><small>${p[3]}</small></button>`).join('');
const pick = id => { stack.classList.toggle('pick', !!id); stack.querySelectorAll('svg').forEach(s => s.classList.toggle('hot', s.dataset.p === id)); parts.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === id)) };
parts.addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.getAttribute('aria-pressed') === 'true' ? '' : b.dataset.p) }); pick('mic');
let spin = -38, held = null; xray.addEventListener('pointerdown', e => { held = [e.clientX, spin]; xray.setPointerCapture(e.pointerId) }); xray.addEventListener('pointermove', e => { if (held) stack.style.setProperty('--rz', (spin = held[1] + (held[0] - e.clientX) * .35) + 'deg') }); for (const x of ['pointerup', 'pointercancel']) xray.addEventListener(x, () => held = null);

// ---------- beams of light between the phones ----------
const beams = $('#beams'), PAIRS = [['yash', 'sak'], ['sak', 'summs'], ['yash', 'summs']];
beams.innerHTML = PAIRS.map(p => `<path data-b="${p.join()}"/>`).join('');
const draw = () => { const s = $('.stage').getBoundingClientRect(), at = who => { const b = $(`.phone[data-who=${who}] .shell`).getBoundingClientRect(); return [b.left + b.width / 2 - s.left, b.top - s.top + 2] }; PAIRS.forEach((p, i) => { const [a, b] = p.map(at); beams.children[i].setAttribute('d', `M${a}Q${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) - (i === 2 ? 150 : 64)} ${b}`) }) };
new ResizeObserver(draw).observe($('.stage')); addEventListener('scroll', () => beams.getBoundingClientRect().top < innerHeight && draw(), { passive: true });
phones.onPass((from, to) => {
  const i = PAIRS.findIndex(p => p.includes(from) && p.includes(to)), l = beams.children[i]; if (!l || calm || !l.getAttribute('d')) return; const go = l.cloneNode(), n = l.getTotalLength(), back = PAIRS[i][0] !== from; go.setAttribute('class', 'go'); beams.append(go); go.style.strokeDasharray = `${n * .22} ${n * 2}`;
  go.animate([{ strokeDashoffset: back ? -n : n * .22 }, { strokeDashoffset: back ? n * .22 : -n }], { duration: 650, easing: 'ease-in-out' }).onfinish = () => go.remove();
});
const broken = off => PAIRS.forEach((p, i) => beams.children[i].classList.toggle('cut0', off && p.includes('summs')));

// ---------- three phones ----------
const say = t => $('#now').textContent = t; let busy = 0;
const CAR = '<span class="i"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" style="display:block"><path d="M18.92 6C18.7 5.4 18.2 5 17.500 5h-11c-.7 0-1.200.4-1.420 1L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8zM6.500 16a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zm11 0a1.500 1.500 0 1 1 0-3 1.500 1.500 0 0 1 0 3zM5 11l1.500-4.500h11L19 11z"/></svg></span>';
const MOVES = [
  ['mic', 'Yash talks', () => { phones.talk('yash', 4000); say('Yash is talking. Watch the bars next to his name on the other two phones.') }],
  ['local_gas_station', 'Summs needs fuel', () => { phones.send('summs', 'fuel'); say('Summs tapped Fuel break. Sak and Yash can answer OK or Can’t stop, and Summs sees who said what.') }],
  ['headset_mic', 'Sak says “Hey buddy, water break”', () => { phones.hey('sak', 'water'); say('Sak’s hands stay on the bars. The phone listens for “Hey buddy”, then sends the sign to everyone.') }],
  ['speed_camera', 'Sak nears a saved camera', () => { phones.camera('sak'); say('Yash marked this camera on last week’s ride. Now Sak’s phone counts down the metres, twice out loud.') }],
  ['car', 'Arun joins in a car', () => { phones.join({ id: 'arun', n: 'Arun', c: '#d88a32', y: 'car', up: true }); say('Arun follows in a car. For the car, the ride is a phone call: its own microphone, speakers and buttons.') }],
  ['local_shipping', 'A truck blocks Summs', () => {
    if (busy) return; busy = 1; phones.cut('summs', true); broken(true); say('Summs has lost signal. Tap a sign on Sak’s phone now. It waits for Summs.');
    setTimeout(() => { phones.cut('summs', false); broken(false); busy = 0; say('Summs is back, with every missed message. Nobody touched a phone.') }, 8000);
  }],
  ['sos', 'Yash calls mayday', () => { phones.mayday('yash'); say('Yash held the red button. Tap “I’m coming” on another phone and Yash sees it.') }, 'may'],
  ['restart_alt', 'Start over', () => { phones.again(); say('All three phones are back in the ride.') }]
];
$('.moves').innerHTML = MOVES.map((m, i) => `<button data-i="${i}" class="${m[3] || ''}">${m[0] === 'car' ? CAR : ic(m[0])}${m[1]}</button>`).join('');
$('.moves').addEventListener('click', e => { const b = e.target.closest('button'); if (b) MOVES[b.dataset.i][2]() });
// phones start when they are nearly on screen, and rest when they are not
const near = (el, start, list) => { let up = false; new IntersectionObserver(l => { const v = l.at(-1).isIntersecting; if (v && !up) { up = true; start() } else if (up) phones.rest(list, !v) }, { rootMargin: '700px 0px' }).observe(el) };
near($('.trio'), phones.trio, ['yash', 'sak', 'summs']);

// ---------- the live map, from night to day ----------
// the line sits over the slider's handle; a word goes away when its side has no room
const light = $('#light'), sides = $$('.shift span'), shine = () => { const v = +light.value; light.closest('.mapshot').style.setProperty('--day', v + '%'); sides[0].classList.toggle('off', v < 16); sides[1].classList.toggle('off', v > 80); fill(light) }; light.addEventListener('input', shine); shine();

// ---------- signs ----------
const ORDER = ['stop', 'haz', 'crew', 'urg', 'spot'];
$('.wall').innerHTML = [...signs].sort((a, b) => ORDER.indexOf(a[1]) - ORDER.indexOf(b[1])).map(m => `<button data-s="${m[0]}">${sign(m)}<span>${esc(m[3])}</span></button>`).join('');
const ripple = b => { if (calm) return; const o = b.getBoundingClientRect(); for (const x of $$('.wall button')) { const c = x.getBoundingClientRect(); x.style.setProperty('--d', (Math.hypot(c.left - o.left, c.top - o.top) / 1500).toFixed(2) + 's'); x.classList.remove('rip'); void x.offsetWidth; x.classList.add('rip') } };
$('.wall').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const m = signs.find(s => s[0] === b.dataset.s); ripple(b); $('#spoken span:last-child').textContent = `“${m[4]}”`; Sound.beep(880); setTimeout(() => Sound.say(m[4]), 260) });

// ---------- make it yours ----------
const TINTS = [['Gold', '#f7bf16'], ['Orange', '#ff7a2f'], ['Red', '#d8333b'], ['Green', '#5fc27e'], ['Blue', '#5aa9f5'], ['White', '#f1f3f4']], SKIES = [['dawn', 'Dawn'], ['day', 'Day'], ['dusk', 'Dusk'], ['night', 'Night']];
const PICS = [['temple_hindu', 'Temple'], ['landscape', 'Mountain'], ['favorite', 'Heart'], ['celebration', 'Party'], ['hotel', 'Hotel'], ['forest', 'Forest'], ['ev_station', 'Charging'], ['car_repair', 'Mechanic'], ['local_parking', 'Parking'], ['star', 'Star'], ['nightlight', 'Moon'], ['bolt', 'Lightning']];
const FAV = ['fuel', 'chai', 'wash', 'slow', 'wait', 'flat']; let mine; const first = () => ({ yel: '#f7bf16', glove: false, sky: 'dusk', pic: 0, fav: [...FAV], msgs: FAV.map(f => signs.find(s => s[0] === f)).filter(Boolean) }); mine = first();
const code = $('#code'), ink = $('#ink'), ok = $('#ok'), q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const write = () => `// the app's main colour\nyel = ${q(mine.yel)}\n\n// bigger buttons for gloves: true or false\nglove = ${mine.glove}\n\n// time of day: dawn, day, dusk or night\nsky = ${q(mine.sky)}\n\n// the signs on the ride screen, in order\nfav = [${mine.fav.map(q).join(', ')}]\n\n// each sign: name, kind, picture, words, spoken aloud\nMSG = [\n${mine.msgs.map(m => `[${m.map(q).join(', ')}],`).join('\n')}\n]\n`;
const paint = () => { ink.innerHTML = code.value.split('\n').map(l => /^\s*\/\//.test(l) ? `<span class="c-n">${esc(l)}</span>` : l.split(/('(?:\\.|[^'\\])*')/).map((p, i) => i % 2 ? `<span class="c-s">${esc(p)}</span>` : esc(p).replace(/\b(true|false|yel|glove|sky|fav|MSG)\b/g, '<span class="c-k">$1</span>')).join('')).join('\n') + '\n'; ink.scrollTop = code.scrollTop; ink.scrollLeft = code.scrollLeft };
const words = s => [...s.matchAll(/'((?:\\.|[^'\\])*)'/g)].map(m => m[1].replace(/\\(.)/g, '$1'));
function read(text) { // reads the code without running it
  const lines = text.split('\n'), out = {}, at = n => lines.findIndex(l => new RegExp(`^\\s*${n}\\s*=`).test(l)), need = n => { const i = at(n); if (i < 0) throw `The line starting with “${n} =” is missing`; return [lines[i], i + 1] };
  let [l, n] = need('yel'); out.yel = words(l)[0]; if (!/^#[0-9a-f]{6}$/i.test(out.yel || '')) throw `Line ${n}: a colour looks like '#f7bf16'`;
  [l, n] = need('glove'); if (!/=\s*(true|false)\b/.test(l)) throw `Line ${n}: write true or false`; out.glove = /=\s*true/.test(l);
  [l, n] = need('sky'); out.sky = words(l)[0]; if (!SKIES.some(s => s[0] === out.sky)) throw `Line ${n}: use dawn, day, dusk or night`;
  [, n] = need('MSG'); out.msgs = []; for (let i = n; i < lines.length && !/^\s*\]\s*;?\s*$/.test(lines[i]); i++) { if (!lines[i].trim() || /^\s*\/\//.test(lines[i])) continue; const w = words(lines[i]); if (!/^\s*\[.*\]\s*,?\s*$/.test(lines[i]) || w.length !== 5) throw `Line ${i + 1}: a sign needs 5 parts in quotes, inside [ ]`; if (!['stop', 'haz', 'crew', 'urg', 'spot', 'own'].includes(w[1])) throw `Line ${i + 1}: kinds are stop, haz, crew, urg, spot or own`; out.msgs.push(w.map((x, k) => x.slice(0, k === 4 ? 120 : k === 3 ? 22 : 40))) }
  [l, n] = need('fav'); out.fav = words(l); const lost = out.fav.find(f => !out.msgs.some(m => m[0] === f)); if (lost !== undefined) throw `Line ${n}: there is no sign called “${lost}” in the list below`; if (!out.fav.length) throw `Line ${n}: add at least one sign`;
  return out;
}
const push = () => { phones.change('maker', { yel: mine.yel, glove: mine.glove, sky: mine.sky, fav: mine.fav, msgs: mine.msgs, ride: 'My ride' }); tintSite(mine.yel) };
const tools = () => { $$('#tint button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === mine.yel.toLowerCase())); $$('#sky button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === mine.sky)); $$('#owni button').forEach((b, i) => b.setAttribute('aria-pressed', i === mine.pic)); $('#glove').checked = mine.glove };
const note = (t, bad) => { ok.textContent = t; ok.className = bad ? 'bad' : '' };
const apply = () => { code.value = write(); paint(); tools(); push(); note('Saved to the phone') };
$('#tint').insertAdjacentHTML('beforeend', TINTS.map(t => `<button class="dot" data-c="${t[1]}" style="--c:${t[1]}" aria-label="${t[0]}"></button>`).join(''));
$('#sky').insertAdjacentHTML('beforeend', SKIES.map(s => `<button data-s="${s[0]}">${s[1]}</button>`).join('')); $('#owni').innerHTML = PICS.map((p, i) => `<button data-i="${i}" aria-label="${p[1]}">${ic(p[0])}</button>`).join('');
$('#tint').addEventListener('click', e => { const c = e.target.dataset.c; if (c) { mine.yel = c; apply() } }); $('#sky').addEventListener('click', e => { const s = e.target.dataset.s; if (s) { mine.sky = s; apply() } });
$('#owni').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { mine.pic = +b.dataset.i; tools() } }); $('#glove').addEventListener('change', e => { mine.glove = e.target.checked; apply() });
const addOwn = () => { const t = ($('#ownt').value.trim() || 'Temple stop').slice(0, 22); mine.msgs = [['own1', 'crew', PICS[mine.pic][0], t, t + '.'], ...mine.msgs.filter(m => m[0] !== 'own1')].slice(0, 7); mine.fav = ['own1', ...mine.fav.filter(f => f !== 'own1')].slice(0, 6); apply(); note(`“${t}” is the first sign now`) };
$('#ownb').addEventListener('click', addOwn); $('#ownt').addEventListener('keydown', e => { if (e.key === 'Enter') addOwn() });
let wait; code.addEventListener('input', () => { paint(); clearTimeout(wait); wait = setTimeout(() => { try { mine = { ...mine, ...read(code.value) }; tools(); push(); note('Saved to the phone') } catch (e) { note(typeof e === 'string' ? e : 'Something is missing in the code', 1) } }, 250) });
code.addEventListener('scroll', () => { ink.scrollTop = code.scrollTop; ink.scrollLeft = code.scrollLeft });
$('#reset').addEventListener('click', () => { mine = first(); $('#ownt').value = ''; apply(); note('Back to the original') });
const copyText = async (b, text, was) => { let t = 'Copied'; try { await navigator.clipboard.writeText(text) } catch { t = 'Select it and copy' } b.lastChild.textContent = t; setTimeout(() => b.lastChild.textContent = was, 1800) };
$('#copy').addEventListener('click', e => copyText(e.currentTarget, code.value, 'Copy code'));
code.value = write(); paint(); tools(); phones.onOpen(who => { if (who === 'maker' && mine.yel !== '#f7bf16') push(); else if (who === 'maker') phones.change('maker', { ride: 'My ride' }) }); near($('.bench'), phones.maker, ['maker']);

// ---------- the real source files ----------
const texts = {}; let shown = '';
async function open(name) {
  shown = name; $$('.files button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === name)); $('#fname').textContent = name; const out = $('#ftext');
  try { texts[name] ??= await fetch(`source/${name}.txt`).then(r => { if (!r.ok) throw 0; return r.text() }) } catch { if (shown === name) out.textContent = 'This file could not be loaded. Check your connection and tap it again.'; return }
  if (shown !== name) return; out.replaceChildren(...texts[name].replace(/\n$/, '').split('\n').map(l => { const d = document.createElement('div'); d.textContent = l; return d })); out.scrollTo(0, 0);
}
const files = $('.files'); files.addEventListener('click', e => { const b = e.target.closest('button'); if (b) open(b.dataset.f) });
new IntersectionObserver((l, o) => { if (!l.at(-1).isIntersecting) return; o.disconnect(); fetch('source/files.json').then(r => r.json()).then(list => { files.innerHTML = list.map(f => `<button data-f="${esc(f.name)}"><b>${esc(f.name)}</b><small>${esc(f.about)}</small></button>`).join(''); open(list[0].name) }).catch(() => $('#ftext').textContent = 'The code could not be loaded. Check your connection.') }, { rootMargin: '600px' }).observe($('.reader'));
$('#fcopy').addEventListener('click', e => copyText(e.currentTarget, texts[shown] || '', 'Copy'));

// ---------- what riders hate: one made-up app with all of it ----------
{ const NAG = [['Create your account', 'Sign up to talk to your friends.', 'Sign up', 'Why?', '<u>Email</u><u>Password</u>'], ['Start your free trial', 'We need your card number first. Renews by itself.', 'Add card', 'Not now', '<u>Card number</u>'], ['Enjoying the app?', 'You installed it 40 minutes ago. Give us 5 stars!', 'Rate now', 'Maybe later'], ['Allow location, all the time', 'Also when you are not riding.', 'Always allow', 'Only on rides, please'], ['Your ride is now public', '1,204 people can see it. Start: your home.', 'Great', 'Take it down'], ['Connection lost', 'Take off your gloves and tap to join again.', 'Tap here to reconnect', 'I’m riding'], ['Music quality: low', 'Your group is on the line, so your music now sounds like an old radio.', 'OK', 'Put it back'], ['4th place!', 'Top speed 142 km/h. Ride faster to beat Rohan.', 'Beat him', 'No thanks']];
  const nag = $('#nag'), why = $('#why'), note = $('#nagn'); let n = 0, taps = 0;
  const draw = () => { why.querySelectorAll('li').forEach((l, i) => { l.classList.toggle('on', i === n); l.firstElementChild.setAttribute('aria-pressed', i === n) }); nag.classList.toggle('free', n >= NAG.length);
    if (n >= NAG.length) { nag.innerHTML = '<svg viewBox="80 60 352 396" aria-hidden="true"><use href="#crest"/></svg><b>Yash is on the line</b><p>That’s all BRC does: type the code, and talk.</p><button data-again>Once more</button>'; note.textContent = `${taps} taps to say hello. With BRC, none of them.`; return }
    const [t, p, yes, no, form = ''] = NAG[n]; nag.innerHTML = `<header><span>Some Riding App</span><small>9:41</small></header><div class="chat"><i></i><i></i><i></i><i></i></div>${n < NAG.length - 1 ? '<div class="box back" aria-hidden="true"></div>' : ''}<div class="box"><b>${t}</b><p>${p}</p>${form}<button>${yes}</button><button class="no">${no}</button></div>`; note.textContent = `Box ${n + 1} of ${NAG.length}. A made-up app. No real one is this bad, we hope.` };
  nag.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.hasAttribute('data-again')) n = taps = 0; else { n++; taps++ } draw(); nag.querySelector('button')?.focus({ preventScroll: true }) });
  why.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { n = +b.dataset.n; taps = n; draw() } }); draw() }

// ---------- what's coming: the missed turning. The same rule and the same words as in the app ----------
{ const svg = $('#fork'), bar = $('#past'), out = $('#wayout'), X = 408, Y = 300, K = .62, SIDE = 'M408 300 C388 292 372 262 330 258 S180 282 -20 214'; // metres to the turning become points on the picture
  svg.innerHTML = `<defs><pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M28 0H0V28" fill="none" stroke="#fff" stroke-opacity=".045"/></pattern></defs><rect width="640" height="560" fill="#0a1218"/><rect width="640" height="560" fill="url(#dots)"/><g fill="none" stroke-linecap="round"><path d="M408 600 C408 500 408 380 408 300 S420 90 452 -20" stroke="#33434f" stroke-width="34"/><path d="${SIDE}" stroke="#33434f" stroke-width="30"/><path d="M408 600 C408 500 408 380 408 300 S420 90 452 -20" stroke="#0a1218" stroke-width="2" stroke-dasharray="14 14"/><path id="trail" d="${SIDE}" stroke="#f7bf16" stroke-width="7" pathLength="1000"/><path id="came" d="M408 600 V300" stroke="#f7bf16" stroke-width="7"/></g><g id="ys"></g><g id="sk"></g><g id="su"></g><g id="tm" visibility="hidden"><path d="M408 272L436 300L408 328L380 300Z" fill="#f7bf16"/></g>`;
  const side = svg.querySelector('#trail'), len = side.getTotalLength(), dot = (c, n) => `<circle r="19" fill="#fff" stroke="${c}" stroke-width="6"/><text y="7" text-anchor="middle" style="fill:#0a1218;font-size:16px">${n.slice(0, 2)}</text>`, put = (q, p) => svg.querySelector(q).setAttribute('transform', `translate(${p.x} ${p.y})`);
  svg.querySelector('#ys').innerHTML = dot('#2a5491', 'Yash'); svg.querySelector('#sk').innerHTML = dot('#a0252b', 'Sak'); svg.querySelector('#su').innerHTML = dot('#389575', 'Summs') + '<text x="32" y="7">Summs</text>';
  const main = m => m <= 0 ? { x: X, y: Y - m * K } : { x: X + 44 * (m * K / 320) ** 1.7, y: Y - m * K }, left1 = m => m <= 0 ? main(m) : side.getPointAtLength(Math.min(len - 30, m * K)); let told = false, talked = false;
  const card = (icon, small, big) => out.innerHTML = `<div>${ic(icon)}<small>${small}</small><b>${big}</b></div>`, at = () => -380 + bar.value * 7.3, d10 = m => Math.max(10, Math.round(m / 10) * 10);
  const draw = () => { const m = at(); fill(bar); put('#su', main(m)); put('#ys', left1(m + 300 + (m > 0 ? -m * .55 : 0))); put('#sk', left1(m + 380 + (m > 0 ? -m * .55 : 0))); $('#pasto').textContent = Math.abs(m) < 12 ? 'at the turning' : `${d10(Math.abs(m))} m ${m < 0 ? 'before' : 'past'} the turning`; svg.querySelector('#tm').setAttribute('visibility', m > 135 ? 'visible' : 'hidden');
    if (m > 135) { card('turn_left', `${d10(m)} m back. You are on another road`, 'The group turned left'); if (!told) { told = true; if (talked) { Sound.beep(620, 2); setTimeout(() => Sound.say('The group turned left, 140 metres back. You are on another road.'), 420) } } } else { if (told || out.dataset.m && Math.abs(out.dataset.m - m) > 40) out.innerHTML = ''; told = false } };
  bar.addEventListener('input', () => { talked = true; draw() }); draw();
  $('#askway').addEventListener('click', () => { const m = at(), t = m > 135 ? [`${d10(m)} m back`, 'The group turned left', `The group turned left, ${d10(m)} metres behind you.`] : m > -35 ? ['The way your group took', 'Left here', 'The group went left here.'] : ['The way your group took', `Left in ${d10(-m)} m`, `Straight on for ${d10(-m)} metres, then left.`]; card('turn_left', t[0], t[1]); out.dataset.m = m; Sound.beep(880); setTimeout(() => Sound.say(t[2]), 260) }) }

// ---------- what's coming: the head count ----------
{ const box = $('#heads'), WHO = ['Sak', 'Yash', 'Summs', 'Arjun'], ok = new Set(['Sak']); const draw = () => { const w = WHO.filter(n => !ok.has(n)); box.innerHTML = WHO.map(n => `<button data-n="${n}" aria-pressed="${ok.has(n)}" ${n === 'Sak' ? 'disabled' : ''}>${ic(ok.has(n) ? 'check_circle' : 'timer')}${n}</button>`).join(''); $('#count').innerHTML = w.length ? `${ok.size} of 4 ready<small>Waiting for ${w.length > 1 ? w.slice(0, -1).join(', ') + ' and ' + w.at(-1) : w[0]}. Tap a name to answer for them.</small>` : 'Everyone is ready<small>Sak asked, and all four phones say so.</small>' };
  box.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const n = b.dataset.n; ok.has(n) ? ok.delete(n) : ok.add(n); draw(); box.querySelector(`[data-n="${n}"]`).focus({ preventScroll: true }); if (ok.size === 4) { Sound.beep(880, 2); setTimeout(() => Sound.say('Everyone is ready.'), 420) } else Sound.beep(760) }); draw() }

// ---------- what's coming: the avatar maker of the next version (avatar.js is the app's own drawing) ----------
if (typeof AVA === 'undefined') $('.fit').hidden = true; else {
  const CLOSE = { face: [3.1, 68], hair: [2.7, 66], glasses: [3.1, 68], body: [1, 0], shoulders: [1.8, 150], thighs: [1.75, 318], legs: [1, 0] }, fig = $('#fig'), racks = $('#racks'), tabs = $('.parts7'); // how close, and which height is in the middle
  const RIDERS = ['5332042333', '0104115223', '2246003322', '4305050223', '0403021214', '1121304331'].filter(AVA.read); let me = AVA.read(RIDERS[0]), part = 'body', turn = 0, up = false;
  const view = () => { const [z, y] = CLOSE[part], o = (AVA.dy(me) + y - 42) / 508 * 100; return z === 1 ? 'transform:none' : `transform-origin:50% ${o.toFixed(2)}%;transform:translateY(${(50 - o).toFixed(2)}%) scale(${z})` };
  const box = { shoulders: [52, 92, 136, 118], thighs: [58, 244, 124, 108], body: [28, 96, 184, 176] };
  const tiles = (k, names) => `<div class="rack">${names.map((n, i) => { const o = { ...me, [k]: i }, b = box[k]; return `<button data-k="${k}" data-i="${i}" aria-pressed="${me[k] === i}">${AVA.svg(o, signal, /face|beard|hair|glasses/.test(k) ? 'head' : 'whole', b ? `${b[0]} ${AVA.dy(o) + b[1]} ${b[2]} ${b[3]}` : '')}<span>${n}</span></button>` }).join('')}</div>`;
  const tins = (k, list, names) => `<div class="tins">${list.map((c, i) => `<button class="dot" data-k="${k}" data-i="${i}" style="--c:${c}" aria-pressed="${me[k] === i}" aria-label="${names[i]}"></button>`).join('')}</div>`;
  const draw = () => { if (!up) return; const names = AVA.PARTS.find(p => p[0] === part)[2]; fig.innerHTML = AVA.svg(me, signal); fig.style.cssText = view(); tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.p === part));
    racks.innerHTML = part === 'face' ? `<div><p>Skin</p>${tins('skin', AVA.SKIN, AVA.TONE)}</div><div><p>Shape</p>${tiles('face', names)}</div><div><p>Beard</p>${tiles('beard', AVA.BEARD)}</div>` : part === 'hair' ? `<div><p>Colour</p>${tins('tint', AVA.HAIRC, AVA.TINT)}</div><div><p>Style</p>${tiles('hair', names)}</div>` : tiles(part, names) };
  dress = draw; tabs.innerHTML = AVA.PARTS.map(p => `<button data-p="${p[0]}">${p[1]}</button>`).join('');
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { part = b.dataset.p; draw(); tabs.scrollTo({ left: b.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }) } });
  racks.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; me = { ...me, [b.dataset.k]: +b.dataset.i }; draw(); racks.querySelector(`[data-k=${b.dataset.k}][data-i="${b.dataset.i}"]`).focus({ preventScroll: true }) });
  $('#anyone').addEventListener('click', () => { me = AVA.read(RIDERS[++turn % RIDERS.length]); part = 'body'; draw() });
  new IntersectionObserver((l, o) => { if (l.at(-1).isIntersecting) { o.disconnect(); up = true; draw() } }, { rootMargin: '700px 0px' }).observe($('.fit'));
}
{ // the voices of this visitor's own device: one for each kind of English, as the app does it
  const list = $('#voices'), KIND = [['IN', 'Indian'], ['GB', 'British'], ['US', 'American'], ['AU', 'Australian'], ['IE', 'Irish'], ['ZA', 'South African']], JOKE = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i; let found = [], live = -1;
  const show = () => { list.innerHTML = found.map((v, i) => `<button data-i="${i}" aria-pressed="${i === live}">${ic(i === live ? 'stop' : 'play_arrow')}${v.kind} English</button>`).join(''); $('#vnote').textContent = found.length ? 'These voices come from the device you’re using now. Your phone may have others.' : 'This browser has no English voices to play here. Your phone very likely does.' };
  const look = () => { let all = []; try { all = speechSynthesis.getVoices().filter(v => !JOKE.test(v.name)) } catch {} const at = (v, c) => v.lang.replace('_', '-').toUpperCase().startsWith('EN-' + c);
    found = KIND.map(([c, kind]) => { const l = all.filter(v => at(v, c)), voice = l.find(v => v.localService) || l[0]; return voice && { kind, voice } }).filter(Boolean).slice(0, 5); show() };
  list.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (live === i) { live = -1; try { speechSynthesis.cancel() } catch {} return show() }
    live = i; show(); list.children[i].focus({ preventScroll: true }); Sound.say('Speed camera in 300 metres. Yash is low on fuel.', 1, () => { if (live === i) { live = -1; show() } }, found[i].voice) });
  look(); try { speechSynthesis.addEventListener('voiceschanged', () => { if (live < 0) look() }) } catch {}
}

// ---------- downloads: only offered where the files really are ----------
const there = (link, gone) => fetch(link.getAttribute('href'), { method: 'HEAD' }).then(r => { if (!r.ok || /html/.test(r.headers.get('content-type') || '')) throw 0 }).catch(() => { link.style.display = 'none'; gone?.() });
there($('#dlsrc')); there($('#dl'), () => { const n = $('#dlnote'); n.hidden = false; n.textContent = 'This is a preview of the website. Ask the rider who sent it for the app file, BRC-0.9.apk.' });
}

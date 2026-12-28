// Sample map: a made-up loop road. The real app would draw Google Maps or OpenStreetMap here and place riders by GPS.
const MAP = (() => {
  const KM = 150; // drawing units per km of road
  const P = [[180, 620], [150, 430], [260, 300], [420, 330], [520, 210], [690, 150], [860, 220], [900, 360], [1060, 400], [1220, 330], [1330, 470], [1270, 640], [1100, 660], [1040, 800], [880, 880], [730, 790], [600, 830], [470, 940], [300, 880], [280, 740]];
  const curve = (p, closed) => { const n = p.length, g = i => closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]; let d = `M${p[0]}`; for (let i = 0; i < (closed ? n : n - 1); i++) { const [a, b, c, e] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c}` } return d };
  const blob = (x, y, r, k = 0) => curve([0, 1, 2, 3, 4, 5, 6].map(i => { const a = i / 7 * 6.283 + k, q = r * (.78 + .3 * Math.sin(i * 2.4 + k * 3)); return [x + Math.cos(a) * q * 1.25, y + Math.sin(a) * q] }), 1) + 'z';
  const minor = [[[-200, 520], [160, 520], [420, 560], [700, 500], [980, 560], [1290, 560], [1700, 520]], [[430, -200], [470, 150], [440, 330], [500, 560], [470, 940], [520, 1400]], [[1000, -200], [980, 100], [900, 330], [860, 560], [880, 880], [820, 1400]], [[-200, 220], [260, 300], [560, 420], [900, 380]], [[1100, 660], [1240, 820], [1700, 900]], [[180, 620], [-60, 780], [-200, 1000]], [[1220, 330], [1300, 100], [1500, -200]], [[600, 830], [660, 1050], [900, 1400]]];
  const PINS = [[560, 158, 'local_gas_station'], [1010, 345, 'local_cafe'], [1375, 560, 'local_gas_station'], [960, 915, 'restaurant'], [410, 985, 'wc'], [100, 540, 'local_cafe']];
  const pin = (x, y, i) => `<g transform="translate(${x} ${y}) scale(.62)"><path d="M-13-15h26v26h-26z" fill="#0b57a4" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/><text y="7" text-anchor="middle" font-size="19" fill="#fff" style="font-family:'Material Symbols Rounded';font-feature-settings:'liga'">${i}</text></g>`;
  const html = () => `<svg id="msvg" aria-hidden="true"><g id="cam"><path d="M-900-900h3200v2900h-3200z" fill="var(--g1)"/>
<g fill="var(--g2)">${[[330, 110, 150, 1], [700, 340, 120, 2], [1180, 180, 130, .5], [60, 760, 140, 3], [680, 1000, 170, 1.4], [1230, 860, 120, 2.2], [350, 620, 90, .2], [1500, 420, 170, 1], [-120, 330, 150, 2]].map(b => `<path d="${blob(...b)}"/>`).join('')}</g>
<g fill="var(--g3)"><path d="${blob(1000, 690, 74, 1)}"/><path d="${blob(620, 640, 86, 2.6)}"/></g><path d="${curve([[-300, 60], [80, 180], [330, 420], [560, 640], [780, 660], [1000, 690], [1240, 740], [1800, 640]])}" fill="none" stroke="var(--g3)" stroke-width="17"/>
<g fill="none" stroke="var(--g4)" stroke-width="5" stroke-linecap="round">${minor.map(m => `<path d="${curve(m)}"/>`).join('')}</g>
<path d="${curve(P, 1)}" fill="none" stroke="#121416" stroke-width="11"/><path id="route" d="${curve(P, 1)}" fill="none" stroke="#f7bf16" stroke-width="6"/>
${PINS.map(p => pin(...p)).join('')}</g></svg><div id="mk"></div>`;
  let L = 0, R, places;
  const len = () => { if (!R) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', curve(P, 1)); L = p.getTotalLength(); R = p } return L / KM };
  const at = km => { const r = document.querySelector('#route'); len(); return r.getPointAtLength(((km * KM) % L + L) % L) };
  // the next place of each kind along the road, nearest first
  const next = pos => {
    const n = len(); places ||= PINS.map(([x, y, icon]) => { let best = 1e9, km = 0; for (let u = 0; u < L; u += 5) { const p = R.getPointAtLength(u), d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < best) { best = d; km = u / KM } } return { icon, km } });
    const seen = {}; return places.map(p => ({ icon: p.icon, p: p.km, d: (((p.km - pos) % n) + n) % n })).filter(p => p.d > .3).sort((a, b) => a.d - b.d).filter(p => !seen[p.icon] && (seen[p.icon] = 1))
  };
  // riders: [{id,k,html,cls}], pos: your place along the road in km
  function draw(box, riders, pos, jump, spots = [], zoom = 0) {
    const w = box.clientWidth, h = box.clientHeight, left = Math.min(166, w * .45), top = 66, all = [...riders, ...spots], pts = all.map(r => at(pos + r.k)), fit = pts.filter((_, i) => !all[i].spot || all[i].fit);
    if (!w || !pts.length) return;
    const xs = fit.map(p => p.x), ys = fit.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const side = fit.length > riders.length ? 44 : 0, y = all.findIndex(r => r.me), z = zoom || Math.max(.3, Math.min(1.9, (w - left - 74 - side) / Math.max(1, x1 - x0), (h - top - 130) / Math.max(1, y1 - y0))), sx = left + (w - left - side) / 2, sy = top + (h - top - 64) / 2 + 4, cx = zoom ? pts[y].x : (x0 + x1) / 2, cy = zoom ? pts[y].y : (y0 + y1) / 2; draw.z = z;
    box.classList.toggle('jump', !!jump);
    document.querySelector('#cam').style.transform = `translate(${sx}px,${sy}px) scale(${z}) translate(${-cx}px,${-cy}px)`;
    const mk = document.querySelector('#mk'), keep = new Set(all.map(r => r.id));
    for (const e of [...mk.children]) if (!keep.has(e.dataset.m)) e.remove();
    all.forEach((r, i) => { const X = sx + z * (pts[i].x - cx), Y = sy + z * (pts[i].y - cy); let e = [...mk.children].find(e => e.dataset.m === r.id); if (!e) { e = document.createElement(r.me ? 'div' : 'button'); e.dataset.m = r.id; if (!r.me) { e.dataset.a = r.act || 'rider:' + r.id; e.setAttribute('aria-label', r.label || 'Message ' + r.id) } mk.append(e); e.style.transition = 'none' } else e.style.transition = ''; e.className = 'm ' + r.cls; if (e._h !== r.html) e.innerHTML = e._h = r.html; e.style.transform = `translate(${X}px,${Y}px)`; if (r.spot) e.style.visibility = X < 0 || Y < 30 || X > w || Y > h ? 'hidden' : '' });
    if (jump) { box.offsetWidth; requestAnimationFrame(() => box.classList.remove('jump')) }
  }
  return { html, draw, len, next };
})();

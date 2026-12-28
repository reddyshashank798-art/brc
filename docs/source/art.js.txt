// Drawings: bikes, riders, helmets and the moving landscape, seen through a rider's visor: dark shapes, thin lines of light. All facing right.
const ART = (() => {
  const line = (p, w, c, x = '') => `<path d="M${p}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
  const fill = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
  const DARK = '#26343e', METAL = '#b9cbd6', STEEL = '#6b7f8c';
  const wheel = (x, y, r) => `<g class="wh"><circle cx="${x}" cy="${y}" r="${r}" fill="#0a1015"/><circle cx="${x}" cy="${y}" r="${r - .7}" fill="none" stroke="#7fa9c2" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r="${r * .7}" fill="#13202a" stroke="${METAL}" stroke-width="2"/>${[0, 60, 120].map(a => `<path d="M${x - r * .68} ${y}h${r * 1.36}" transform="rotate(${a} ${x} ${y})" stroke="${METAL}" stroke-width="2.2"/>`).join('')}<circle cx="${x}" cy="${y}" r="${r * .24}" fill="#e3e7e9"/></g>`;
  const helmet = (x, y, c) => `<g transform="translate(${x} ${y + 3}) scale(.76)">${fill('M-13 0C-13-9-7-14 1-14S14-8 14-1L13 7C11 12 4 13-3 12-10 11-13 7-13 0z', c)}${fill('M-13 0C-13-9-7-14 1-14-6-9-8-2-7 11-11 9-13 6-13 0z', '#000', 'opacity=".22"')}${line('2-11.500C7-11 11-8 12-5', 2.4, '#fff', 'opacity=".75"')}${fill('M3-5H14C15-1 14 4 12 6H4C1 3 1-2 3-5z', '#10161a')}${line('7-2h5', 2, '#8fd0ea')}</g>`;
  const rider = (o, c) => {
    const [hx, hy] = o.hip, [sx, sy] = o.sh, mid = t => [hx + (sx - hx) * t, hy + (sy - hy) * t], a = mid(.42);
    return {
      torso: line(`${hx} ${hy}L${sx} ${sy + 1}`, 16, '#40505c') + line(`${hx - 4} ${hy}L${sx - 5} ${sy + 2}`, 6, '#000', 'opacity=".28"') + line(`${sx - 5} ${sy - 2}L${sx + 5} ${sy + 1}`, 4, c),
      front: line(`${hx} ${hy + 2}L${o.knee}L${o.foot}`, 8.5, '#2c3b46') + line(`${hx + 4} ${hy}L${o.knee}`, 2, '#fff', 'opacity=".14"') + line(`${o.foot}l8 2`, 6, '#18232b') +
        line(`${sx} ${sy + 3}L${o.elbow}L${o.hand}`, 6.5, '#546773') + line(`${sx + 2} ${sy + 3}L${o.elbow}`, 1.8, c) + `<circle cx="${o.hand.split(' ')[0]}" cy="${o.hand.split(' ')[1]}" r="3.6" fill="#1b2830"/>` + helmet(...o.head, c)
    };
  };
  // the headlight fades out, so it looks like light and not like paper
  const beam = (x, y) => `<defs><linearGradient id="bm"><stop stop-color="#fff3c4"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs><path class="beam" d="M${x} ${y - 3}L${x + 74} ${y - 8}V${y + 46}z" fill="url(#bm)"/>`;
  const TYPES = {
    classic: ['Classic', c => {
      const r = rider({ hip: [52, 57], sh: [61, 33], elbow: '77 47', hand: '94 40', knee: '80 66', foot: '73 90', head: [67, 14] }, c);
      return beam(117, 54) + wheel(32, 89, 21) + wheel(118, 89, 21) + line('9 82A24 24 0 0 1 49 71', 6, c) + line('100 72A24 24 0 0 1 137 77', 6, c) +
        line('32 89L62 80', 5, STEEL) + line('37 84L45 62', 4, METAL) + line('118 89L102 47', 6, METAL) + fill('M55 66h33l-4 27H60z', '#3b4146') + [71, 77, 83].map(y => line(`62 ${y}h20`, 2, '#8d959a')).join('') +
        line('78 84C78 95 72 97 64 97H16', 6, METAL) + line('60 98H18', 2, '#fff', 'opacity=".6"') + r.torso + fill('M24 60C36 55 50 57 66 63L62 70C48 69 34 69 26 67z', DARK) + fill('M60 66C61 52 76 47 90 50 98 52 102 57 103 62L95 70H62z', c) + line('70 55C77 52 85 52 92 54', 3, '#fff', 'opacity=".55"') + fill('M66 66h28l-3 4H63z', '#000', 'opacity=".25"') +
        line('103 50L99 40L91 39', 4, '#121416') + `<circle cx="111" cy="54" r="8" fill="${METAL}"/>` + fill('M112 46a8 8 0 0 1 0 16z', '#fff6c2') + `<rect x="10" y="66" width="7" height="6" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    sport: ['Sport', c => {
      const r = rider({ hip: [47, 52], sh: [73, 37], elbow: '86 56', hand: '100 54', knee: '74 66', foot: '57 84', head: [88, 25] }, c);
      return beam(124, 62) + wheel(32, 89, 21) + wheel(120, 89, 21) + line('32 89L64 78', 7, '#4a5157') + line('120 89L107 58', 7, '#c9a227') + line('62 86L26 73', 9, '#555c62') + line('34 76L27 73', 9, '#22272b') + r.torso +
        fill('M6 52L46 56 64 64 52 73 32 66z', c) + fill('M20 55L48 55 62 60 40 62z', DARK) + fill('M58 66C64 52 84 47 100 47L122 60 116 72 101 91 66 95 60 78z', c) + fill('M66 95L62 82 96 76 116 72 101 91z', '#000', 'opacity=".28"') + line('70 62L104 58', 4, '#fff', 'opacity=".8"') + line('66 70L92 67', 3, '#fff', 'opacity=".45"') +
        fill('M99 47C104 39 109 40 112 43L121 59z', '#bfe6f5', 'opacity=".85"') + fill('M111 60L123 61 119 67 112 66z', '#fff6c2') + line('104 74A24 24 0 0 1 134 72', 6, c) + `<rect x="4" y="52" width="6" height="5" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    tourer: ['Tourer', c => {
      const r = rider({ hip: [52, 53], sh: [59, 30], elbow: '76 45', hand: '95 40', knee: '79 62', foot: '70 86', head: [65, 12] }, c);
      return beam(122, 59) + wheel(32, 88, 22) + wheel(120, 88, 22) + line('32 88L64 76', 6, STEEL) + line('120 88L105 48', 7, METAL) + fill('M56 66h34l-6 28H62z', '#3b4146') + fill('M58 92h30l-6 6H64z', METAL) + line('60 88L30 76', 7, METAL) + r.torso +
        fill('M22 56L54 58 66 64 60 70 24 66z', DARK) + `<rect x="8" y="34" width="29" height="22" rx="4" fill="#3a4045"/><path d="M8 43h29" stroke="${METAL}" stroke-width="2.500"/>` + `<rect x="16" y="62" width="32" height="22" rx="4" fill="${METAL}"/><path d="M16 69h32" stroke="${STEEL}" stroke-width="2"/>` +
        fill('M57 66C59 51 74 45 91 48L106 53 135 62 114 66 98 74H62z', c) + fill('M62 74L66 67 114 66 98 74z', '#000', 'opacity=".25"') + line('72 54C80 51 90 52 99 56', 3, '#fff', 'opacity=".55"') + fill('M103 53L99 26C105 27 109 32 113 56z', '#bfe6f5', 'opacity=".8"') + line('104 50L100 41L92 40', 4, '#121416') + fill('M111 56L123 59 119 65 111 63z', '#fff6c2') + `<rect x="6" y="58" width="7" height="6" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    cruiser: ['Cruiser', c => {
      const r = rider({ hip: [45, 63], sh: [46, 39], elbow: '66 52', hand: '87 40', knee: '80 65', foot: '104 89', head: [50, 20] }, c);
      return beam(117, 52) + wheel(33, 90, 20) + wheel(131, 90, 20) + line('131 90L104 40', 6, METAL) + line('125 90L99 44', 2.6, STEEL) + line('33 90L66 86', 6, STEEL) + fill('M58 68h36l4 22H56z', '#2a3034') +
        line('74 88L66 70', 11, '#9aa2a7') + line('82 88L92 70', 11, '#9aa2a7') + [73, 78, 83].map(y => line(`${61 + (y - 73) * .4} ${y + 1}l9-4M${86 - (y - 73) * .4} ${y - 3}l9 4`, 1.6, '#4b5359')).join('') + `<circle cx="78" cy="90" r="8" fill="${METAL}"/><circle cx="78" cy="90" r="3.500" fill="#5b6368"/>` +
        line('86 90C88 101 76 102 64 102H7', 5.5, METAL) + line('70 92C68 96 62 95 56 95H12', 5, '#dfe4e6') + r.torso +
        fill('M9 88C8 68 24 62 42 66L62 71 60 79 50 77C37 71 23 75 17 91z', c) + fill('M24 62C36 68 52 69 64 63L66 71C52 77 36 75 25 69z', DARK) + fill('M57 68C60 55 76 48 92 50L106 57 97 69 68 73z', c) + line('68 58C76 53 84 52 92 54', 3, '#fff', 'opacity=".55"') + fill('M62 68L68 73 97 69 101 64z', '#000', 'opacity=".25"') +
        line('111 78A23 23 0 0 1 149 76', 5.5, c) + line('104 42L98 29L88 38', 4, '#121416') + `<circle cx="112" cy="51" r="8.500" fill="${METAL}"/>` + fill('M113 42.500a8.500 8.500 0 0 1 0 17z', '#fff6c2') + `<rect x="4" y="76" width="7" height="6" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    naked: ['Naked', c => {
      const r = rider({ hip: [47, 53], sh: [64, 33], elbow: '81 49', hand: '98 42', knee: '76 66', foot: '60 86', head: [74, 16] }, c);
      return beam(121, 54) + wheel(32, 89, 21) + wheel(120, 89, 21) + line('32 89L64 80', 7, '#4a5157') + line('120 89L105 46', 7, '#c9a227') + fill('M60 68h34l6 10-10 18H64z', '#3b4146') + line('66 76h24M65 82h26M66 88h22', 2, '#7c858b') + `<circle cx="84" cy="86" r="6.500" fill="#59636a"/>` +
        line('82 95L62 97L42 90', 7, '#555c62') + line('48 92L41 89', 8, '#22272b') + r.torso + line('62 68L80 80L98 58M80 80L68 92', 3, c) +
        fill('M12 45L44 53 64 61 50 66 26 58z', DARK) + fill('M12 45L36 51 48 60 26 57z', c) + fill('M57 63L64 49 88 43 107 51 100 65 70 70z', c) + fill('M94 56L113 53 106 74 95 70z', '#1f2529') + fill('M94 56L113 53 111 60 95 63z', c) + fill('M62 64L70 70 100 65 103 59z', '#000', 'opacity=".25"') + line('70 53L88 48', 3, '#fff', 'opacity=".6"') +
        line('104 74A24 24 0 0 1 134 73', 5, DARK) + line('106 47L101 38L93 41', 4, '#121416') + line('101 38L106 29', 2.4, '#121416') + `<ellipse cx="108" cy="27" rx="5.500" ry="3.500" fill="#2b3237"/>` + fill('M107 45L119 50 118 59 108 58z', '#22282c') + fill('M113 48L120 51 119 58 112 57z', '#fff6c2') + `<rect x="8" y="43" width="7" height="4" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    scooter: ['Scooter', c => {
      const r = rider({ hip: [43, 55], sh: [50, 32], elbow: '68 47', hand: '97 42', knee: '76 62', foot: '80 87', head: [56, 14] }, c);
      return beam(120, 52) + wheel(36, 95, 15) + wheel(118, 95, 15) + line('118 95L108 52', 6, METAL) + r.torso + fill('M8 70C22 58 48 58 62 65L68 94H54A18 18 0 0 0 18 90L10 84z', c) + fill('M8 70C22 62 48 62 63 70L64 76C44 70 22 72 9 79z', '#fff', 'opacity=".3"') + fill('M62 88H102V96H62z', '#33393e') + fill('M93 96L103 48H113L121 76 134 86 131 91C122 80 112 80 105 96z', c) + fill('M93 96L103 48H107L99 96z', '#000', 'opacity=".25"') + fill('M12 60C26 54 48 54 64 61L62 67H14z', DARK) + line('107 50L103 41L95 41', 4, '#121416') + `<circle cx="113" cy="52" r="7" fill="${METAL}"/>` + fill('M114 45a7 7 0 0 1 0 14z', '#fff6c2') + `<rect x="5" y="72" width="7" height="6" rx="2" fill="#ff3b30"/>` + r.front;
    }],
    // somebody who follows the group in a car
    car: ['Car', c => beam(148, 78) +
      fill('M3 95L4 78C5 71 9 69 18 67L38 50C41 47 45 45.500 50 45.500H88C94 45.500 98 47 102 50L118 65C133 67 146 70 151 77L153 95z', c) + fill('M3 95L4 87H152L153 95z', '#0a1015', 'opacity=".55"') + fill('M18 67L38 50C41 47 45 45.500 50 45.500H88C94 45.500 98 47 102 50L104 52H50C44 52 41 54 38 57L28 67z', '#000', 'opacity=".22"') +
      fill('M32 66L45 54C47 52 50 51 53 51H70V66z', '#10161a') + fill('M75 51H89C92 51 95 52 97 54L109 66H75z', '#10161a') +
      fill('M80 66C80 62 84 61 89 61S97 62 98 66z', '#40505c') + `<circle cx="89" cy="57" r="4.500" fill="#546773"/>` + line('36 64L47 54', 1.8, '#bfe6f5', 'opacity=".6"') + line('102 63L94 55', 1.8, '#bfe6f5', 'opacity=".6"') +
      line('72.500 52V86', 1.4, '#000', 'opacity=".45"') + line('8 74C44 70 100 69 146 76', 2, '#fff', 'opacity=".5"') + line('60 75h8M79 75h8', 2, '#fff', 'opacity=".75"') + line('46 88H110', 3, '#22282c') +
      fill('M136 71L149 75 146 79 134 77z', '#fff6c2') + fill('M4 77L16 74 15 78 4 81z', '#ff3b30') + line('142 87H152', 3, '#22282c') +
      fill('M13 95A20 20 0 0 1 53 95z', '#0a1015') + fill('M101 95A20 20 0 0 1 141 95z', '#0a1015') + wheel(33, 94, 16) + wheel(121, 94, 16)]
  };
  const bike = (t, c) => `<svg class="bk" viewBox="0 -4 156 116" aria-hidden="true">${(TYPES[t] || TYPES.classic)[1](c)}</svg>`;

  // landscape: each layer repeats every 800px so it can roll forever. Hills are stacked contour lines; each one hides what lies behind it
  const T = 800, v = n => `var(--${n})`, shape = (x, parts) => parts.reduce((y, [amp, k, ph, sharp]) => { const w = Math.sin(2 * Math.PI * k * x / T + ph); return y + amp * (sharp ? 1 - Math.abs(w) : w) }, 0);
  const layer = (body, sec) => `<svg class="L" style="animation-duration:${sec}s" viewBox="0 0 1600 300" aria-hidden="true"><g>${body}</g><g transform="translate(800 0)">${body}</g></svg>`;
  const hills = (base, parts, n, gap, flat, ink, paint, dash) => [...Array(n)].map((_, i) => { let d = ''; for (let x = 0; x <= T; x += 8) d += `${x ? 'L' : 'M'}${x} ${(base + i * gap - shape(x, parts) * (1 - i * flat)).toFixed(1)}`; return `<path d="${d}V300H0z" fill="${v(paint)}"/><path d="${d}" fill="none" stroke="${v(ink)}" stroke-width="${i ? 1 : 1.5}" opacity="${(1 - i * .55 / n).toFixed(2)}" ${dash && i % 2 ? 'stroke-dasharray="10 8"' : ''}/>` }).join('');
  const thin = (d, w = 1.2, x = '') => `<path d="${d}" fill="none" stroke="${v('l3')}" stroke-width="${w}" ${x}/>`;
  const pole = x => thin(`M${x} 292V168M${x - 14} 178h28M${x - 9} 188h18`, 1.4), wire = (x, y) => thin(`M${x} ${y}Q${x + 133} ${y + 22} ${x + 266.700} ${y}`, .8, 'opacity=".7"');
  // road posts with a reflector, like the ones on the website
  const post = x => `<path d="M${x} 300v-34h6v34z" fill="${v('m3')}" stroke="${v('l3')}" stroke-width="1"/><path d="M${x + .5} 271h5v7h-5z" fill="${v('rf')}"/>`;
  const land = () =>
    layer(hills(196, [[70, 1, .5, 1], [30, 5, 1.2, 1], [6, 6, 0]], 4, 15, .14, 'l1', 'm1'), 150) +
    layer(hills(238, [[24, 2, 1], [10, 3, 2.4], [3, 7, 0]], 5, 10, .15, 'l2', 'm2', 1), 46) +
    layer([0, 266.7, 533.3].map(x => wire(x, 180) + wire(x, 190)).join('') + [0, 266.7, 533.3].map(pole).join('') + thin('M0 291H800', 1) + thin('M0 284H800', 1) + [...Array(10)].map((_, i) => thin(`M${i * 80 + 40} 282v18`, 1.6)).join('') + [80, 280, 480, 680].map(post).join(''), 11);
  return { bike, land, TYPES };
})();

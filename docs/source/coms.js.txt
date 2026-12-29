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

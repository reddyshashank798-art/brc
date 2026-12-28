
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

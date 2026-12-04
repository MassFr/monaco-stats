header('classements.html');
let comp = 'all';
const maxMin = c => { const ms = playedMatches().filter(m => m.comp !== 'AM' && (c === 'all' || m.comp === c)); return Math.max(90, ms.length * 90); };
function render() {
  const pros = proPlayers(), cap = maxMin(comp);
  const elig = pros.filter(p => (st(p, SEASON, comp).min || 0) >= .25 * cap).map(p => ({ p, v: impact(p, SEASON, comp) })).sort((a, b) => b.v - a.v);
  $('#tots').textContent = `${SEASON} · ${COMPS.find(c => c[0] === comp)[1]}`;
  /* XI */
  const pick = (code, n) => elig.filter(e => e.p.posCode === code).slice(0, n);
  let xi = { G: pick('G', 1), D: pick('D', 4), M: pick('M', 3), A: pick('A', 3) };
  const used = new Set(Object.values(xi).flat().map(e => e.p));
  for (const [k, n] of [['D', 4], ['M', 3], ['A', 3]]) while (xi[k].length < n) { const e = elig.find(e => !used.has(e.p) && e.p.posCode !== 'G'); if (!e) break; xi[k].push(e); used.add(e.p); }
  const c = $('#xi'), x = c.getContext('2d'); const { P } = drawPitch(x, c.width, c.height, 26, true);
  const hits = [];
  const ys = { G: 98, D: 80, M: 58, A: 32 };
  Object.entries(xi).forEach(([k, arr]) => arr.forEach((e, i) => {
    const [px, py] = P(68 * (i + 1) / (arr.length + 1), ys[k]);
    x.beginPath(); x.arc(px, py, 34, 0, 7); x.fillStyle = '#d6142b'; x.fill(); x.lineWidth = 4; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 26px Inter,Arial'; x.fillText(e.p.number ?? '', px, py);
    x.font = '700 21px Inter,Arial'; const nm = e.p.last; const w = x.measureText(nm).width + 16;
    x.fillStyle = 'rgba(0,0,0,.6)'; x.beginPath(); x.roundRect(px - w / 2, py + 40, w, 30, 7); x.fill(); x.fillStyle = '#fff'; x.fillText(nm, px, py + 56);
    x.fillStyle = '#ffd23f'; x.font = '800 18px Inter,Arial'; x.fillText(nf(e.v, 1), px + 38, py - 30);
    hits.push({ px, py, p: e.p });
  }));
  c.onclick = ev => { const r = c.getBoundingClientRect(), k = c.width / r.width, X = (ev.clientX - r.left) * k, Y = (ev.clientY - r.top) * k; const h = hits.find(h => Math.hypot(h.px - X, h.py - Y) < 40); if (h) location.href = playerLink(h.p); };
  c.style.cursor = 'pointer';
  $('#imp').innerHTML = `<tr><th>#</th><th>Joueur</th><th>Poste</th><th class="r">Min</th><th class="r">Indice</th><th style="width:28%"></th></tr>` + elig.map((e, i) => `<tr><td>${i + 1}</td><td>${photoTag(e.p)} <a class="lnk" href="${playerLink(e.p)}">${esc(e.p.name)}</a></td><td><span class="pos-chip">${e.p.posCode}</span></td><td class="r">${st(e.p, SEASON, comp).min}</td><td class="r"><span class="note ${noteClass(e.v)}">${nf(e.v, 1)}</span></td><td><div class="pctbar"><i style="width:${(e.v - 5) * 20}%"></i></div></td></tr>`).join('');
  /* leaders */
  const L = [['Buts', 'goals'], ['Passes décisives', 'assists'], ['Buts + passes déc. / 90', s => per90((s.goals || 0) + (s.assists || 0), s.min), 2], ['Tirs / 90', s => per90(s.shots, s.min), 2], ['Passes clés / 90', s => per90(s.keyPasses, s.min), 2], ['Précision des passes', 'passPct', 0, '%'], ['Duels gagnés', 'duelsWon'], ['% de duels gagnés', 'duelsPct', 0, '%'], ['Ballons récupérés / 90', s => per90(s.recoveries, s.min), 2], ['Interceptions', 'interceptions'], ['Duels aériens gagnés', 'aerialsWon'], ['Minutes', 'min']];
  if (D.meta.xg && (comp === 'all' || comp === 'L1')) L.splice(3, 0, ['xG en L1 (xgstat)', () => 0, 2], ['Note moyenne L1 (xgstat)', () => 0, 1]);
  $('#leaders').innerHTML = L.map(([l, k, d, u], i) => `<div class="card"><h2>${l}</h2><svg id="ld${i}" width="100%"></svg></div>`).join('');
  L.forEach(([l, k, d, u], i) => { const f = typeof k === 'function' ? k : s => s[k] || 0; const minReq = typeof k === 'function' || u ? 180 : 0;
    if (l.includes('xgstat')) { const key = l.startsWith('xG') ? 'xG' : 'rating'; hbars($('#ld' + i), pros.filter(p => p.xg?.[key] && (key === 'xG' || p.xg.minutes >= 270)).map(p => ({ label: p.name.length > 17 ? p.first[0] + '. ' + p.last : p.name, v: +p.xg[key].toFixed(d), href: playerLink(p) })).sort((a, b) => b.v - a.v).slice(0, 5), { fmt: v => nf(v, d) }); return; }
    hbars($('#ld' + i), pros.filter(p => (st(p, SEASON, comp).min || 0) >= minReq).map(p => ({ label: p.name.length > 17 ? p.first[0] + '. ' + p.last : p.name, v: +f(st(p, SEASON, comp)).toFixed(d || 0), href: playerLink(p) })).filter(e => e.v > 0).sort((a, b) => b.v - a.v).slice(0, 5), { fmt: v => nf(v, d || 0) + (u ? ' ' + u : '') }); });
  /* minutes share */
  const ms = pros.map(p => ({ label: p.name.length > 17 ? p.first[0] + '. ' + p.last : p.name, v: Math.round(100 * (st(p, SEASON, comp).min || 0) / cap), href: playerLink(p) })).filter(e => e.v > 0).sort((a, b) => b.v - a.v);
  hbars($('#mins'), ms, { fmt: v => v + ' %' });
}
compTabs($('#ctabs'), COMPS.filter(([c]) => c === 'all' || proPlayers().some(p => p.seasons[SEASON]?.[c]?.min)), 'all', c => { comp = c; render(); });
render();
/* players of each month */
(function () {
  const played = playedMatches().filter(m => m.comp !== 'AM');
  const months = [...new Set(played.map(m => m.date.slice(0, 7)))].reverse();
  $('#months').innerHTML = `<tr><th>Mois</th><th>Joueur</th><th class="r">Buts</th><th class="r">Min</th><th>Dauphin</th></tr>` + months.map(mo => {
    const r = proPlayers().map(p => { const xs = matchesOf(p).filter(x => x.m.comp !== 'AM' && x.m.date.startsWith(mo)); const g = xs.reduce((a, x) => a + x.goals, 0), mi = xs.reduce((a, x) => a + x.min, 0); return { p, g, mi, s: 3 * g + mi / 90 }; }).sort((a, b) => b.s - a.s);
    const [y, m] = mo.split('-');
    return r[0]?.s ? `<tr><td>${MONTHS[LANG][+m - 1]} ${y}</td><td>${photoTag(r[0].p)} <a class="lnk" href="${playerLink(r[0].p)}">${esc(r[0].p.name)}</a></td><td class="r">${r[0].g}</td><td class="r">${r[0].mi}</td><td class="small">${esc(r[1]?.p.name || '')}</td></tr>` : '';
  }).join('');
})();

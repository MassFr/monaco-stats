header('jeunes.html');
$('#seas').textContent = SEASON;
const acad = D.players.filter(p => p.group !== 'pro');
const groups = [['u19', 'U19'], ['u17', 'U17'], ['elite', 'Groupe élite']].filter(([g]) => acad.some(p => p.group === g));
$('#hk').innerHTML = [...groups.map(([g, l]) => [l, acad.filter(p => p.group === g).length + ' joueurs']), ['Avec les pros', acad.filter(p => p.matches.length).length + ' joueurs'], ['Formés au club (pros)', proPlayers().filter(p => p.homegrown).length + ' joueurs']]
  .map(([l, v]) => `<div><div style="font-size:12px;opacity:.8;text-transform:uppercase;letter-spacing:.6px">${l}</div><div style="font-size:26px;font-weight:800">${v}</div></div>`).join('');
const deb = acad.filter(p => p.matches.length).map(p => ({ p, ms: matchesOf(p) })).sort((a, b) => b.ms.length - a.ms.length);
$('#debut').innerHTML = deb.length ? `<table><tr><th>Joueur</th><th>Groupe</th><th class="r">Matchs</th><th class="r">Min</th><th class="r">Buts</th><th>1er match</th></tr>${deb.map(({ p, ms }) => `<tr><td>${photoTag(p)} <a class="lnk" href="${playerLink(p)}">${esc(p.name)}</a></td><td>${groupName(p.group)}</td><td class="r">${ms.length}</td><td class="r">${ms.reduce((a, x) => a + x.min, 0)}</td><td class="r">${ms.reduce((a, x) => a + x.goals, 0)}</td><td class="small"><a href="${matchLink(ms[0].m)}">${esc(ms[0].m.opponent)} · ${fdate(ms[0].m.date)}</a></td></tr>`).join('')}</table>` : '<div class="empty">Aucun pour l\'instant.</div>';
const cap = Math.max(90, playedMatches().filter(m => m.comp !== 'AM').length * 90);
const hg = proPlayers().filter(p => p.homegrown);
hbars($('#hg').appendChild(document.createElementNS(NS, 'svg')), hg.map(p => ({ label: p.name.length > 17 ? p.first[0] + '. ' + p.last : p.name, v: Math.round(100 * (st(p).min || 0) / cap), href: playerLink(p) })).sort((a, b) => b.v - a.v), { fmt: v => v + ' %' });
$('#hg svg').setAttribute('width', '100%');
let g = groups[0][0], pf = 'all';
const render = () => { $('#squad').innerHTML = acad.filter(p => p.group === g && (pf === 'all' || p.posCode === pf)).sort((a, b) => 'GDMA'.indexOf(a.posCode) - 'GDMA'.indexOf(b.posCode) || a.last.localeCompare(b.last))
  .map(p => pcard(p, ['Âge', p.age ? p.age + ' ans' : '–'], [p.matches.length ? 'Matchs pros' : 'Nat.', p.matches.length || esc((p.nationality || '–').slice(0, 12))])).join(''); };
compTabs($('#gtabs'), groups, g, x => { g = x; render(); });
compTabs($('#ptabs'), [['all', 'Tous'], ['G', 'Gardiens'], ['D', 'Défenseurs'], ['M', 'Milieux'], ['A', 'Attaquants']], 'all', x => { pf = x; render(); });
render();
/* ages */
(function () {
  const ages = {}; acad.forEach(p => { if (p.age) ages[p.age] = (ages[p.age] || 0) + 1; });
  const ks = Object.keys(ages).map(Number).sort((a, b) => a - b), mx = Math.max(...Object.values(ages)), S = $('#ages');
  S.setAttribute('viewBox', `0 0 ${ks.length * 70 + 20} 170`); S.style.maxWidth = '700px';
  ks.forEach((a, i) => { const h = 120 * ages[a] / mx; svgEl(S, 'rect', { x: 20 + i * 70, y: 140 - h, width: 44, height: h, rx: 6, fill: '#d6142b' }); svgEl(S, 'text', { x: 42 + i * 70, y: 134 - h, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: cssVar('--ink') }, ages[a]); svgEl(S, 'text', { x: 42 + i * 70, y: 160, 'text-anchor': 'middle', 'font-size': 12, fill: cssVar('--muted') }, a + ' ans'); });
})();

/* ---------- résultats des équipes de jeunes (asmonaco.com) ---------- */
(function () {
  const Y = D.youth || {}, keys = ['u19', 'u17', 'elite'].filter(k => Y[k] && (Y[k].results.length || Y[k].fixtures.length));
  if (!keys.length) return;
  const mon = t => /monaco/i.test(t || ''), cl = t => (t || '').replace(/\s+U\d\d$/, '').replace(/^AS MONACO$/, 'AS Monaco');
  const show = k => {
    const T = Y[k], R = T.results.map(r => { const home = mon(r.home), gf = home ? r.hg : r.ag, ga = home ? r.ag : r.hg; return { ...r, home, gf, ga, opp: cl(home ? r.away : r.home), res: gf > ga ? 'V' : gf < ga ? 'D' : 'N' }; });
    const off = R.filter(r => r.comp !== 'Amical'), c = x => off.filter(r => r.res === x).length;
    $('#yt').textContent = `Bilan ${T.label}`;
    $('#yd').textContent = `${off.length} matchs officiels cette saison (${[...new Set(off.map(r => r.comp.split(' - ')[0]))].join(', ')})${R.length > off.length ? ` + ${R.length - off.length} amicaux` : ''}.`;
    const gf = off.reduce((a, r) => a + r.gf, 0), ga = off.reduce((a, r) => a + r.ga, 0);
    $('#ykpi').innerHTML = [['Victoires', c('V')], ['Nuls', c('N')], ['Défaites', c('D')], ['Buts marqués', gf], ['Buts encaissés', ga], ['Moy. buts / match', off.length ? nf(gf / off.length, 1) : '–']]
      .map(([l, v]) => `<div><div class="small">${l}</div><div style="font-size:24px;font-weight:800">${v}</div></div>`).join('');
    const col = { V: 'var(--green)', N: '#9aa0a8', D: 'var(--red)' };
    $('#yform').innerHTML = `<div class="small" style="margin-bottom:6px">Forme (5 derniers)</div>` + R.slice(0, 5).reverse().map(r => `<span title="${esc(r.opp)} ${r.gf}-${r.ga}" style="display:inline-flex;width:28px;height:28px;border-radius:7px;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:13px;margin-right:5px;background:${col[r.res]}">${r.res}</span>`).join('');
    const S = document.createElementNS(NS, 'svg'); $('#ygoals').innerHTML = '<div class="small" style="margin-bottom:6px">Buts marqués / encaissés, match par match</div>'; $('#ygoals').append(S);
    const L = R.slice().reverse(), w = 640, h = 130, bw = Math.max(6, Math.min(28, (w - 40) / Math.max(1, L.length) - 6)), mx = Math.max(3, ...L.map(r => Math.max(r.gf, r.ga)));
    S.setAttribute('viewBox', `0 0 ${w} ${h + 20}`); S.setAttribute('width', '100%');
    svgEl(S, 'line', { x1: 20, x2: w - 10, y1: h / 2 + 10, y2: h / 2 + 10, stroke: cssVar('--line') });
    L.forEach((r, i) => { const x = 24 + i * ((w - 40) / L.length), u = (h / 2 - 6) / mx;
      svgEl(S, 'rect', { x, y: h / 2 + 10 - r.gf * u, width: bw, height: r.gf * u, rx: 3, fill: '#d6142b' }).appendChild(document.createElementNS(NS, 'title')).textContent = `${fdate(r.date)} · ${r.opp} : ${r.gf}-${r.ga}`;
      svgEl(S, 'rect', { x, y: h / 2 + 10, width: bw, height: r.ga * u, rx: 3, fill: '#9aa0a8' }); });
    const nx = T.fixtures[0];
    $('#ynext').innerHTML = nx ? `<div class="small">Prochain match</div><b>${fdate(nx.date, true)}${nx.time ? ' · ' + nx.time : ''}</b> — ${esc(cl(nx.home))} – ${esc(cl(nx.away))} <span class="small">(${esc(nx.comp)}${nx.venue ? ', ' + esc(nx.venue) : ''})</span>` : '';
    $('#ycomp').textContent = T.competition ? T.competition.split(' - ')[0] : '';
    $('#ystand').innerHTML = T.standings.length ? `<table><tr><th>#</th><th>Équipe</th><th class="r">Pts</th><th class="r">J</th><th class="r">V</th><th class="r">N</th><th class="r">D</th><th class="r">BP</th><th class="r">BC</th><th class="r">Diff</th></tr>${T.standings.map(s => `<tr${s.monaco ? ' style="font-weight:800;background:var(--soft)"' : ''}><td>${s.rank}</td><td>${esc(cl(s.team))}</td><td class="r"><b>${s.pts}</b></td><td class="r">${s.j}</td><td class="r">${s.v}</td><td class="r">${s.n}</td><td class="r">${s.d}</td><td class="r">${s.bp}</td><td class="r">${s.bc}</td><td class="r">${s.diff > 0 ? '+' : ''}${s.diff}</td></tr>`).join('')}</table>` : '<div class="empty">Pas de classement : le Groupe élite joue des matchs amicaux, le Challenge Espoirs et la Premier League International Cup.</div>';
    $('#yn').textContent = `${R.length} matchs · source asmonaco.com`;
    $('#yres').innerHTML = `<table><tr><th>Date</th><th>Compétition</th><th>Match</th><th class="r">Score</th><th></th></tr>${R.map(r => `<tr><td class="small">${fdate(r.date)}</td><td class="small">${esc(r.comp)}</td><td>${r.home ? '<b>Monaco</b> – ' + esc(r.opp) : esc(r.opp) + ' – <b>Monaco</b>'}</td><td class="r"><b>${r.home ? r.gf + '-' + r.ga : r.ga + '-' + r.gf}</b></td><td><span class="pill" style="background:${col[r.res]};color:#fff">${r.res}</span></td></tr>`).join('')}</table><p class="small" style="margin-top:8px"><a class="lnk" href="${esc(T.url)}" target="_blank" rel="noopener">Voir sur asmonaco.com ↗</a></p>`;
  };
  compTabs($('#ytabs'), keys.map(k => [k, Y[k].label]), keys[0], show); show(keys[0]);
})();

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

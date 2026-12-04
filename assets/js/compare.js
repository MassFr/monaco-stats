header('comparer.html');
const cands = D.players.filter(p => Object.keys(p.seasons).length).sort((a, b) => a.last.localeCompare(b.last));
const opts = cands.map(p => `<option value="${p.id}">${esc(p.name)} (${p.posCode})</option>`).join('');
$('#a').innerHTML = opts; $('#b').innerHTML = opts;
const byMin = [...cands].sort((x, y) => (st(y).min || 0) - (st(x).min || 0));
$('#a').value = qs('a') && PL[qs('a')] ? qs('a') : byMin[0].id;
$('#b').value = qs('b') && PL[qs('b')] ? qs('b') : byMin.find(p => p.id !== $('#a').value && p.posCode === PL[$('#a').value].posCode)?.id || byMin[1].id;
$('#season').innerHTML = [SEASON, PREV].map(s => `<option>${s}</option>`).join('');
$('#comp').innerHTML = COMPS.map(([c, l]) => `<option value="${c}">${l}</option>`).join('');
const AX = [['Buts', s => per90(s.goals, s.min)], ['Tirs', s => per90(s.shots, s.min)], ['Passes clés', s => per90(s.keyPasses, s.min)], ['Passes déc.', s => per90(s.assists, s.min)], ['Précision passes', s => s.passPct || 0], ['Touches', s => per90(s.touches, s.min)], ['Duels gagnés', s => per90(s.duelsWon, s.min)], ['Récupérations', s => per90(s.recoveries, s.min)], ['Interceptions', s => per90(s.interceptions, s.min)], ['Dégagements', s => per90(s.clearances, s.min)]];
function render() {
  const A = PL[$('#a').value], B = PL[$('#b').value], se = $('#season').value, c = $('#comp').value;
  history.replaceState(null, '', `#${A.id}-vs-${B.id}`);
  const sa = st(A, se, c), sb = st(B, se, c);
  $('#heads').innerHTML = [[A, sa, '#d6142b'], [B, sb, '#14161a']].map(([p, s, col]) => `<div class="card row" style="gap:16px;border-top:4px solid ${col}">${photoTag(p, 'mini" style="width:84px;height:84px')}<div style="flex:1"><div class="small" style="color:var(--red);font-weight:700;text-transform:uppercase">${posName(p.posCode)} · ${groupName(p.group)}</div><a href="${playerLink(p)}" style="font-size:22px;font-weight:800">${esc(p.name)}</a><div class="small">${s.apps ?? 0} matchs · ${s.min ?? 0} min · ${s.goals ?? 0} buts · ${s.assists ?? 0} PD</div></div><div style="text-align:right"><div class="small">Indice</div><div style="font-size:30px;font-weight:800;color:${col === '#14161a' ? 'var(--ink)' : col}">${nf(impact(p, se, c), 1)}</div></div></div>`).join('');
  const pl = proPlayers().filter(q => q.posCode !== 'G' && (st(q, se, c).min || 0) >= 180);
  const vec = s => AX.map(([, f]) => pctile(f(s), pl.map(q => f(st(q, se, c)))));
  radar($('#radar'), AX.map(a => a[0]), [{ values: vec(sb), color: '#14161a', fill: 'rgba(20,22,26,.12)' }, { values: vec(sa), color: '#d6142b', fill: 'rgba(214,20,43,.2)' }]);
  $('#la').textContent = A.name; $('#lb').textContent = B.name;
  const M = [['Matchs', s => s.apps || 0, 0], ['Minutes', s => s.min || 0, 0], ['Buts', s => s.goals || 0, 0], ['Passes déc.', s => s.assists || 0, 0], ['Buts / 90', s => per90(s.goals, s.min), 2], ['Tirs / 90', s => per90(s.shots, s.min), 2], ['% tirs cadrés', s => s.shotsOnPct || 0, 0], ['Passes clés / 90', s => per90(s.keyPasses, s.min), 2], ['% passes réussies', s => s.passPct || 0, 0], ['Duels gagnés / 90', s => per90(s.duelsWon, s.min), 2], ['% duels gagnés', s => s.duelsPct || 0, 0], ['Récupérations / 90', s => per90(s.recoveries, s.min), 2], ['Interceptions / 90', s => per90(s.interceptions, s.min), 2]];
  $('#bars').innerHTML = M.map(([l, f, d]) => { const a = f(sa), b = f(sb), t2 = a + b || 1; return `<div class="b"><div class="lab">${l}</div><div class="l" style="${a > b ? 'color:var(--red)' : ''}">${nf(a, d)}</div><div class="t"><i style="width:${100 * a / t2}%;background:#d6142b"></i><i style="width:${100 * b / t2}%;background:var(--ink)"></i></div><div class="r">${nf(b, d)}</div></div>`; }).join('');
  const K = [['apps', 'Matchs'], ['min', 'Minutes'], ['goals', 'Buts'], ['assists', 'PD'], ['shots', 'Tirs'], ['keyPasses', 'Passes clés'], ['duelsWon', 'Duels gagnés'], ['recoveries', 'Récupérations']];
  $('#hist').innerHTML = `<tr><th>Joueur</th><th>Saison</th>${K.map(k => `<th class="r">${k[1]}</th>`).join('')}</tr>` + [A, B].flatMap(p => [PREV, SEASON].map(s2 => { const s = st(p, s2, 'all'); return `<tr><td>${esc(p.name)}</td><td>${s2}</td>${K.map(([k]) => `<td class="r">${s[k] ?? '–'}</td>`).join('')}</tr>`; })).join('');
}
$$('select').forEach(s => s.onchange = render);
render(); applyI18n();

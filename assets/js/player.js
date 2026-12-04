header('joueurs.html');
const p = PL[qs('id')] || proPlayers()[0];
document.title = `Monaco Stats · ${p.name}`;
const seasons = Object.keys(p.seasons).sort().reverse();
let season = seasons[0] || SEASON, comp = 'all';
const outfield = p.posCode !== 'G';

/* ---- side ---- */
$('#side').innerHTML = `<div class="photo"><div class="stripe"></div><div class="num">${p.number ?? ''}</div>
  ${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<div class="tag">Photo © AS Monaco</div></div>
 <div class="id"><div class="pos">${posName(p.posCode)}${p.number ? ' · N°' + p.number : ''}</div><h1>${esc(p.first)}<br>${esc(p.last)}</h1>
  <div class="sub">${groupName(p.group)}${p.homegrown ? ' · ' + t('Formé au club') : ''}</div></div>
 <div class="facts">${[[t('Âge'), p.age ? p.age + (LANG === 'fr' ? ' ans' : '') : '–'], [t('Nationalité'), p.nationality || '–'], [t('Naissance'), p.born || '–'], ['Lieu', p.birthplace || '–'], [t('Arrivée'), p.joined || '–'], [t('Pied fort'), p.foot || '–']]
   .map(([l, v]) => `<div><span>${l}</span><b>${esc(v)}</b></div>`).join('')}</div>
 <div class="rating" id="impact"></div>`;
$('#official').href = p.url;
$('#ext').innerHTML = extLinks(p.name, 'player', p.sofa);
$('#sofa').innerHTML = (WG.players[p.id] ? widgetFrame(WG.players[p.id]) : p.sofa ? sofaPlayerWidget(p) : HOWTO_WIDGET) + sofaButtons(p);

$('#season').innerHTML = (seasons.length ? seasons : [SEASON]).map(s => `<option>${s}</option>`).join('');
$('#season').onchange = e => { season = e.target.value; render(); };
const avail = COMPS.filter(([c]) => c === 'all' || p.seasons[season]?.[c]);
compTabs($('#ctabs'), avail.map(([c, l]) => [c, c === 'all' ? t(l) : l]), 'all', c => { comp = c; render(); });

/* radar metrics */
const AX = outfield ? [
  ['Buts', s => per90(s.goals, s.min)], ['Tirs', s => per90(s.shots, s.min)], ['Passes clés', s => per90(s.keyPasses, s.min)],
  ['Passes déc.', s => per90(s.assists, s.min)], ['Précision passes', s => s.passPct || 0], ['Touches', s => per90(s.touches, s.min)],
  ['Duels gagnés', s => per90(s.duelsWon, s.min)], ['Récupérations', s => per90(s.recoveries, s.min)], ['Interceptions', s => per90(s.interceptions, s.min)], ['Dégagements', s => per90(s.clearances, s.min)]
] : [['Matchs', s => s.apps || 0], ['Minutes', s => s.min || 0], ['Clean sheets / match', s => s.apps ? (s.cleanSheets || 0) / s.apps : 0], ['Arrêts / 90', s => per90(s.saves, s.min)], ['Encaissés / 90 (inv.)', s => -per90(s.conceded, s.min)]];
function pool(season, comp) {
  const all = proPlayers().filter(q => q.posCode !== 'G' === outfield && (st(q, season, comp).min || 0) >= 180);
  const same = all.filter(q => q.posCode === p.posCode);
  return same.length >= 4 ? [same, posName(p.posCode).toLowerCase() + 's'] : [all, outfield ? 'joueurs de champ' : 'gardiens'];
}
const pvec = (q, season, comp, pl) => AX.map(([, f]) => pctile(f(st(q, season, comp)), pl.map(x => f(st(x, season, comp)))));

function render() {
  const s = st(p, season, comp), prev = st(p, PREV, 'all'), cur = st(p, season, 'all');
  const imp = impact(p, season, comp);
  const ar = season === SEASON ? avgRating(p, comp) : null;
  const xr = season === SEASON && (comp === 'all' || comp === 'L1') && p.xg?.rating;
  if (!ar && xr) { $('#impact').innerHTML = `<div class="big">${nf(p.xg.rating, 1)}</div><small>Note moyenne en Ligue 1 (${p.xg.apps} matchs)<br>Source : <a class="lnk" href="${esc(p.xg.url)}" target="_blank" rel="noopener">xgstat.com</a>, au ${fdate(D.meta.xg.asOf, true)}</small>`; } else if (ar) { $('#impact').innerHTML = `<div class="big">${nf(ar.v, 1)}</div><small>Note moyenne sur ${ar.n} match(s) noté(s)<br>Source : notes saisies (${esc(D.matches.find(m => m.ratingSource)?.ratingSource || 'manuel')})</small>`; } else if (s.computed) { $('#impact').innerHTML = `<small>Le club ne publie pas de stats détaillées pour ce joueur : matchs, minutes et buts sont reconstitués à partir des compositions et remplacements des matchs officiels.</small>`; } else $('#impact').innerHTML = s.min ? `<div class="big">${nf(imp, 1)}</div><small>Indice de contribution maison (sur 10)<br>${s.apps} matchs · ${s.min} min. Ce n'est pas une note officielle.</small>` : `<small>Pas de minutes jouées avec les pros cette saison.</small>`;
  const d90 = (k, inv) => { if (season !== SEASON || !prev.min || !cur.min) return ''; const a = per90(cur[k] || 0, cur.min), b = per90(prev[k] || 0, prev.min); const dd = a - b; if (Math.abs(dd) < .005) return `<em class="n">= ${PREV}</em>`; return `<em class="${(dd > 0) !== !!inv ? '' : 'neg'}">${dd > 0 ? '+' : ''}${nf(dd, 2)} /90 vs ${PREV.slice(2)}</em>`; };
  const K = outfield ? [
    ['Matchs', s.apps ?? 0, `<em class="n">${s.starts ?? 0} titularisations</em>`],
    ['Minutes', nf(s.min ?? 0), `<em class="n">${s.apps ? Math.round(s.min / s.apps) : 0} min / match</em>`],
    [t('Buts'), s.goals ?? 0, d90('goals') || `<em class="n">${s.penGoals ? s.penGoals + ' sur penalty' : '&nbsp;'}</em>`],
    [t('Passes déc.'), s.assists ?? 0, d90('assists') || '<em class="n">&nbsp;</em>'],
    p.xg && season === SEASON && p.xg.shots ? ['xG (L1)', nf(p.xg.xG, 2), `<em class="${(p.xg.goals || 0) >= p.xg.xG ? '' : 'neg'}">${(p.xg.goals || 0) - p.xg.xG >= 0 ? '+' : ''}${nf((p.xg.goals || 0) - p.xg.xG, 1)} buts vs xG · ${p.xg.shots} tirs</em>`] : ['Tirs', s.shots ?? 0, `<em class="n">${s.shotsOnPct ?? 0} % cadrés</em>`],
    ['Duels gagnés', (s.duelsPct ?? 0) + ' %', `<em class="n">${s.duelsWon ?? 0} / ${s.duels ?? 0}</em>`],
  ] : [
    ['Matchs', s.apps ?? 0, `<em class="n">${s.starts ?? 0} titularisations</em>`], ['Minutes', nf(s.min ?? 0), '<em class="n">&nbsp;</em>'],
    ['Clean sheets', s.cleanSheets ?? 0, '<em class="n">source club</em>'], ['Arrêts', s.saves ?? 0, '<em class="n">source club</em>'],
    ['Buts encaissés', s.conceded ?? 0, '<em class="n">source club</em>'], ['Passes réussies', (s.passPct ?? '–') + ' %', `<em class="n">${s.passes ?? 0} passes</em>`]];
  $('#kpis').innerHTML = K.map(([l, v, e]) => `<div class="kpi"><span>${l}</span><b>${v}</b>${e}</div>`).join('');

  /* heat map */
  const shots = (D.shots?.[p.id] || []).filter(x => !x.season || x.season === season);
  const est = s.min ? estimatedBlobs(p, season, comp === 'all' ? 'all' : comp) : null;
  $('#heat').innerHTML = (est && !shots.length ? `<h2>Carte de chaleur estimée <small><span class="pill r">Estimation</span></small></h2>
    <p class="d">Calculée match par match : poste exact dans la compo officielle (système ${esc([...new Set(est.slots.map(z => z.form))].join(', ') || '?')}${est.role.subs ? `, poste du joueur remplacé pour ${est.role.subs > 1 ? 'ses ' + est.role.subs + ' entrées' : 'son entrée'}` : ''}), pondéré par ses minutes et la possession de Monaco, puis zones d'actions tirées de ses stats officielles par 90 min (tacles, interceptions, dégagements, passes, passes clés, centres, tirs${p.xg ? ', xG' : ''}) et ses buts. Ce n'est pas un suivi des ballons touchés.</p>
    <div class="row" style="gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap"><select id="estm" class="sel"><option value="">Toute la saison (${est.role.n} match${est.role.n > 1 ? 's' : ''}, ${est.role.mins} min)</option>${est.slots.slice().reverse().map(z => `<option value="${esc(z.m.id)}">${fdate(z.m.date)} · ${esc(z.m.opponent)} · ${esc(z.role)} · ${z.mins} min</option>`).join('')}</select><span class="pill g" id="estrole">Poste principal : ${esc(est.role.role || p.pos)}</span></div>
    <canvas id="est" width="1180" height="780"></canvas><div class="legend">Peu<div class="bar"></div>Beaucoup · Monaco attaque vers la droite · haut = côté gauche</div><div id="shotnote" style="margin-top:12px"></div>` : `<h2><span data-i="Carte de chaleur des tirs">Carte de chaleur des tirs</span> <small>Ligue 1${shots.length ? ' · ' + shots.length + ' tirs' : ''}</small></h2>`) + (shots.length
    ? `<p class="d">Zones d'où le joueur tire le plus. Taille du point = xG, points rouges = buts.</p><canvas id="pitch" width="1180" height="780"></canvas><div class="legend">Peu<div class="bar"></div>Beaucoup <div class="dot"></div>Tir <div class="dot goal"></div>But</div>`
    : `<p class="d">Zones d'où le joueur tire, avec le xG de chaque tir.</p><div class="empty"><b>Bientôt disponible</b>Les positions de tirs viendront d'Understat (Ligue 1), qui est en maintenance.<br>Le club ne publie que le total : ${s.shots ?? 0} tirs dont ${s.shotsOn ?? 0} cadrés.${p.xg?.shots ? `<br>xgstat : ${nf(p.xg.xG, 2)} xG en Ligue 1 (${nf(p.xg.xG_per90 ?? per90(p.xg.xG, p.xg.minutes), 2)} par 90 min), xG cadré ${nf(p.xg.xGOT, 2)}.` : ''}</div>`);
  if (shots.length) shotHeatmap($('#pitch'), shots);
  if (est && !shots.length) { drawEstimatedHeat($('#est'), est.blobs); $('#estm').onchange = e => { const v = e.target.value, r = estimatedBlobs(p, season, comp, v || null); drawEstimatedHeat($('#est'), r.blobs); $('#estrole').textContent = v ? `Poste ce match : ${r.slots[0]?.role}${r.slots[0]?.via ? ' (à la place de ' + r.slots[0].via + ')' : ''} · système ${r.slots[0]?.form}` : `Poste principal : ${est.role.role || p.pos}`; }; const e = $('#heat .empty'); if (e) { e.querySelector('b').textContent = 'Carte des tirs : bientôt'; $('#shotnote').append(e); } }

  /* radar */
  const [pl, lbl] = pool(season, comp);
  if (s.min >= 90 && pl.length >= 3) {
    $('#radarsub').textContent = `Percentiles vs ${lbl} de Monaco`;
    $('#radard').textContent = `100 = meilleur de l'effectif sur ce critère (par 90 min, au moins 180 min jouées, ${pl.length} joueurs). La ligne pointillée = médiane.`;
    radar($('#radar'), AX.map(a => a[0]), [{ values: pvec(p, season, comp, pl), color: '#d6142b', fill: 'rgba(214,20,43,.22)' }]);
  } else { $('#radar').innerHTML = ''; $('#radard').textContent = 'Pas assez de minutes pour calculer un profil.'; }

  /* form */
  const ms = matchesOf(p).filter(x => season === SEASON && (comp === 'all' || x.m.comp === comp)).slice(-12);
  const F = $('#form'); F.innerHTML = '';
  if (ms.length) {
    F.setAttribute('viewBox', '0 0 560 240');
    const L = 34, R = 548, T = 14, B = 196, bw = Math.min(30, (R - L) / ms.length - 8), X = i => L + (i + .5) * (R - L) / ms.length, Y = v => B - v / 100 * (B - T);
    [0, 45, 90].forEach(v => { svgEl(F, 'line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: cssVar('--line') }); svgEl(F, 'text', { x: L - 6, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10, fill: cssVar('--muted') }, v + "'"); });
    ms.forEach((x, i) => {
      const a = document.createElementNS(NS, 'a'); a.setAttribute('href', matchLink(x.m)); F.appendChild(a);
      const r = svgEl(a, 'rect', { x: X(i) - bw / 2, y: Y(Math.min(100, x.min)), width: bw, height: B - Y(Math.min(100, x.min)), rx: 5, fill: x.start ? '#d6142b' : '#f08a96' });
      svgEl(r, 'title', {}, `${x.m.opponent} (${x.m.gf}-${x.m.ga}) · ${x.min} min${x.goals ? ' · ' + x.goals + ' but(s)' : ''}`);
      if (x.rating != null) svgEl(a, 'text', { x: X(i), y: T + 2, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 800, fill: x.rating >= 7.5 ? '#13723c' : x.rating >= 6.5 ? '#8a5b00' : '#a50e20' }, nf(x.rating, 1));
      for (let g = 0; g < x.goals; g++) svgEl(a, 'circle', { cx: X(i), cy: Y(Math.min(100, x.min)) - 10 - g * 14, r: 6, fill: '#fff', stroke: '#d6142b', 'stroke-width': 3 });
      svgEl(a, 'text', { x: X(i), y: B + 16, 'text-anchor': 'middle', 'font-size': 9.5, 'font-weight': 600, fill: cssVar('--ink') }, abbr(x.m.opponent));
      svgEl(a, 'text', { x: X(i), y: B + 30, 'text-anchor': 'middle', 'font-size': 9, fill: cssVar('--muted') }, resLabel(x.m.result));
    });
  } else F.innerHTML = `<text x="10" y="30" font-size="13" fill="${cssVar('--muted')}">Aucun match avec composition publiée.</text>`;

  /* progression */
  const PR = [['Buts', 'goals'], ['Passes déc.', 'assists'], ['Tirs', 'shots'], ['Passes clés', 'keyPasses'], ['Duels gagnés', 'duelsWon'], ['Ballons récupérés', 'recoveries'], ['Interceptions', 'interceptions'], ['Touches de balle', 'touches']];
  $('#progsub').textContent = `${SEASON} vs ${PREV}`;
  if (cur.min && prev.min) {
    $('#prog').innerHTML = `<table><tr><th>Stat /90</th><th class="r">${PREV}</th><th class="r">${SEASON}</th><th class="r">Évol.</th></tr>${PR.map(([l, k]) => { const a = per90(prev[k] || 0, prev.min), b = per90(cur[k] || 0, cur.min), d = b - a; return `<tr><td>${l}</td><td class="r">${nf(a, 2)}</td><td class="r"><b>${nf(b, 2)}</b></td><td class="r" style="color:${d > 0.004 ? 'var(--green)' : d < -0.004 ? 'var(--red)' : 'var(--muted)'};font-weight:700">${d > 0.004 ? '▲' : d < -0.004 ? '▼' : '='} ${nf(Math.abs(d), 2)}</td></tr>`; }).join('')}
      <tr><td>Minutes</td><td class="r">${prev.min}</td><td class="r"><b>${cur.min}</b></td><td></td></tr></table>`;
  } else $('#prog').innerHTML = `<div class="empty">Pas de données ${PREV} pour ce joueur au club.</div>`;

  /* matches table */
  const all = matchesOf(p).filter(x => comp === 'all' || x.m.comp === comp).reverse();
  $('#mcount').textContent = `${all.length} matchs avec composition publiée`;
  $('#mt').innerHTML = `<thead><tr><th></th><th>Adversaire</th><th>Score</th><th>Statut</th><th class="r">Min</th><th class="r">Buts</th><th class="r">Cartons</th><th class="r">Note</th></tr></thead><tbody>${all.map(x => `<tr>
    <td><span class="res ${resClass(x.m.result)}">${resLabel(x.m.result)}</span></td><td><a class="lnk" href="${matchLink(x.m)}">${esc(x.m.opponent)}</a> <span class="small">${x.m.monacoHome ? '(dom.)' : '(ext.)'}</span><div class="comp">${esc(x.m.compName)} · ${fdate(x.m.date)}</div></td>
    <td>${x.m.gf}–${x.m.ga}</td><td>${x.start ? 'Titulaire' : 'Entré en jeu'}</td><td class="r">${x.min}'</td><td class="r">${x.goals || ''}</td><td class="r">${'🟨'.repeat(x.yellow)}${'🟥'.repeat(x.red)}</td><td class="r">${x.rating != null ? `<span class="note ${noteClass(x.rating)}">${nf(x.rating, 1)}</span>` : '–'}</td></tr>`).join('') || '<tr><td colspan="8" class="small">Aucun match.</td></tr>'}</tbody>`;

  /* by competition */
  const sc = p.seasons[season] || {};
  $('#bycomp').innerHTML = `<tr><th>Compétition</th><th class="r">M</th><th class="r">Tit.</th><th class="r">Min</th><th class="r">Buts</th><th class="r">PD</th></tr>` + Object.entries(sc).map(([c, v]) => `<tr><td>${c === 'all' ? '<b>Total</b>' : (COMPS.find(x => x[0] === c)?.[1] || c)}</td><td class="r">${v.apps ?? 0}</td><td class="r">${v.starts ?? 0}</td><td class="r">${v.min ?? 0}</td><td class="r">${v.goals ?? '–'}</td><td class="r">${v.assists ?? '–'}</td></tr>`).join('');
}
$('#career').innerHTML = `<tr><th>Saison</th><th>Club</th><th class="r">Matchs</th><th class="r">Buts</th></tr>` + (p.career.map(c => `<tr><td>${esc(c.season)}</td><td>${esc(c.club)}</td><td class="r">${c.apps ?? '–'}</td><td class="r">${c.goals ?? '–'}</td></tr>`).join('') || '<tr><td colspan="4" class="small">Non publié.</td></tr>');

/* similar players */
(function () {
  const [pl] = pool(SEASON, 'all');
  if (!pl.includes(p)) { $('#sim').innerHTML = '<div class="empty">Pas assez de minutes pour comparer.</div>'; return; }
  const me = pvec(p, SEASON, 'all', pl);
  const sims = pl.filter(q => q !== p).map(q => { const v = pvec(q, SEASON, 'all', pl); return { q, d: Math.sqrt(v.reduce((a, x, i) => a + (x - me[i]) ** 2, 0) / v.length) }; }).sort((a, b) => a.d - b.d).slice(0, 4);
  $('#sim').innerHTML = sims.map(({ q, d }) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line)">${photoTag(q)}<div style="flex:1"><a class="lnk" href="${playerLink(q)}">${esc(q.name)}</a><div class="small">${posName(q.posCode)}</div></div>
    <div style="width:110px"><div class="small">Similarité ${Math.round(100 - d)} %</div><div class="pctbar"><i style="width:${100 - d}%"></i></div></div><a class="btn" href="comparer.html#${p.id}-vs-${q.id}">Comparer</a></div>`).join('');
})();

$('#share').onclick = () => { const s = st(p, season, 'all'); shareCard(p, outfield ? [['Matchs', s.apps ?? 0], ['Buts', s.goals ?? 0], ['Passes déc.', s.assists ?? 0], ['Minutes', s.min ?? 0], ['Tirs', s.shots ?? 0], ['Duels gagnés', (s.duelsPct ?? 0) + '%']] : [['Matchs', s.apps ?? 0], ['Minutes', s.min ?? 0], ['Clean sheets', s.cleanSheets ?? 0], ['Arrêts', s.saves ?? 0], ['Encaissés', s.conceded ?? 0], ['Passes', (s.passPct ?? 0) + '%']], 'Monaco Stats · ' + season); };
$('#csv').onclick = () => { const rows = [['saison', 'competition', 'stat', 'valeur']]; for (const [se, cs] of Object.entries(p.seasons)) for (const [c, v] of Object.entries(cs)) for (const [k, x] of Object.entries(v)) rows.push([se, c, k, x]); downloadCSV(`${p.id}-stats.csv`, rows); };
render(); applyI18n();

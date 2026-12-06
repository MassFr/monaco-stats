header('matchs.html');
const played = playedMatches();
const m = MT[qs('id')] || played.at(-1);
document.title = `Monaco Stats · ${m.home} – ${m.away}`;
const idx = played.indexOf(m), prevM = played[idx - 1], nextM = played[idx + 1];
const sc = (list) => list.map(s => `${s.id ? `<a href="${playerLink(PL[s.id])}">${esc(s.name)}</a>` : esc(s.name)} ${s.min}'`).join('<br>');
const [hS, aS] = m.monacoHome ? [m.scorers, m.scorersOpp] : [m.scorersOpp, m.scorers];
$('#head').innerHTML = `<div class="stripe"></div><div class="lbl row between" style="position:relative"><span>${esc(m.compName)}${m.round ? ' · ' + esc(m.round) : ''} · ${fdate(m.date, true)} · ${esc(m.venue || '')}</span>
  <span>${prevM ? `<a href="${matchLink(prevM)}">← ${esc(prevM.opponent)}</a>` : ''} ${nextM ? ` · <a href="${matchLink(nextM)}">${esc(nextM.opponent)} →</a>` : ''}</span></div>
 <div class="row" style="gap:24px;margin-top:20px;position:relative;justify-content:center">
  <div style="text-align:center;flex:1">${crest(m.home)}<div style="margin-top:8px;font-weight:800;font-size:18px">${esc(m.home)}</div><div style="font-size:12px;opacity:.85;margin-top:6px;line-height:1.5">${sc(hS)}</div></div>
  <div style="text-align:center"><div style="font-size:64px;font-weight:900;letter-spacing:-2px;line-height:1">${m.homeGoals} – ${m.awayGoals}</div><span class="pill" style="margin-top:10px">${{ V: 'Victoire', N: 'Match nul', D: 'Défaite' }[m.result]} de Monaco</span></div>
  <div style="text-align:center;flex:1">${crest(m.away)}<div style="margin-top:8px;font-weight:800;font-size:18px">${esc(m.away)}</div><div style="font-size:12px;opacity:.85;margin-top:6px;line-height:1.5">${sc(aS)}</div></div>
 </div>`;

/* pitch with line-up (Monaco attacking right) */
(function () {
  const c = $('#pitch'), x = c.getContext('2d');
  const { P } = drawPitch(x, c.width, c.height, 30);
  const draw = (lineup, mine) => {
    if (!lineup.length) return [];
    const groups = { G: [], D: [], M: [], A: [] };
    lineup.forEach(p => (groups[p.posCode] || groups.M).push(p));
    const lines = ['G', 'D', 'M', 'A'].filter(k => groups[k].length);
    const xs = { G: 5, D: 17, M: 31, A: 44 };
    const hits = [];
    lines.forEach(k => groups[k].forEach((p, i) => {
      const n = groups[k].length, yy = 68 * (i + 1) / (n + 1);
      const xx = mine ? xs[k] : 105 - xs[k];
      const [px, py] = P(xx, mine ? yy : 68 - yy);
      x.beginPath(); x.arc(px, py, 24, 0, 7); x.fillStyle = mine ? '#d6142b' : '#fff'; x.fill(); x.lineWidth = 3; x.strokeStyle = mine ? '#fff' : '#14161a'; x.stroke();
      x.fillStyle = mine ? '#fff' : '#14161a'; x.font = '800 19px Inter,Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.n ?? '', px, py + 1);
      const name = p.name.replace(/^\w\.\s*/, '').replace(/^(.)(.*)$/, (a, b, c2) => b + c2.toLowerCase());
      x.font = '700 17px Inter,Arial'; const w = x.measureText(name).width + 14;
      x.fillStyle = 'rgba(0,0,0,.55)'; x.beginPath(); x.roundRect(px - w / 2, py + 30, w, 24, 6); x.fill(); x.fillStyle = '#fff'; x.fillText(name, px, py + 43);
      const part = p.id && m.participation[p.id];
      if (part && part.rating != null) { const r = part.rating; x.fillStyle = r >= 7.5 ? '#1a8f4c' : r >= 6.5 ? '#e0a100' : '#a50e20'; x.beginPath(); x.roundRect(px + 14, py + 8, 40, 22, 6); x.fill(); x.fillStyle = '#fff'; x.font = '800 15px Inter,Arial'; x.fillText(nf(r, 1), px + 34, py + 20); }
      if (part && part.goals) { x.font = '20px sans-serif'; x.fillText('⚽'.repeat(part.goals), px + 30, py - 22); }
      if (part && part.out < 90) { x.fillStyle = '#ffd23f'; x.font = '700 15px Inter,Arial'; x.fillText('↓' + part.out + "'", px - 34, py - 22); }
      hits.push({ px, py, p });
    }));
    return hits;
  };
  const hits = [...draw(m.lineup, true), ...draw(m.lineupOpp, false)];
  if (!m.lineup.length) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '600 26px Inter,Arial'; x.textAlign = 'center'; x.fillText('Composition non publiée par le club pour ce match', c.width / 2, c.height / 2); }
  const cnt = k => m.lineup.filter(p => p.posCode === k).length;
  if (m.lineup.length) $('#formation').textContent = `Monaco : ${cnt('D')}-${cnt('M')}-${cnt('A')} (d'après les postes)`;
  c.style.cursor = 'pointer';
  c.onclick = e => { const r = c.getBoundingClientRect(), k = c.width / r.width, X = (e.clientX - r.left) * k, Y = (e.clientY - r.top) * k; const h = hits.find(h => Math.hypot(h.px - X, h.py - Y) < 30 && h.p.id); if (h) location.href = playerLink(PL[h.p.id]); };
  const subs = Object.entries(m.participation).filter(([, v]) => !v.start).map(([id, v]) => `${esc(PL[id].name)} (${v.in}')`);
  $('#bench').innerHTML = subs.length ? `<b>Entrés en jeu :</b> ${subs.join(', ')}` : '';
})();

/* team stats */
const ts = m.teamStats, keys = Object.keys(ts);
$('#bars').innerHTML = keys.length ? `<div class="row between small" style="font-weight:700"><span>Monaco</span><span>${esc(m.opponent)}</span></div>` + keys.map(k => { const [a, b] = ts[k], tot = (a + b) || 1; const pct = k === 'Possession', dec = k === 'xG' ? 2 : (pct && (a % 1 || b % 1)) ? 1 : 0;
  return `<div class="b"><div class="lab">${esc(k)}</div><div class="l">${nf(a, dec)}${pct ? ' %' : ''}</div><div class="t"><i style="width:${100 * a / tot}%;background:#d6142b"></i><i style="width:${100 * b / tot}%;background:#9aa0a8"></i></div><div class="r">${nf(b, dec)}${pct ? ' %' : ''}</div></div>`; }).join('')
  + (m.statsSources ? `<p class="d" style="margin-top:12px">Le club n'a pas publié ces chiffres : ils sont recoupés entre ${m.statsSources.map(([n, u]) => `<a class="lnk" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join(' et ')}.${m.statsNote ? ' ' + esc(m.statsNote) : ''}</p>` : '')
  : (m.detailSource === 'report' ? '<div class="empty">Le club n\'a pas publié de statistiques d\'équipe (possession, tirs…) pour ce match, seulement le compte rendu.</div>' : '<div class="empty">Statistiques non publiées pour ce match.</div>');

/* timeline */
const ico = { goal: '⚽', yellow: '', red: '', sub: '⇄', injury: '✚', other: '•' };
$('#tl').innerHTML = m.events.length ? m.events.map(e => `<li class="${e.opponent ? 'opp' : ''}"><span class="m">${e.min}'</span><span class="ico ${e.type}">${ico[e.type]}</span><span>${e.id ? `<a class="lnk" href="${playerLink(PL[e.id])}">${esc(e.text)}</a>` : esc(e.text)}${e.opponent ? ` <span class="small">(${esc(m.opponent)})</span>` : ''}</span></li>`).join('')
  : '<li class="small">Pas de direct publié pour ce match.</li>';

/* auto summary */
(function () {
  const W = { V: 's\'impose', N: 'fait match nul', D: 's\'incline' }[m.result];
  const where = m.monacoHome ? 'au Stade Louis-II' : `sur la pelouse de ${m.opponent}`;
  const goals = m.scorers.reduce((a, s) => { a[s.name] = (a[s.name] || 0) + 1; return a; }, {});
  const gtxt = Object.entries(goals).map(([n, k]) => k > 1 ? `${n} (${k === 2 ? 'doublé' : k === 3 ? 'triplé' : k + ' buts'})` : n);
  const out = [`<p>L'AS Monaco ${W} ${where} (${m.gf}-${m.ga}) en ${m.compName}${m.round ? ' (' + m.round.toLowerCase() + ')' : ''}, le ${fdate(m.date, true)}.</p>`];
  if (gtxt.length) out.push(`<p>Buteur${gtxt.length > 1 ? 's' : ''} monégasque${gtxt.length > 1 ? 's' : ''} : ${gtxt.join(', ')}.</p>`);
  if (ts.Possession) out.push(`<p>Monaco a eu ${nf(ts.Possession[0], 0)} % de possession${ts.Tirs ? ` et a tenté ${ts.Tirs[0]} tirs (${ts['Tirs cadrés']?.[0] ?? '?'} cadrés) contre ${ts.Tirs[1]} pour ${m.opponent}` : ''}.</p>`);
  const late = m.scorers.filter(s => parseInt(s.min) >= 85);
  if (late.length && m.result !== 'D') out.push(`<p>Le match s'est décidé tard, avec un but de ${late.at(-1).name} à la ${late.at(-1).min}e minute.</p>`);
  const cards = m.events.filter(e => !e.opponent && (e.type === 'yellow' || e.type === 'red')).length;
  if (cards) out.push(`<p>${cards} carton${cards > 1 ? 's' : ''} pour Monaco.</p>`);
  const sameComp = played.filter(x => x.comp === m.comp && x.date <= m.date), cw = sameComp.filter(x => x.result === 'V').length;
  out.push(`<p class="small">Bilan en ${m.compName} à cette date : ${cw} victoire(s) en ${sameComp.length} match(s).</p>`);
  $('#sum').innerHTML = out.join('');
})();
const rated = Object.entries(m.participation).filter(([, v]) => v.rating != null).sort((a, b) => b[1].rating - a[1].rating);
if (rated.length) $('#sum').insertAdjacentHTML('afterbegin', `<p style="background:var(--soft);border-radius:10px;padding:10px 12px"><span class="small">Homme du match (meilleure note)</span><br><a class="lnk" href="${playerLink(PL[rated[0][0]])}">${esc(PL[rated[0][0]].name)}</a> <span class="note ${noteClass(rated[0][1].rating)}">${nf(rated[0][1].rating, 1)}</span></p>`);
$('#sofa').innerHTML = (WG.matches[m.id] ? widgetFrame(WG.matches[m.id]) : '<p class="small">Sofascore ne propose pas de widget de match intégrable ; ses notes et cartes de chaleur se consultent sur son site.</p>') + matchButtons(m);
$('#links').innerHTML = (m.url ? `<a href="${m.url}" target="_blank" rel="noopener">Fiche asmonaco.com ↗</a>` : '') + `<a href="https://www.sofascore.com/fr/football/team/as-monaco/1653" target="_blank" rel="noopener">Sofascore ↗</a><a href="https://fbref.com/en/squads/fd6114db/Monaco-Stats" target="_blank" rel="noopener">FBref ↗</a><a href="https://fr.whoscored.com/teams/248/show/france-monaco" target="_blank" rel="noopener">WhoScored ↗</a>`;
/* minutes */
const parts = Object.entries(m.participation).map(([id, v]) => ({ p: PL[id], ...v })).sort((a, b) => (b.start - a.start) || a.in - b.in);
$('#mins').innerHTML = `<tr><th>Joueur</th><th>Poste</th><th>Statut</th><th class="r">Entrée</th><th class="r">Sortie</th><th class="r">Min</th><th class="r">Buts</th><th class="r">Note</th><th style="width:30%"></th></tr>` + parts.map(r => `<tr><td>${photoTag(r.p)} <a class="lnk" href="${playerLink(r.p)}">${esc(r.p.name)}</a></td><td><span class="pos-chip">${r.p.posCode}</span></td><td>${r.start ? 'Titulaire' : 'Remplaçant'}</td><td class="r">${r.in}'</td><td class="r">${r.out}'</td><td class="r"><b>${r.out - r.in}</b></td><td class="r">${r.goals || ''}</td><td class="r">${r.rating != null ? `<span class="note ${noteClass(r.rating)}">${nf(r.rating, 1)}</span>` : '–'}</td>
  <td><div class="pctbar" style="height:8px;position:relative"><i style="margin-left:${r.in / 0.95}%;width:${(r.out - r.in) / 0.95}%"></i></div></td></tr>`).join('');
applyI18n();
if (m.detailSource === 'report') $('#lsrc').innerHTML = `Onze de départ, buteurs, cartons et remplacements tirés du <a class="lnk" href="${esc(m.reportUrl)}" target="_blank" rel="noopener">compte rendu officiel du club ↗</a> (pas de page de match publiée). Placement gauche-droite selon l'ordre du compte rendu.`;

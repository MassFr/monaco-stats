header('index.html');
const played = playedMatches().filter(m => m.comp !== 'AM');
const L1 = played.filter(m => m.comp === 'L1');
const mon = D.standings.find(r => r.monaco);
const heads = D.standings[0]?.heads || [];
const sv = (r, h) => r ? r.vals[heads.indexOf(h)] : null;

/* prochain match */
const nx = D.fixtures[0];
const teamPos = name => { const r = D.standings.slice(1).find(r => r.team.toLowerCase().includes(name.toLowerCase().replace(/^(as|fc|rc|ogc|aj|sco|stade|o\.)\s+/i, '').split(' ')[0])); return r ? `${r.rank}e · ${sv(r, 'Pts')} pts` : ''; };
const form5 = played.slice(-5).map(m => m.result);
if (nx) {
  const [h, a] = [nx.home, nx.away];
  $('#next').innerHTML = `<div class="stripe"></div><div class="lbl">${t('Prochain match')} · ${esc(nx.compName)}${nx.round ? ', ' + esc(nx.round) : ''}</div>
   <div class="row" style="gap:28px;margin-top:22px;position:relative">
    <div style="text-align:center;width:120px">${crest(h)}<div style="margin-top:8px;font-weight:700">${esc(h)}</div><div style="font-size:12px;opacity:.75">${nx.comp === 'L1' ? teamPos(h) : ''}</div></div>
    <div style="text-align:center;flex:1"><div style="font-size:42px;font-weight:800;letter-spacing:-1px">${nx.time || ''}</div><div style="opacity:.85;font-size:14px">${fdate(nx.date, true)} · ${esc(nx.venue || '')}</div>
     <div style="margin-top:12px;display:flex;gap:6px;justify-content:center;flex-wrap:wrap"><span class="pill">Forme : ${form5.map(resLabel).join(' ')}</span><span class="pill">${nx.monacoHome ? 'À domicile' : 'À l\'extérieur'}</span></div></div>
    <div style="text-align:center;width:120px">${crest(a)}<div style="margin-top:8px;font-weight:700">${esc(a)}</div><div style="font-size:12px;opacity:.75">${nx.comp === 'L1' ? teamPos(a) : ''}</div></div>
   </div>`;
}
/* dernier match */
const lm = played.at(-1);
if (lm) {
  const sc = lm.scorers.map(s => s.name).filter((v, i, a) => a.indexOf(v) === i).join(', ') || '–';
  $('#last').innerHTML = `<h2>${t('Dernier match')} <small><a href="${matchLink(lm)}">${t('Voir le match →')}</a></small></h2>
   <div class="row between" style="margin:14px 0 10px"><div class="row">${crest(lm.home, 1)}<b>${esc(lm.home)}</b></div>
   <div style="font-size:34px;font-weight:800;letter-spacing:-1px;white-space:nowrap">${lm.homeGoals} – ${lm.awayGoals}</div><div class="row"><b>${esc(lm.away)}</b>${crest(lm.away, 1)}</div></div>
   <p class="d">${esc(lm.compName)} · ${fdate(lm.date)}${lm.teamStats.Possession ? ` · possession ${nf(lm.teamStats.Possession[0], 1)} %` : ''}</p>
   <div style="display:flex;gap:10px;font-size:12px"><div style="flex:1;background:var(--soft);border-radius:10px;padding:10px 12px"><span class="small">Buteurs Monaco</span><br><b>${esc(sc)}</b></div>
   <div style="flex:1;background:var(--soft);border-radius:10px;padding:10px 12px"><span class="small">Tirs (cadrés)</span><br><b>${lm.teamStats.Tirs ? `${lm.teamStats.Tirs[0]} (${lm.teamStats['Tirs cadrés']?.[0] ?? '–'}) – ${lm.teamStats.Tirs[1]} (${lm.teamStats['Tirs cadrés']?.[1] ?? '–'})` : '–'}</b></div></div>`;
}
/* KPIs */
const gf = played.reduce((a, m) => a + m.gf, 0), ga = played.reduce((a, m) => a + m.ga, 0), cs = played.filter(m => m.ga === 0).length;
const poss = played.filter(m => m.teamStats.Possession).map(m => m.teamStats.Possession[0]);
const W = played.filter(m => m.result === 'V').length, N = played.filter(m => m.result === 'N').length, Lo = played.filter(m => m.result === 'D').length;
$('#kpis').innerHTML = [
  [t('Classement L1'), mon ? mon.rank + (LANG === 'fr' ? 'e' : '') : '–', mon ? `${sv(mon, 'Matchs')} journées` : '', 'n'],
  [t('Points'), mon ? sv(mon, 'Pts') : '–', mon ? `${sv(mon, 'V')}V · ${sv(mon, 'N')}N · ${sv(mon, 'D')}D` : '', 'n'],
  [t('Buts marqués'), gf, `${nf(gf / played.length, 2)} / match`, ''],
  [t('Buts encaissés'), ga, `${cs} clean sheets`, 'n'],
  ['Bilan', `${W}-${N}-${Lo}`, `${played.length} matchs officiels`, 'n'],
  [t('Possession'), poss.length ? nf(poss.reduce((a, b) => a + b, 0) / poss.length, 0) + ' %' : '–', `moyenne sur ${poss.length} matchs`, 'n'],
].map(([l, v, e, c]) => `<div class="kpi"><span>${l}</span><b>${v}</b><em class="${c}">${e}</em></div>`).join('');
/* top */
const pros = proPlayers();
const topOf = k => pros.map(p => ({ label: p.name.length > 17 ? p.first[0] + '. ' + p.last : p.name, v: st(p)[k] || 0, href: playerLink(p) })).filter(d => d.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
hbars($("#scorers"), topOf('goals')); hbars($("#assists"), topOf('assists'));
/* points curve */
let c = 0; const cum = L1.map(m => c += m.result === 'V' ? 3 : m.result === 'N' ? 1 : 0);
const leader = D.standings[1];
$('#ptsd').textContent = leader ? `Rythme du leader (${leader.team}) en pointillés` : '';
lineChart($('#pts'), [
  ...(leader ? [{ values: L1.map((_, i) => +(sv(leader, 'Pts') / sv(leader, 'Matchs') * (i + 1)).toFixed(1)), color: '#9aa0a8', dash: '5 4', width: 2 }] : []),
  { values: cum, color: '#d6142b', dots: true, tips: L1.map(m => `J${m.round.replace(/\D/g, '')} ${m.opponent} ${m.gf}-${m.ga}`) }
], { W: 400, H: 220, ymin: 0, labels: L1.map((m, i) => 'J' + (m.round.replace(/\D/g, '') || i + 1)) });
/* joueur du mois */
const lastMonth = lm ? lm.date.slice(0, 7) : '';
const monthM = played.filter(m => m.date.startsWith(lastMonth));
const pomRank = pros.map(p => { const xs = matchesOf(p).filter(x => x.m.date.startsWith(lastMonth)); return { p, g: xs.reduce((a, x) => a + x.goals, 0), min: xs.reduce((a, x) => a + x.min, 0), n: xs.length }; })
  .map(r => ({ ...r, score: r.g * 3 + r.min / 90 })).sort((a, b) => b.score - a.score);
const pom = pomRank[0];
const [yy, mm] = lastMonth.split('-');
$('#pom').innerHTML = pom ? `<h2>${t('Joueur du mois')} <small>${MONTHS[LANG][+mm - 1]} ${yy}</small></h2>
  <p class="d">Calcul maison : 3 points par but + 1 point par 90 minutes jouées, sur les ${monthM.length} matchs du mois.</p>
  <div class="row" style="gap:18px"><a href="${playerLink(pom.p)}">${photoTag(pom.p, 'mini" style="width:96px;height:96px')}</a>
  <div><div class="small" style="color:var(--red);font-weight:700;text-transform:uppercase">${posName(pom.p.posCode)}</div><a href="${playerLink(pom.p)}" style="font-size:22px;font-weight:800">${esc(pom.p.name)}</a>
  <div class="small" style="margin-top:4px">${pom.g} but(s) · ${pom.min} min · ${pom.n} matchs</div></div></div>
  <table style="margin-top:14px"><tr><th>#</th><th>Joueur</th><th class="r">Buts</th><th class="r">Min</th><th class="r">Score</th></tr>
  ${pomRank.slice(1, 5).map((r, i) => `<tr><td>${i + 2}</td><td><a class="lnk" href="${playerLink(r.p)}">${esc(r.p.name)}</a></td><td class="r">${r.g}</td><td class="r">${r.min}</td><td class="r">${nf(r.score, 1)}</td></tr>`).join('')}</table>` : '';
/* forme */
$('#form5').innerHTML = played.slice(-5).map(m => `<a href="${matchLink(m)}" title="${esc(m.opponent)} ${m.gf}-${m.ga}" class="res ${resClass(m.result)}" style="width:34px;height:34px;line-height:34px;font-size:13px">${resLabel(m.result)}</a>`).join('');
const l5 = played.slice(-5); const g5 = l5.reduce((a, m) => a + m.gf, 0), c5 = l5.reduce((a, m) => a + m.ga, 0);
$('#formtxt').innerHTML = `Sur les 5 derniers matchs : ${l5.filter(m => m.result === 'V').length} victoires, ${g5} buts marqués et ${c5} encaissés.`;
$('#ext').innerHTML = extLinks('AS Monaco', 'team') + (WG.team.length ? WG.team.map(widgetFrame).join('') : '');
/* effectif */
let pf = 'all';
const renderSquad = () => {
  const ps = pros.filter(p => pf === 'all' || p.posCode === pf).sort((a, b) => (a.number ?? 99) - (b.number ?? 99));
  $('#squad').innerHTML = ps.map(p => { const s = st(p); return p.posCode === 'G' ? pcard(p, ['Matchs', s.apps ?? 0], ['Minutes', s.min ?? 0]) : pcard(p, ['Matchs', s.apps ?? 0], [p.posCode === 'D' ? 'Duels' : 'Buts', p.posCode === 'D' ? (s.duelsPct != null ? s.duelsPct + '%' : '–') : (s.goals ?? 0)]); }).join('');
};
compTabs($('#ptabs'), [['all', t('Tous')], ['G', t('Gardiens')], ['D', t('Défenseurs')], ['M', t('Milieux')], ['A', t('Attaquants')]], 'all', c => { pf = c; renderSquad(); });
renderSquad();

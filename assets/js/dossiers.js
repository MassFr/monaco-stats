header('dossiers.html');
const OFF = playedMatches().filter(m => m.comp !== 'AM').sort((a, b) => a.date.localeCompare(b.date));
const DET = OFF.filter(m => m.lineup.length);
const NEXT = (D.fixtures || []).find(f => f.comp !== 'AM') || (D.fixtures || [])[0];
$('#sub').textContent = NEXT ? `Prochain match : ${NEXT.monacoHome ? 'Monaco – ' + NEXT.opponent : NEXT.opponent + ' – Monaco'}, ${fdate(NEXT.date, true)}${NEXT.time ? ' à ' + NEXT.time : ''} (${NEXT.compName}${NEXT.round ? ', ' + NEXT.round : ''})` : '';
const pname = p => p ? (p.first ? p.first[0] + '. ' : '') + (p.last || p.name) : '?';

/* ---------- suspensions (règles simplifiées) ---------- */
const cardsOf = (id, comp) => { const out = []; OFF.filter(m => comp === 'any' || m.comp === comp).forEach(m => m.events.forEach(e => { if (e.id === id && (e.type === 'yellow' || e.type === 'red')) out.push({ m, type: e.type }); })); return out; };
const susp = [], threat = [];
proPlayers().concat(D.players.filter(p => p.group !== 'pro' && p.matches.length)).forEach(p => {
  // Ligue 1 : 3 avertissements sur 10 matchs officiels = 1 match ; rouge = au moins 1 match
  const l1 = OFF.filter(m => m.comp === 'L1'), last10 = l1.slice(-10), y10 = cardsOf(p.id, 'L1').filter(c => c.type === 'yellow' && last10.includes(c.m)).length;
  const reds = cardsOf(p.id, 'any').filter(c => c.type === 'red'), lastRed = reds.at(-1);
  if (lastRed) { const after = OFF.filter(m => m.comp === lastRed.m.comp && m.date > lastRed.m.date).length; if (after === 0) susp.push({ p, why: `Carton rouge le ${fdate(lastRed.m.date)} (${lastRed.m.compName})`, comp: lastRed.m.comp }); }
  if (y10 >= 2) threat.push({ p, why: `${y10} cartons jaunes sur les 10 derniers matchs de L1 : ${y10 >= 3 ? 'suspension probable' : 'un de plus = suspension'}`, comp: 'L1', lvl: y10 });
  const ue = cardsOf(p.id, 'UECL').filter(c => c.type === 'yellow').length;
  if (ue === 2 || ue === 4) threat.push({ p, why: `${ue} jaunes en Conference League : le prochain = 1 match de suspension`, comp: 'UECL', lvl: 2 });
});
$('#susp').innerHTML = `<h3 style="font-size:14px;margin-bottom:6px">Suspensions et menaces</h3>` + (susp.length || threat.length ? `<table>${susp.map(x => `<tr><td>${photoTag(x.p)} <a class="lnk" href="${playerLink(x.p)}">${esc(x.p.name)}</a></td><td><span class="pill r">Suspendu ?</span></td><td class="small">${esc(x.why)}</td></tr>`).join('')}${threat.sort((a, b) => b.lvl - a.lvl).map(x => `<tr><td>${photoTag(x.p)} <a class="lnk" href="${playerLink(x.p)}">${esc(x.p.name)}</a></td><td><span class="pill" style="background:#ffb020;color:#14161a">${x.comp}</span></td><td class="small">${esc(x.why)}</td></tr>`).join('')}</table><p class="small" style="margin-top:6px">Règles simplifiées : LFP (3 avertissements en 10 matchs) et UEFA (suspension après le 3e et le 5e jaune). La commission de discipline a le dernier mot. ${OFF.length - DET.length} match(s) sans feuille de match publiée ne sont pas comptés.</p>` : '<div class="small">Aucun joueur sous la menace.</div>');
const last3 = DET.slice(-3), inj = [];
DET.slice(-4).forEach(m => m.events.forEach(e => { if (e.type === 'injury' && e.id && PL[e.id]) inj.push({ p: PL[e.id], m }); }));
const absent = proPlayers().filter(p => (st(p).apps || 0) >= 3 && !last3.some(m => m.participation?.[p.id]));
$('#abs').innerHTML = `<h3 style="font-size:14px;margin-bottom:6px">Absents des 3 derniers matchs avec feuille publiée</h3>` + (inj.length ? inj.map(x => `<div class="small">🩹 <a class="lnk" href="${playerLink(x.p)}">${esc(x.p.name)}</a> : sorti sur blessure contre ${esc(x.m.opponent)} (${fdate(x.m.date)})</div>`).join('') : '') +
  (absent.length ? `<div class="links" style="margin-top:6px">${absent.map(p => `<a href="${playerLink(p)}">${esc(p.name)} · ${st(p).apps} matchs cette saison</a>`).join('')}</div>` : '<div class="small">Tous les joueurs réguliers ont joué récemment.</div>');

/* ---------- compo probable ---------- */
(function () {
  const recent = OFF.filter(m => m.lineup.length >= 11).slice(-6);
  if (!recent.length) return;
  const fcount = {}; recent.forEach(m => { const f = ['D', 'M', 'A'].map(k => m.lineup.filter(x => x.posCode === k).length).join('-'); fcount[f] = (fcount[f] || 0) + 1; });
  const form = Object.entries(fcount).sort((a, b) => b[1] - a[1])[0][0], n = form.split('-').map(Number);
  const out = new Set([...susp.map(x => x.p.id), ...inj.map(x => x.p.id), ...absent.map(p => p.id)]);
  // score : titularisations récentes (pondérées, les plus récentes comptent plus) au même poste
  const score = {}; recent.forEach((m, i) => { const w = 1 + i * .35; m.lineup.forEach(x => { if (!x.id) return; (score[x.posCode] = score[x.posCode] || {}); score[x.posCode][x.id] = (score[x.posCode][x.id] || 0) + w; }); });
  const tot = recent.reduce((a, _, i) => a + 1 + i * .35, 0), used = new Set(), XI = {};
  ['G', 'D', 'M', 'A'].forEach((k, li) => { const need = k === 'G' ? 1 : n[li - 1];
    XI[k] = Object.entries(score[k] || {}).filter(([id]) => !out.has(id) && !used.has(id) && PL[id]).sort((a, b) => b[1] - a[1]).slice(0, need).map(([id, s]) => { used.add(id); return { p: PL[id], c: Math.min(99, Math.round(100 * s / tot)) }; });
    if (XI[k].length < need) proPlayers().filter(p => p.posCode === k && !out.has(p.id) && !used.has(p.id)).sort((a, b) => (st(b).min || 0) - (st(a).min || 0)).slice(0, need - XI[k].length).forEach(p => { used.add(p.id); XI[k].push({ p, c: 0 }); }); });
  // ordre gauche-droite : position moyenne dans la ligne publiée
  const latOf = (id, k) => { const v = recent.map(m => { const g = m.lineup.filter(x => x.posCode === k); const i = g.findIndex(x => x.id === id); return i < 0 ? null : (i + .5) / g.length; }).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b) / v.length : .5; };
  Object.keys(XI).forEach(k => XI[k].sort((a, b) => latOf(a.p.id, k) - latOf(b.p.id, k)));
  if (XI.M && XI.M.length >= 4) {  // l'ordre du club au milieu n'est pas fiable : les 2 plus gros centreurs vont dans les couloirs
    const cr = x => { const t = st(x.p); return t.min ? per90(t.crosses || 0, t.min) : 0; };
    const wide = XI.M.slice().sort((a, b) => cr(b) - cr(a)).slice(0, 2).sort((a, b) => XI.M.indexOf(a) - XI.M.indexOf(b));
    XI.M = [wide[0], ...XI.M.filter(x => !wide.includes(x)), wide[1]];
  }
  $('#lnext').textContent = NEXT ? `contre ${NEXT.opponent}` : '';
  $('#ld').innerHTML = `Système le plus utilisé sur les ${recent.length} derniers matchs officiels : <b>${form}</b>. Les titulaires récents au même poste sont favoris, les plus récents comptent davantage ; les suspendus, les blessés repérés et les absents des 3 derniers matchs sont écartés. % = part des derniers matchs commencés à ce poste. C'est une projection, pas la compo officielle.`;
  const S = $('#lpitch'), W = 520, H = 600; S.setAttribute('viewBox', `0 0 ${W} ${H}`); S.style.maxWidth = '560px';
  svgEl(S, 'rect', { x: 0, y: 0, width: W, height: H, rx: 14, fill: '#2f8a4a' });
  const ln = { stroke: 'rgba(255,255,255,.7)', 'stroke-width': 2, fill: 'none' };
  svgEl(S, 'rect', { x: 14, y: 14, width: W - 28, height: H - 28, ...ln }); svgEl(S, 'line', { x1: 14, x2: W - 14, y1: H / 2, y2: H / 2, ...ln }); svgEl(S, 'circle', { cx: W / 2, cy: H / 2, r: 50, ...ln });
  svgEl(S, 'rect', { x: W / 2 - 110, y: H - 14 - 90, width: 220, height: 90, ...ln }); svgEl(S, 'rect', { x: W / 2 - 110, y: 14, width: 220, height: 90, ...ln });
  const rows = { G: H - 85, D: H - 175, M: H - 310, A: 105 };
  ['G', 'D', 'M', 'A'].forEach(k => (XI[k] || []).forEach((x, i, arr) => { const cx = W * (i + 1) / (arr.length + 1), cy = rows[k] - (k === 'M' && arr.length >= 4 && (i === 0 || i === arr.length - 1) ? 40 : 0);
    svgEl(S, 'circle', { cx, cy, r: 21, fill: '#d6142b', stroke: '#fff', 'stroke-width': 3 });
    svgEl(S, 'text', { x: cx, y: cy + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 800, fill: '#fff' }, x.p.number || '');
    const a = svgEl(S, 'a', { href: playerLink(x.p) }); svgEl(a, 'text', { x: cx, y: cy + 40, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: '#fff' }, pname(x.p));
    svgEl(S, 'text', { x: cx, y: cy + 55, 'text-anchor': 'middle', 'font-size': 11, fill: 'rgba(255,255,255,.8)' }, x.c ? x.c + ' %' : 'remplaçant'); }));
  const alts = ['G', 'D', 'M', 'A'].map(k => Object.entries(score[k] || {}).filter(([id]) => !used.has(id) && !out.has(id) && PL[id]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => pname(PL[id]))).flat();
  $('#lalt').textContent = alts.length ? 'Alternatives : ' + alts.join(', ') + '.' : '';
})();

/* ---------- paliers ---------- */
(function () {
  const STEPS_A = [25, 50, 75, 100, 150, 200, 250, 300, 350, 400], STEPS_G = [5, 10, 20, 25, 30, 40, 50, 75, 100];
  const rows = proPlayers().map(p => { const c = (p.career || []).filter(x => /monaco/i.test(x.club)); const s = st(p);
    const a = c.reduce((t, x) => t + (x.apps || 0), 0) + (s.apps || 0), g = c.reduce((t, x) => t + (x.goals || 0), 0) + (s.goals || 0);
    const na = STEPS_A.find(v => v > a), ng = STEPS_G.find(v => v > g);
    return { p, a, g, na, ng, da: na ? na - a : 99, dg: ng ? ng - g : 99 }; }).filter(r => r.a);
  const near = rows.filter(r => r.da <= 5 || (r.dg <= 3 && r.g >= 3)).sort((x, y) => Math.min(x.da, x.dg * 2) - Math.min(y.da, y.dg * 2));
  $('#miles').innerHTML = `<div class="links" style="margin-bottom:12px">${near.map(r => `<a href="${playerLink(r.p)}"><b>${esc(r.p.name)}</b> : ${r.da <= 5 ? `encore ${r.da} match${r.da > 1 ? 's' : ''} pour atteindre ${r.na}` : ''}${r.da <= 5 && r.dg <= 3 && r.g >= 3 ? ' · ' : ''}${r.dg <= 3 && r.g >= 3 ? `encore ${r.dg} but${r.dg > 1 ? 's' : ''} pour atteindre ${r.ng}` : ''}</a>`).join('') || '<span class="small">Aucun palier proche.</span>'}</div>
   <table><tr><th>Joueur</th><th class="r">Matchs avec Monaco</th><th class="r">Buts avec Monaco</th><th>Prochain palier</th></tr>${rows.sort((x, y) => y.a - x.a).slice(0, 15).map(r => `<tr><td>${photoTag(r.p)} <a class="lnk" href="${playerLink(r.p)}">${esc(r.p.name)}</a></td><td class="r"><b>${r.a}</b></td><td class="r">${r.g}</td><td class="small">${r.na ? `${r.na} matchs (−${r.da})` : ''}${r.ng && r.g ? ` · ${r.ng} buts (−${r.dg})` : ''}</td></tr>`).join('')}</table>`;
})();

/* ---------- records de la saison ---------- */
(function () {
  if (!OFF.length) return;
  const big = OFF.slice().sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)[0], worst = OFF.slice().sort((a, b) => (a.gf - a.ga) - (b.gf - b.ga))[0];
  let run = 0, best = 0, wr = 0, bw = 0, cs = 0, bcs = 0; OFF.forEach(m => { run = m.result !== 'D' ? run + 1 : 0; best = Math.max(best, run); wr = m.result === 'V' ? wr + 1 : 0; bw = Math.max(bw, wr); cs = m.ga === 0 ? cs + 1 : 0; bcs = Math.max(bcs, cs); });
  let cur = 0; for (let i = OFF.length - 1; i >= 0 && OFF[i].result !== 'D'; i--) cur++;
  const scorers = {}; OFF.forEach(m => m.events.forEach(e => { if (e.type === 'goal' && !e.opponent && e.id) { scorers[e.id] = scorers[e.id] || new Set(); scorers[e.id].add(m.id); } }));
  const multi = []; OFF.forEach(m => { const c = {}; m.events.forEach(e => { if (e.type === 'goal' && !e.opponent && e.id) c[e.id] = (c[e.id] || 0) + 1; }); Object.entries(c).forEach(([id, k]) => { if (k >= 2 && PL[id]) multi.push(`${pname(PL[id])} (${k}) contre ${m.opponent}`); }); });
  const R = [['Plus large victoire', `<a class="lnk" href="${matchLink(big.m || big)}">${big.gf}-${big.ga} contre ${esc(big.opponent)}</a> (${fdate(big.date)})`],
    ['Plus lourde défaite', worst.gf < worst.ga ? `<a class="lnk" href="${matchLink(worst)}">${worst.gf}-${worst.ga} contre ${esc(worst.opponent)}</a> (${fdate(worst.date)})` : 'aucune défaite'],
    ['Plus longue série sans défaite', `${best} matchs (en cours : ${cur})`], ['Plus longue série de victoires', `${bw} matchs`], ['Plus longue série sans encaisser', `${bcs} match${bcs > 1 ? 's' : ''}`],
    ['Doublés ou mieux', multi.length ? esc(multi.join(' · ')) : 'aucun'], ['Buteurs différents', `${Object.keys(scorers).length} joueurs`]];
  $('#srec').innerHTML = `<table>${R.map(([l, v]) => `<tr><td class="small">${l}</td><td>${v}</td></tr>`).join('')}</table><p class="small" style="margin-top:6px">Matchs officiels uniquement, ${OFF.length} joués.</p>`;
  const l1 = OFF.filter(m => m.comp === 'L1').length || 1;
  const P = proPlayers().map(p => ({ p, g: st(p, SEASON, 'L1').goals || 0 })).filter(x => x.g).sort((a, b) => b.g - a.g).slice(0, 6);
  const H = (D.history?.seasons || []).filter(s => s.sg).sort((a, b) => b.sg - a.sg).slice(0, 3);
  $('#pace').innerHTML = `<table><tr><th>Joueur</th><th class="r">Buts L1</th><th class="r">Projection</th></tr>${P.map(x => `<tr><td><a class="lnk" href="${playerLink(x.p)}">${esc(x.p.name)}</a></td><td class="r">${x.g}</td><td class="r"><b>${Math.round(x.g / l1 * 34)}</b></td></tr>`).join('')}</table><p class="small" style="margin-top:8px">Références : ${H.map(s => `${esc(s.scorer)} ${s.sg} buts en ${s.season}`).join(' · ')}. Projection au rythme actuel sur ${l1} journées jouées, simple règle de trois.</p>`;
})();

/* ---------- machine à remonter le temps ---------- */
(function () {
  const H = D.history?.seasons || [], me = (D.standings || []).find(r => r.monaco);
  if (!H.length || !me) { $('#tm').innerHTML = '<div class="empty">Données indisponibles.</div>'; return; }
  const [pts, p, w, d, l, gf, ga] = me.vals, cur = { season: SEASON, tag: 'Saison en cours', p, w, d, l, gf, ga, pos: me.rank };
  const norm = s => ({ ...s, ppm: (3 * s.w + s.d) / s.p, gfm: s.gf / s.p, gam: s.ga / s.p, wp: 100 * s.w / s.p });
  const C = norm(cur);
  const show = key => { const S = norm(H.find(h => h.season === key));
    const rows = [['Points (projetés sur 34)', Math.round(C.ppm * 34), Math.round(S.ppm * 34)], ['Victoires', Math.round(C.wp) + ' %', Math.round(S.wp) + ' %'], ['Buts marqués / match', nf(C.gfm, 2), nf(S.gfm, 2)], ['Buts encaissés / match', nf(C.gam, 2), nf(S.gam, 2)], ['Classement', C.pos + 'e (en cours)', S.pos + 'e'], ['Meilleur buteur L1', (() => { const b = proPlayers().map(q => ({ q, g: st(q, SEASON, 'L1').goals || 0 })).sort((a, b) => b.g - a.g)[0]; return b ? `${pname(b.q)} (${b.g})` : '–'; })(), `${S.scorer} (${S.sg})`], ['Europe', '', S.europe || '—']];
    const better = (a, b, inv) => (inv ? a < b : a > b);
    $('#tm').innerHTML = `<div class="row" style="gap:16px;align-items:stretch;flex-wrap:wrap"><div style="flex:1;min-width:260px"><table><tr><th></th><th class="r">${SEASON}</th><th class="r">${S.season}<br><span class="small">${esc(S.tag)}</span></th></tr>${rows.map(([l, a, b], i) => `<tr><td class="small">${l}</td><td class="r"${i < 4 && better(parseFloat(String(a).replace(',', '.')), parseFloat(String(b).replace(',', '.')), i === 3) ? ' style="color:var(--green);font-weight:800"' : ' style="font-weight:700"'}>${esc(a)}</td><td class="r">${esc(b)}</td></tr>`).join('')}</table></div>
     <div style="flex:1;min-width:260px"><svg id="tmsvg" width="100%"></svg></div></div>
     <p class="small" style="margin-top:8px">Verdict : au rythme actuel, Monaco ferait ${Math.round(C.ppm * 34)} points sur 34 journées, contre ${Math.round(S.ppm * 34)} pour l'équipe de ${S.season} ramenée au même nombre de matchs (${S.p} matchs à l'époque${S.season < '1994' ? ', victoire à 2 points recalculée à 3' : ''}).</p>`;
    const sv = $('#tmsvg'), all = H.map(norm).concat([C]).sort((a, b) => b.ppm - a.ppm), mx = all[0].ppm * 34;
    sv.setAttribute('viewBox', `0 0 420 ${all.length * 24 + 10}`);
    all.forEach((s, i) => { const y = 6 + i * 24, wv = 280 * (s.ppm * 34) / mx, mine = s === C, sel = s.season === key;
      svgEl(sv, 'text', { x: 0, y: y + 13, 'font-size': 12, fill: mine ? '#d6142b' : cssVar('--ink'), 'font-weight': mine || sel ? 800 : 400 }, s.season);
      svgEl(sv, 'rect', { x: 62, y, width: wv, height: 17, rx: 5, fill: mine ? '#d6142b' : sel ? '#14161a' : '#c9ccd2' });
      svgEl(sv, 'text', { x: 68 + wv, y: y + 13, 'font-size': 12, fill: cssVar('--muted') }, Math.round(s.ppm * 34) + ' pts'); });
  };
  const def = H.find(h => h.season === '2016/17') ? '2016/17' : H[0].season;
  compTabs($('#tmtabs'), H.slice().reverse().map(h => [h.season, h.season]), def, show); show(def);
})();

/* ---------- prêtés ---------- */
(function () {
  const L = D.loans || [];
  $('#loand').textContent = 'Prêts annoncés pour la saison. Aucune source gratuite autorisée ne publie leurs stats au club de prêt : elles s\'affichent si tu les remplis dans data/prets.json, sinon les liens mènent à leur fiche.';
  $('#loans').innerHTML = L.length ? `<table><tr><th>Joueur</th><th>Club de prêt</th><th class="r">Matchs</th><th class="r">Min</th><th class="r">Buts</th><th></th></tr>${L.map(x => `<tr><td><b>${esc(x.name)}</b> <span class="small">${posName(x.pos)}</span></td><td>${esc(x.club)} <span class="small">${esc(x.country || '')}, depuis le ${fdate(x.since, true)}</span></td><td class="r">${x.apps ?? '–'}</td><td class="r">${x.min ?? '–'}</td><td class="r">${x.goals ?? '–'}</td><td><div class="links"><a href="https://www.sofascore.com/fr/search?q=${encodeURIComponent(x.name)}" target="_blank" rel="noopener">Sofascore ↗</a><a href="https://www.transfermarkt.fr/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(x.name)}" target="_blank" rel="noopener">Transfermarkt ↗</a></div></td></tr>`).join('')}</table>` : '<div class="empty">Aucun prêt renseigné.</div>';
})();

/* ---------- parcours academy -> pros ---------- */
(function () {
  const g = k => D.players.filter(p => p.group === k), deb = D.players.filter(p => p.group !== 'pro' && p.matches.length), hg = proPlayers().filter(p => p.homegrown);
  const steps = [['U17', g('u17').length, 'joueurs'], ['U19', g('u19').length, 'joueurs'], ['Groupe élite', g('elite').length, 'joueurs'], ['Ont joué avec les pros', deb.length, 'cette saison'], ['Formés au club, dans l\'effectif pro', hg.length, 'joueurs']];
  const mx = Math.max(...steps.map(s => s[1]));
  $('#path').innerHTML = steps.map(([l, v, u], i) => `<div style="margin:0 auto 6px;width:${40 + 60 * v / mx}%;background:${i >= 3 ? '#d6142b' : 'var(--soft)'};color:${i >= 3 ? '#fff' : 'var(--ink)'};border-radius:10px;padding:8px 12px;text-align:center"><b>${v}</b> ${u} · ${l}</div>`).join('') +
    `<h3 style="font-size:14px;margin:14px 0 6px">Formés au club, temps de jeu pro cette saison</h3><table>${hg.map(p => ({ p, s: st(p) })).sort((a, b) => (b.s.min || 0) - (a.s.min || 0)).map(({ p, s }) => `<tr><td>${photoTag(p)} <a class="lnk" href="${playerLink(p)}">${esc(p.name)}</a></td><td class="small">${p.age ? p.age + ' ans' : ''}${p.joined ? ' · au club depuis ' + esc(p.joined.replace(/^\d+ /, '')) : ''}</td><td class="r">${s.apps || 0} matchs · ${s.min || 0} min</td></tr>`).join('')}</table>` +
    (deb.length ? `<h3 style="font-size:14px;margin:14px 0 6px">Jeunes lancés avec les pros</h3><div class="links">${deb.map(p => `<a href="${playerLink(p)}">${esc(p.name)} (${groupName(p.group)}) · ${p.matches.length} match${p.matches.length > 1 ? 's' : ''}</a>`).join('')}</div>` : '');
})();

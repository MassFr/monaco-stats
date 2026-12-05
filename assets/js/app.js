/* Monaco Stats — fonctions communes (en-tête, langue, thème, recherche, graphiques) */
const D = window.MS_DATA;
const NS = 'http://www.w3.org/2000/svg';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
/* paramètres d'URL : #id (pages joueur/match) ou #a-vs-b (comparer) ; ?id= reste accepté */
const qs = k => { const h = decodeURIComponent(location.hash.slice(1)); if (h) { if (k === 'id') return h; const [a, b] = h.split('-vs-'); if (k === 'a') return a; if (k === 'b') return b; } return new URLSearchParams(location.search).get(k); };
window.addEventListener('hashchange', () => location.reload());
const LS = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

/* ---------- i18n ---------- */
const I18N = {
  en: { 'Plus': 'More', 'Dossiers': 'Features',
    'Accueil':'Home','Joueurs':'Players','Matchs':'Matches','Comparer':'Compare','Jeunes':'Academy','Classements':'Rankings',
    'Rechercher un joueur…':'Search a player…','Saison':'Season','Effectif':'Squad','Tous':'All','Gardiens':'Goalkeepers',
    'Défenseurs':'Defenders','Milieux':'Midfielders','Attaquants':'Forwards','Matchs joués':'Appearances','Minutes':'Minutes',
    'Buts':'Goals','Passes déc.':'Assists','Titularisations':'Starts','Prochain match':'Next match','Dernier match':'Last match',
    'Voir le match →':'Match page →','Meilleurs buteurs':'Top scorers','Meilleurs passeurs':'Top assisters','Toutes compét.':'All comps',
    'Points cumulés':'Cumulative points','Classement L1':'L1 position','Points':'Points','Buts marqués':'Goals scored',
    'Buts encaissés':'Goals conceded','Possession':'Possession','Profil du joueur':'Player profile','Forme récente':'Recent form',
    'Derniers matchs':'Recent matches','Carte de chaleur des tirs':'Shot heat map','Historique':'Career history','Par compétition':'By competition',
    'Partager':'Share','Exporter CSV':'Export CSV','Imprimer / PDF':'Print / PDF','Composition':'Line-up','Événements':'Events',
    'Statistiques d\'équipe':'Team stats','Résumé du match':'Match summary','Calendrier':'Fixtures','Résultats':'Results',
    'Classement':'Standings','Équipe de la saison':'Team of the season','Joueur du mois':'Player of the month',
    'Progression vs saison passée':'Progress vs last season','Joueurs similaires':'Similar players','Données':'Data',
    'Sur les autres sites':'On other sites','Mode sombre':'Dark mode','Âge':'Age','Nationalité':'Nationality','Arrivée':'Joined',
    'Pied fort':'Strong foot','Naissance':'Born','Formé au club':'Academy graduate','Groupe élite':'Elite group'
  }
};
let LANG = LS.get('ms-lang') || 'fr';
const t = s => (LANG === 'fr' ? s : (I18N.en[s] || s));
function applyI18n(root = document) {
  if (LANG === 'fr') return;
  $$('[data-i]', root).forEach(e => { e.textContent = t(e.dataset.i); });
  const ph = $('#q'); if (ph) ph.placeholder = t('Rechercher un joueur…');
}

/* ---------- formatting ---------- */
const nf = (v, d = 0) => v == null || isNaN(v) ? '–' : Number(v).toLocaleString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const per90 = (v, min) => min ? v * 90 / min : 0;
const MONTHS = { fr: ['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'], en: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'] };
const fdate = (iso, long) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[LANG][m - 1]}${long ? ' ' + y : ''}`; };
const POS = { G: ['Gardien', 'Goalkeeper'], D: ['Défenseur', 'Defender'], M: ['Milieu', 'Midfielder'], A: ['Attaquant', 'Forward'], '?': ['', ''] };
const posName = c => POS[c] ? POS[c][LANG === 'fr' ? 0 : 1] : '';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- data helpers ---------- */
const SEASON = D.meta.season, PREV = D.meta.prevSeason;
const PL = Object.fromEntries(D.players.map(p => [p.id, p]));
const MT = Object.fromEntries(D.matches.map(m => [m.id, m]));
const st = (p, season = SEASON, comp = 'all') => (p.seasons?.[season]?.[comp]) || {};
const proPlayers = () => D.players.filter(p => p.group === 'pro');
const playerLink = p => `joueur.html#${p.id}`;
const matchLink = m => `match.html#${m.id}`;
const photoTag = (p, cls = 'mini') => p?.photo ? `<img class="${cls}" src="${esc(p.photo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : `<span class="${cls}" style="display:inline-block"></span>`;
const resClass = r => ({ V: 'V', N: 'N', D: 'D' }[r]);
const resLabel = r => LANG === 'fr' ? r : ({ V: 'W', N: 'D', D: 'L' }[r]);
const noteClass = v => v >= 7.5 ? 'hi' : v >= 6.5 ? 'mid' : 'lo';

/* ---------- header / footer ---------- */
function header(active) {
  const links = [['index.html', 'Accueil'], ['joueurs.html', 'Joueurs'], ['matchs.html', 'Matchs'], ['classements.html', 'Classements'], ['comparer.html', 'Comparer'], ['jeunes.html', 'Jeunes'], ['dossiers.html', 'Dossiers']];
  const h = document.createElement('header');
  h.className = 'top';
  h.innerHTML = `<a class="logo" href="index.html"><i></i><span>Monaco Stats</span></a>
   <nav class="nav">${links.map(([u, l]) => `<a href="${u}" class="${active === u ? 'on' : ''}" data-i="${l}">${l}</a>`).join('')}</nav>
   <div class="tools"><input id="q" placeholder="Rechercher un joueur…" autocomplete="off">
    <select id="lang" title="Langue"><option value="fr">FR</option><option value="en">EN</option></select>
    <button class="tbtn" id="theme" title="Mode sombre">◐</button></div>
   <div class="search-res" id="sres"></div>`;
  document.body.prepend(h);
  const b = document.createElement('div');
  b.className = 'banner';
  b.innerHTML = LANG === 'fr'
    ? `Saison <b>${SEASON}</b> · données officielles d'<a href="https://www.asmonaco.com" target="_blank" rel="noopener"><u>asmonaco.com</u></a>, mises à jour le ${fdate(D.meta.updated.slice(0, 10), true)}. ${D.meta.xg ? `xG et notes Ligue 1 : <a href="https://www.xgstat.com/teams/monaco" target="_blank" rel="noopener"><u>xgstat.com</u></a> (au ${fdate(D.meta.xg.asOf)}).` : ''} Positions de tirs : en attente d'Understat.`
    : `Season <b>${SEASON}</b> · official data from <a href="https://www.asmonaco.com" target="_blank" rel="noopener"><u>asmonaco.com</u></a>, updated ${fdate(D.meta.updated.slice(0, 10), true)}. ${D.meta.xg ? `L1 xG and ratings: xgstat.com (as of ${D.meta.xg.asOf}).` : ''} Shot locations: waiting for Understat.`;
  h.after(b);
  $('#lang').value = LANG;
  $('#lang').onchange = e => { LS.set('ms-lang', e.target.value); location.reload(); };
  $('#theme').onclick = () => { const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = d; LS.set('ms-theme', d); };
  const q = $('#q'), r = $('#sres');
  q.oninput = () => {
    const v = q.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (v.length < 2) { r.style.display = 'none'; return; }
    const hits = D.players.filter(p => p.search.includes(v)).slice(0, 8);
    r.innerHTML = hits.map(p => `<a href="${playerLink(p)}">${photoTag(p, '')}<div><b>${esc(p.name)}</b><div class="small">${posName(p.posCode)} · ${groupName(p.group)}</div></div></a>`).join('') || `<div style="padding:10px 12px" class="small">Aucun résultat</div>`;
    r.style.display = 'block';
  };
  q.onkeydown = e => { if (e.key === 'Enter') { const a = $('a', r); if (a) location.href = a.href; } };
  document.addEventListener('click', e => { if (!h.contains(e.target)) r.style.display = 'none'; });
  const f = document.createElement('footer');
  f.className = 'foot';
  f.innerHTML = `Site perso non officiel, sans lien avec l'AS Monaco. Statistiques et photos : © AS Monaco (asmonaco.com), affichées par lien direct depuis leur site.
   Sources prévues : Understat (xG, positions de tirs, Ligue 1). Liens externes : FBref, Sofascore, WhoScored, Transfermarkt, ligue1.com, xgstat, The Analyst, FootyStats.`;
  document.body.append(f);
  /* barre d'onglets fixe en bas (mobile) */
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    players: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.6"/><path d="M16 14.6c2.8-.2 5 1.3 5.5 4.4"/>',
    matches: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M21 10.5l-5 -.5M17.5 19.5l-3-5M6.5 19.5l3-5M3 10.5l5-.5"/>',
    youth: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    more: '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>'
  };
  const tabs = [['index.html', 'Accueil', 'home'], ['joueurs.html', 'Joueurs', 'players'], ['matchs.html', 'Matchs', 'matches'], ['jeunes.html', 'Jeunes', 'youth']];
  const moreLinks = [['classements.html', 'Classements'], ['comparer.html', 'Comparer'], ['dossiers.html', 'Dossiers']];
  const inMore = moreLinks.some(([u]) => u === active);
  const svg = k => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${I[k]}</svg>`;
  const bn = document.createElement('nav');
  bn.className = 'bnav';
  bn.innerHTML = tabs.map(([u, l, k]) => `<a href="${u}" class="${active === u || (u === 'joueurs.html' && active === 'joueur.html') || (u === 'matchs.html' && active === 'match.html') ? 'on' : ''}">${svg(k)}<span data-i="${l}">${l}</span></a>`).join('') +
    `<button type="button" class="${inMore ? 'on' : ''}" id="bmore">${svg('more')}<span data-i="Plus">Plus</span></button>`;
  const sh = document.createElement('div');
  sh.className = 'bsheet';
  sh.innerHTML = `<div class="bsheet-in"><input id="q2" placeholder="Rechercher un joueur…" autocomplete="off"><div id="sres2"></div>${moreLinks.map(([u, l]) => `<a href="${u}" class="${active === u ? 'on' : ''}" data-i="${l}">${l}</a>`).join('')}</div>`;
  document.body.append(sh, bn);
  $('#bmore').onclick = e => { e.stopPropagation(); sh.classList.toggle('open'); if (sh.classList.contains('open')) setTimeout(() => $('#q2').focus({ preventScroll: true }), 50); };
  sh.onclick = e => { if (e.target === sh) sh.classList.remove('open'); };
  $('#q2').oninput = () => { const v = $('#q2').value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); $('#sres2').innerHTML = v.length < 2 ? '' : D.players.filter(p => p.search.includes(v)).slice(0, 6).map(p => `<a href="${playerLink(p)}">${esc(p.name)} <span class="small">${groupName(p.group)}</span></a>`).join(''); };
  applyI18n();
}
const groupName = g => ({ pro: LANG === 'fr' ? 'Pros' : 'First team', u19: 'U19', u17: 'U17', elite: t('Groupe élite') }[g] || g);
(function () { const th = LS.get('ms-theme') || document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); document.documentElement.dataset.theme = th; document.documentElement.lang = LANG; })();

/* ---------- external links ---------- */
const slugify = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function extLinks(name, kind = 'player', sofa = null) {
  const q = encodeURIComponent(name);
  const L = kind === 'player' ? [
    ['FBref', `https://fbref.com/search/search.fcgi?search=${q}`],
    ['Sofascore', sofa ? `https://www.sofascore.com/fr/football/player/${slugify(name)}/${sofa}` : `https://www.sofascore.com/fr/search?q=${q}`],
    ['FotMob', `https://www.fotmob.com/fr/search?q=${q}`],
    ['WhoScored', `https://fr.whoscored.com/search/?t=${q}`],
    ['Transfermarkt', `https://www.transfermarkt.fr/schnellsuche/ergebnis/schnellsuche?query=${q}`],
    ['FootyStats', `https://footystats.org/search?q=${q}`],
  ] : [
    ['FBref', 'https://fbref.com/en/squads/fd6114db/Monaco-Stats'],
    ['xgstat', 'https://www.xgstat.com/teams/monaco'],
    ['Sofascore', 'https://www.sofascore.com/fr/football/team/as-monaco/1653'],
    ['FotMob', 'https://www.fotmob.com/fr/teams/9829/overview/monaco'],
    ['WhoScored', 'https://fr.whoscored.com/teams/248/show/france-monaco'],
    ['ligue1.com', 'https://ligue1.com/fr/club-sheet/l1_championship_club_2026_9/statistics'],
    ['The Analyst', 'https://theanalyst.com/football/team/scm-146/monaco'],
    ['Transfermarkt', 'https://www.transfermarkt.fr/as-monaco/platzierungen/verein/162'],
    ['FootyStats', 'https://footystats.org/fr/clubs/as-monaco-fc-56'],
  ];
  return `<div class="links">${L.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('')}</div>`;
}

/* ---------- SVG helpers ---------- */
function svgEl(root, tag, attrs, txt) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (txt != null) e.textContent = txt; root.appendChild(e); return e; }
const cssVar = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function hbars(svg, data, opt = {}) {
  svg.innerHTML = ''; svg.style.maxWidth = '560px';
  if (!data.length) { svgEl(svg, 'text', { x: 0, y: 20, 'font-size': 13, fill: cssVar('--muted') }, '–'); return; }
  const max = Math.max(...data.map(d => d.v)) || 1, W = 400;
  svg.setAttribute('viewBox', `0 0 ${W} ${data.length * 38 + 6}`);
  data.forEach((d, i) => {
    const y = 6 + i * 38;
    const a = document.createElementNS(NS, 'a'); a.setAttribute('href', d.href || '#'); svg.appendChild(a);
    svgEl(a, 'text', { x: 0, y: y + 15, 'font-size': 13, 'font-weight': 600, fill: cssVar('--ink') }, d.label);
    svgEl(a, 'rect', { x: 130, y: y + 3, width: 220, height: 16, rx: 5, fill: cssVar('--soft') });
    svgEl(a, 'rect', { x: 130, y: y + 3, width: Math.max(4, 220 * d.v / max), height: 16, rx: 5, fill: i === 0 ? '#d6142b' : '#f08a96' });
    svgEl(a, 'text', { x: 360, y: y + 16, 'font-size': 13, 'font-weight': 800, fill: cssVar('--ink') }, opt.fmt ? opt.fmt(d.v) : d.v);
  });
}

function lineChart(svg, series, opt = {}) {
  svg.innerHTML = '';
  const W = opt.W || 560, H = opt.H || 240, L = 36, R = W - 14, T = 16, B = H - 34;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const all = series.flatMap(s => s.values);
  if (!all.length) return;
  const ymin = opt.ymin ?? Math.min(0, ...all), ymax = opt.ymax ?? (Math.max(...all) * 1.1 || 1);
  const n = Math.max(...series.map(s => s.values.length));
  const X = i => L + (n > 1 ? i * (R - L) / (n - 1) : (R - L) / 2), Y = v => B - (v - ymin) / (ymax - ymin) * (B - T);
  const ticks = opt.ticks || [ymin, (ymin + ymax) / 2, ymax].map(v => Math.round(v));
  ticks.forEach(v => { svgEl(svg, 'line', { x1: L, x2: R, y1: Y(v), y2: Y(v), stroke: cssVar('--line') }); svgEl(svg, 'text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end', 'font-size': 10.5, fill: cssVar('--muted') }, v); });
  series.forEach((s, si) => {
    if (s.area) {
      const defs = svgEl(svg, 'defs', {}); defs.innerHTML = `<linearGradient id="g${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.color}" stop-opacity=".22"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`;
      svgEl(svg, 'path', { d: `M${X(0)},${B} ` + s.values.map((v, i) => `L${X(i)},${Y(v)}`).join(' ') + ` L${X(s.values.length - 1)},${B} Z`, fill: `url(#g${si})` });
    }
    svgEl(svg, 'path', { d: s.values.map((v, i) => (i ? 'L' : 'M') + X(i) + ',' + Y(v)).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.width || 3, 'stroke-dasharray': s.dash || '', 'stroke-linejoin': 'round' });
    if (s.dots) s.values.forEach((v, i) => { const c = svgEl(svg, 'circle', { cx: X(i), cy: Y(v), r: 4.5, fill: cssVar('--card'), stroke: s.color, 'stroke-width': 2.5 }); if (s.tips) svgEl(c, 'title', {}, s.tips[i]); });
  });
  if (opt.labels) opt.labels.forEach((l, i) => { if (n <= 14 || i % Math.ceil(n / 12) === 0) svgEl(svg, 'text', { x: X(i), y: B + 20, 'text-anchor': 'middle', 'font-size': 10, fill: cssVar('--muted') }, l); });
  if (opt.hline != null) svgEl(svg, 'line', { x1: L, x2: R, y1: Y(opt.hline), y2: Y(opt.hline), stroke: cssVar('--ink'), 'stroke-dasharray': '5 5', opacity: .45 });
}

function radar(svg, axes, sets) {
  svg.innerHTML = '';
  svg.setAttribute('viewBox', '-30 0 520 420');
  const cx = 230, cy = 205, rad = 145, n = axes.length;
  const pt = (i, v) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(a) * rad * v / 100, cy + Math.sin(a) * rad * v / 100]; };
  [25, 50, 75, 100].forEach(l => svgEl(svg, 'polygon', { points: axes.map((_, i) => pt(i, l).join(',')).join(' '), fill: l === 100 ? cssVar('--soft') : 'none', stroke: cssVar('--line') }));
  axes.forEach((_, i) => { const [a, b] = pt(i, 100); svgEl(svg, 'line', { x1: cx, y1: cy, x2: a, y2: b, stroke: cssVar('--line') }); });
  svgEl(svg, 'polygon', { points: axes.map((_, i) => pt(i, 50).join(',')).join(' '), fill: 'none', stroke: '#9aa0a8', 'stroke-dasharray': '4 4' });
  sets.forEach(s => {
    svgEl(svg, 'polygon', { points: s.values.map((v, i) => pt(i, Math.max(3, v)).join(',')).join(' '), fill: s.fill, stroke: s.color, 'stroke-width': 2.5, 'stroke-linejoin': 'round' });
    s.values.forEach((v, i) => { const [p, q] = pt(i, Math.max(3, v)); const c = svgEl(svg, 'circle', { cx: p, cy: q, r: 4, fill: s.color, stroke: '#fff', 'stroke-width': 1.5 }); svgEl(c, 'title', {}, `${axes[i]} : ${Math.round(v)}`); });
  });
  axes.forEach((a, i) => {
    const [lx, ly] = pt(i, 122), anchor = Math.abs(lx - cx) < 10 ? 'middle' : lx > cx ? 'start' : 'end';
    svgEl(svg, 'text', { x: lx, y: ly - 3, 'text-anchor': anchor, 'font-size': 12.5, 'font-weight': 600, fill: cssVar('--ink') }, a);
    if (sets.length === 1) svgEl(svg, 'text', { x: lx, y: ly + 13, 'text-anchor': anchor, 'font-size': 12, 'font-weight': 700, fill: '#d6142b' }, Math.round(sets[0].values[i]));
  });
}

/* percentile of value among list */
function pctile(v, list) { if (!list.length) return 0; const below = list.filter(x => x < v).length, eq = list.filter(x => x === v).length; return 100 * (below + eq / 2) / list.length; }

/* ---------- pitch ---------- */
function drawPitch(x, W, H, pad, vertical) {
  const L = vertical ? 68 : 105, Wd = vertical ? 105 : 68;
  const sx = (W - 2 * pad) / L, sy = (H - 2 * pad) / Wd;
  const P = (a, b) => [pad + a * sx, pad + b * sy];
  x.fillStyle = '#2f8a4a'; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 14; i++) if (i % 2) { x.fillStyle = 'rgba(255,255,255,.035)'; vertical ? x.fillRect(0, pad + i * 7.5 * sy, W, 7.5 * sy) : x.fillRect(pad + i * 7.5 * sx, 0, 7.5 * sx, H); }
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 2.5;
  const rect = (a, b, c, d) => { const [p1, q1] = P(a, b), [p2, q2] = P(c, d); x.strokeRect(p1, q1, p2 - p1, q2 - q1); };
  if (!vertical) {
    rect(0, 0, 105, 68); rect(0, 13.84, 16.5, 54.16); rect(0, 24.84, 5.5, 43.16); rect(88.5, 13.84, 105, 54.16); rect(99.5, 24.84, 105, 43.16);
    x.beginPath(); x.moveTo(...P(52.5, 0)); x.lineTo(...P(52.5, 68)); x.stroke();
    x.beginPath(); x.arc(...P(52.5, 34), 9.15 * sx, 0, 7); x.stroke();
  } else {
    rect(0, 0, 68, 105); rect(13.84, 0, 54.16, 16.5); rect(24.84, 0, 43.16, 5.5); rect(13.84, 88.5, 54.16, 105); rect(24.84, 99.5, 43.16, 105);
    x.beginPath(); x.moveTo(...P(0, 52.5)); x.lineTo(...P(68, 52.5)); x.stroke();
    x.beginPath(); x.arc(...P(34, 52.5), 9.15 * sx, 0, 7); x.stroke();
  }
  return { P, sx, sy };
}

/* shot heat map: shots = [{x:0..1 (length, 1 = goal), y:0..1, goal:bool, xg}] — format Understat */
function shotHeatmap(canvas, shots) {
  const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height, pad = 30;
  const sx = (W - 2 * pad) / 68, sy = (H - 2 * pad) / 52.5, P = (mx, my) => [pad + mx * sx, pad + my * sy];
  x.fillStyle = '#2f8a4a'; x.fillRect(0, 0, W, H);
  const pts = shots.map(s => ({ mx: s.y * 68, my: (1 - s.x) * 105, goal: s.goal, xg: s.xg })).filter(p => p.my <= 52.5);
  const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d');
  pts.forEach(p => { const [px, py] = P(p.mx, p.my); const g = o.createRadialGradient(px, py, 0, px, py, 95); g.addColorStop(0, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(px - 95, py - 95, 190, 190); });
  if (pts.length) {
    const img = o.getImageData(0, 0, W, H), d = img.data; let mx = 0; for (let i = 3; i < d.length; i += 4) mx = Math.max(mx, d[i]);
    const stops = [[0, [255, 220, 120, 0]], [.2, [255, 210, 90, 110]], [.45, [255, 160, 32, 180]], [.7, [232, 67, 28, 215]], [1, [165, 14, 32, 235]]];
    const col = t => { for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]) { const [a, ca] = stops[k - 1], [b, cb] = stops[k]; const f = (t - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * f); } return stops.at(-1)[1]; };
    for (let i = 0; i < d.length; i += 4) { const c = col(d[i + 3] / (mx || 1)); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3]; }
    o.putImageData(img, 0, 0); x.drawImage(off, 0, 0);
  }
  x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3;
  const rect = (a, b, c, dd) => { const [p1, q1] = P(a, b), [p2, q2] = P(c, dd); x.strokeRect(p1, q1, p2 - p1, q2 - q1); };
  rect(0, 0, 68, 52.5); rect(13.84, 0, 54.16, 16.5); rect(24.84, 0, 43.16, 5.5);
  x.beginPath(); x.arc(...P(34, 11), 9.15 * sx, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke();
  x.beginPath(); x.arc(...P(34, 52.5), 9.15 * sx, Math.PI, 2 * Math.PI); x.stroke();
  pts.forEach(p => { const [px, py] = P(p.mx, p.my); x.beginPath(); x.arc(px, py, p.goal ? 10 : 4 + 14 * (p.xg || .05), 0, 7); x.fillStyle = p.goal ? '#d6142b' : 'rgba(255,255,255,.9)'; x.fill(); x.lineWidth = p.goal ? 3 : 2; x.strokeStyle = p.goal ? '#fff' : 'rgba(20,22,26,.7)'; x.stroke(); });
}

/* ---------- exports ---------- */
function downloadCSV(name, rows) {
  const csv = rows.map(r => r.map(v => { v = v == null ? '' : String(v); return /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(';')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv' })); a.download = name; a.click();
}

/* shareable image card (canvas → PNG). The club photo is not drawn into the canvas (cross-origin), we draw the shirt number instead. */
function shareCard(p, lines, title) {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 1080, 1350); g.addColorStop(0, '#d6142b'); g.addColorStop(.6, '#a50e20'); g.addColorStop(1, '#6e0814');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
  x.fillStyle = 'rgba(255,255,255,.07)'; x.save(); x.translate(700, 0); x.transform(1, 0, -0.22, 1, 0, 0); x.fillRect(0, 0, 260, 1350); x.restore();
  x.fillStyle = 'rgba(255,255,255,.14)'; x.font = '900 420px Inter,Arial'; x.fillText(p.number ?? '', 60, 420);
  x.fillStyle = '#fff'; x.font = '700 34px Inter,Arial'; x.fillText((title || 'MONACO STATS').toUpperCase(), 70, 520);
  x.font = '800 92px Inter,Arial'; x.fillText(p.first || '', 70, 630); x.fillText(p.last || p.name, 70, 730);
  x.font = '500 34px Inter,Arial'; x.globalAlpha = .85; x.fillText(`${posName(p.posCode)} · ${SEASON}`, 70, 790); x.globalAlpha = 1;
  lines.slice(0, 6).forEach(([l, v], i) => {
    const col = i % 3, row = Math.floor(i / 3), X = 70 + col * 320, Y = 900 + row * 190;
    x.fillStyle = 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect(X, Y, 290, 160, 24); x.fill();
    x.fillStyle = '#fff'; x.font = '800 72px Inter,Arial'; x.fillText(v, X + 26, Y + 88); x.font = '500 28px Inter,Arial'; x.globalAlpha = .8; x.fillText(l, X + 26, Y + 132); x.globalAlpha = 1;
  });
  x.font = '600 26px Inter,Arial'; x.globalAlpha = .7; x.fillText('Source : asmonaco.com', 70, 1300); x.globalAlpha = 1;
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${p.id}-${SEASON.replace('/', '-')}.png`; a.click(); });
}

/* ---------- derived stats ---------- */
const playedMatches = () => D.matches.filter(m => m.gf != null);
function matchesOf(p) { return p.matches.map(x => ({ ...x, m: MT[x.match] })).filter(x => x.m).sort((a, b) => a.m.date.localeCompare(b.m.date)); }
/* indice de contribution (pas une note officielle) : volume + efficacité, par 90 min, pondéré par le poste */
function impact(p, season = SEASON, comp = 'all') {
  const s = st(p, season, comp); if (!s.min) return 0;
  const n = v => per90(v || 0, s.min);
  const w = { G: [0, 0, .1, .15, .05, 1], D: [3, 2, .12, .2, .12, .3], M: [3.5, 3, .1, .15, .08, .5], A: [4, 3, .06, .05, .03, .6] }[p.posCode] || [3, 2, .1, .1, .05, .5];
  let v = 5.8 + .55 * w[0] * n(s.goals) + .55 * w[1] * n(s.assists) + .5 * w[2] * n(s.duelsWon) + .5 * w[3] * n(s.recoveries) + .6 * w[4] * n(s.interceptions) + .25 * n(s.keyPasses) * w[5];
  if (p.posCode === 'G' && s.apps) v += 1.2 * (s.cleanSheets || 0) / s.apps - .3 * (s.conceded || 0) / s.apps;
  return Math.min(10, v * Math.min(1, s.min / 450) + 6 * (1 - Math.min(1, s.min / 450)));
}
function compTabs(el, comps, cur, cb) {
  el.innerHTML = comps.map(([c, l]) => `<button data-c="${c}" class="${c === cur ? 'on' : ''}">${l}</button>`).join('');
  $$('button', el).forEach(b => b.onclick = () => { $$('button', el).forEach(x => x.classList.remove('on')); b.classList.add('on'); cb(b.dataset.c); });
}
const COMPS = [['all', 'Toutes compét.'], ['L1', 'Ligue 1'], ['UECL', 'Conference League'], ['UCL', 'Ligue des champions'], ['CDF', 'Coupe de France']];
const ABBR = { 'paris saint-germain': 'PSG', 'paris fc': 'PFC', 'o. lyonnais': 'OL', 'olympique lyonnais': 'OL', 'o. marseille': 'OM', 'olympique marseille': 'OM', 'ogc nice': 'NIC', 'stade rennais fc': 'REN', 'stade brestois 29': 'BRE', 'heart of midlothian fc': 'HEA', 'brighton & hove albion fc': 'BHA' };
function abbr(team) { const k = (team || '').toLowerCase(); if (ABBR[k]) return ABBR[k]; const w = team.split(/\s+/).filter(x => !/^(AS|FC|RC|OGC|AJ|SC|AC|SCO|PFK|O\.|Stade|Olympique|de|du|la|le|des|29|CF|OSC)$/i.test(x)); return (w[0] || team).slice(0, 3).toUpperCase(); }
function crest(team, sm) { const mon = /monaco/i.test(team); const ab = abbr(team); return `<div class="crest ${mon ? 'm' : 'o'}${sm ? ' sm' : ''}">${mon ? '' : esc(ab)}</div>`; }
function pcard(p, a, b) {
  return `<a class="pcard" href="${playerLink(p)}"><div class="ph"><b>${p.number ?? ''}</b>${p.homegrown ? '<span class="hg">La Diagonale</span>' : ''}${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</div>
   <div class="in"><div class="p">${posName(p.posCode)}</div><h3>${esc(p.name)}</h3><div class="s"><span>${a[0]} <b>${a[1]}</b></span><span>${b[0]} <b>${b[1]}</b></span></div></div></a>`;
}

/* ---------- notes de match (saisies) & widgets Sofascore ---------- */
const WG = D.widgets || { team: [], players: {}, matches: {} };
function widgetFrame(w) { return w ? `<iframe src="${esc(w.src)}" loading="lazy" style="width:100%;height:${+w.h || 400}px;border:0;border-radius:10px;background:#fff" referrerpolicy="no-referrer-when-downgrade" title="Widget Sofascore"></iframe><p class="small" style="margin-top:6px">Widget officiel Sofascore.</p>` : ''; }
function avgRating(p, comp = 'all') { const r = matchesOf(p).filter(x => x.rating != null && (comp === 'all' || x.m.comp === comp)); return r.length ? { v: r.reduce((a, x) => a + x.rating, 0) / r.length, n: r.length } : null; }
/* Widget joueur officiel Sofascore, construit à partir de l'identifiant Sofascore du joueur */
function sofaPlayerWidget(p) {
  if (!p.sofa) return '';
  const th = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return widgetFrame({ src: `https://widgets.sofascore.com/fr/embed/player/${p.sofa}?widgetTheme=${th}`, h: 570 });
}
function sofaButtons(p) {
  if (!p.sofa) return '';
  const u = `https://www.sofascore.com/fr/football/player/${slugify(p.name)}/${p.sofa}`;
  return `<div class="links" style="margin-top:8px"><a href="${u}" target="_blank" rel="noopener">Notes et vraie carte de chaleur sur Sofascore ↗</a><a href="https://www.fotmob.com/fr/search?q=${encodeURIComponent(p.name)}" target="_blank" rel="noopener">Carte de chaleur FotMob ↗</a><a href="https://fr.whoscored.com/search/?t=${encodeURIComponent(p.name)}" target="_blank" rel="noopener">Notes WhoScored ↗</a><a href="https://www.transfermarkt.fr/schnellsuche/ergebnis/schnellsuche?query=${encodeURIComponent(p.name)}" target="_blank" rel="noopener">Valeur Transfermarkt ↗</a></div>`;
}
function matchButtons(m) {
  const q = encodeURIComponent(`${m.home} ${m.away}`);
  return `<div class="links" style="margin-top:8px"><a href="https://www.sofascore.com/fr/search?q=${q}" target="_blank" rel="noopener">Notes, compos et cartes de chaleur sur Sofascore ↗</a><a href="https://www.fotmob.com/fr/teams/9829/fixtures/monaco" target="_blank" rel="noopener">Match sur FotMob ↗</a><a href="https://fr.whoscored.com/teams/248/fixtures/france-monaco" target="_blank" rel="noopener">WhoScored ↗</a></div>`;
}
const HOWTO_WIDGET = `<div class="empty"><b>Ajouter le widget Sofascore</b>Sur sofascore.com, ouvre la page (joueur, match ou équipe), clique sur « Intégrer » (&lt;/&gt;), copie le code, puis colle-le dans <code>data/widgets.txt</code> et relance <code>build_data.py</code>.</div>`;

/* ---------- carte de chaleur ESTIMÉE (pas de suivi des ballons touchés) ----------
   Monaco attaque vers la droite. Terrain 105 x 68 m.
   1) Zone de base : poste et place dans la ligne (moyenne sur les compos publiées par le club).
   2) Zones pondérées par ses stats officielles par 90 min : actions défensives -> son tiers,
      passes / touches -> milieu, tirs + xG -> surface adverse, centres -> couloir, duels aériens -> surface. */
/* Placement d'un poste dans le système du match (Monaco attaque vers la droite ; haut = côté gauche). */
function slotXY(line, i, n, form) {
  const sp = (k, N, lo, hi) => N === 1 ? 34 : lo + (hi - lo) * k / (N - 1), out = i === 0 || i === n - 1;
  if (line === 'G') return { x: 5, y: 34, sx: 4, sy: 7, role: 'Gardien' };
  if (line === 'D') {
    if (n >= 5) return out ? { x: 42, y: i ? 61 : 7, sx: 20, sy: 6, role: 'Piston' } : { x: 20, y: sp(i - 1, n - 2, 20, 48), sx: 9, sy: 8, role: 'Défenseur central' };
    if (n === 4) return out ? { x: 33, y: i ? 60 : 8, sx: 18, sy: 7, role: 'Latéral' } : { x: 19, y: i === 1 ? 26 : 42, sx: 8, sy: 8, role: 'Défenseur central' };
    return { x: 20, y: sp(i, n, 16, 52), sx: 9, sy: 9, role: 'Défenseur central' };
  }
  if (line === 'M') {
    if (n === 4 && form[0] === 3) return out ? { x: 50, y: i ? 61 : 7, sx: 20, sy: 6, role: 'Piston' } : { x: 46, y: i === 1 ? 27 : 41, sx: 13, sy: 10, role: 'Milieu central' };
    if (n === 4) return out ? { x: 57, y: i ? 59 : 9, sx: 16, sy: 7, role: 'Milieu excentré' } : { x: 46, y: i === 1 ? 27 : 41, sx: 13, sy: 10, role: 'Milieu central' };
    if (n === 5) return out ? { x: 58, y: i ? 59 : 9, sx: 16, sy: 7, role: form[0] === 3 ? 'Piston' : 'Milieu excentré' } : { x: i === 2 ? 43 : 52, y: sp(i - 1, 3, 23, 45), sx: 12, sy: 10, role: 'Milieu central' };
    if (n === 3) return { x: i === 1 ? 43 : 53, y: sp(i, 3, 18, 50), sx: 13, sy: 10, role: i === 1 ? 'Milieu axial' : 'Milieu relayeur' };
    return { x: 46, y: sp(i, n, 22, 46), sx: 13, sy: 11, role: 'Milieu central' };
  }
  if (n >= 3) return out ? { x: 76, y: i ? 57 : 11, sx: 13, sy: 8, role: 'Ailier' } : { x: 86, y: 34, sx: 9, sy: 9, role: 'Avant-centre' };
  return { x: n === 1 ? 86 : 83, y: sp(i, n, 27, 41), sx: 10, sy: 9, role: 'Attaquant' };
}
/* Un placement par match joué : poste dans la compo, ou poste du joueur remplacé pour un entrant. */
function matchSlots(p, comp = 'all') {
  const res = [];
  D.matches.forEach(m => {
    if (!m.lineup?.length || m.comp === 'AM' || (comp !== 'all' && m.comp !== comp)) return;
    const pa = m.participation || {}, me = pa[p.id]; if (!me) return;
    const L = {}; m.lineup.forEach(x => (L[x.posCode] = L[x.posCode] || []).push(x));
    const form = ['D', 'M', 'A'].map(k => (L[k] || []).length);
    // l'ordre du club au milieu n'est pas fiable : à 4 ou 5 milieux, les 2 plus gros centreurs de la saison prennent les couloirs
    if (L.M && L.M.length >= 4) {
      const cr = x => { const q = D.players.find(z => z.id === x.id), t = q && st(q, SEASON, 'all'); return t?.min ? per90(t.crosses || 0, t.min) : 0; };
      const wide = L.M.slice().sort((a, b) => cr(b) - cr(a)).slice(0, 2).sort((a, b) => L.M.indexOf(a) - L.M.indexOf(b));
      L.M = [wide[0], ...L.M.filter(x => !wide.includes(x)), wide[1]];
    }
    const slotOf = id => { const x = m.lineup.find(z => z.id === id); if (!x) return null; const g = L[x.posCode]; return slotXY(x.posCode, g.indexOf(x), g.length, form); };
    let sl = slotOf(p.id), via = null;
    if (!sl && me.in) {   // entrant : on prend le poste du titulaire sorti à la même minute (ou la plus proche)
      const outs = m.lineup.filter(z => z.id && pa[z.id] && pa[z.id].out < 90 && z.posCode !== 'G' && z.id !== p.id).sort((a, b) => Math.abs(pa[a.id].out - me.in) - Math.abs(pa[b.id].out - me.in));
      const same = outs.filter(z => z.posCode === p.posCode && Math.abs(pa[z.id].out - me.in) <= 1);
      const r = same[0] || outs[0]; if (r) { sl = slotOf(r.id); via = r.name; }
    }
    if (!sl) return;
    const mins = Math.max(1, (me.out ?? 90) - (me.in || 0)), poss = m.teamStats?.Possession?.[m.monacoHome ? 0 : 1];
    const dx = sl.role === 'Gardien' ? 0 : poss ? (poss - 50) * .22 : 0;   // bloc plus haut quand Monaco a le ballon
    res.push({ m, ...sl, x: Math.min(97, Math.max(4, sl.x + dx)), mins, via, goals: me.goals || 0, form: form.join('-'), poss });
  });
  return res;
}
function roleOf(p, comp = 'all') {
  const S = matchSlots(p, comp), w = S.reduce((a, b) => a + b.mins, 0) || 1, roles = {};
  S.forEach(z => roles[z.role] = (roles[z.role] || 0) + z.mins);
  return { n: S.length, mins: S.reduce((a, b) => a + b.mins, 0), x: S.reduce((a, b) => a + b.x * b.mins, 0) / w, y: S.reduce((a, b) => a + b.y * b.mins, 0) / w,
    role: Object.entries(roles).sort((a, b) => b[1] - a[1])[0]?.[0] || '', subs: S.filter(z => z.via).length, slots: S };
}
/* Blobs : 1) poste de chaque match (poids = minutes) ; 2) zones d'actions issues des stats officielles par 90 ; 3) buts. */
function estimatedBlobs(p, season = SEASON, comp = 'all', matchId = null) {
  const s = st(p, season, comp), r = roleOf(p, comp), B = [];
  const slots = matchId ? r.slots.filter(z => z.m.id === matchId) : r.slots;
  const add = (x, y, sx, sy, w) => { if (w > 0) B.push({ x: Math.min(101, Math.max(4, x)), y: Math.max(3, Math.min(65, y)), sx, sy, w }); };
  const tot = slots.reduce((a, b) => a + b.mins, 0) || 1;
  slots.forEach(z => add(z.x, z.y, z.sx, z.sy, 3 * z.mins / tot));
  if (!slots.length) add(p.posCode === 'G' ? 5 : { D: 22, M: 48, A: 82 }[p.posCode] || 50, 34, 12, 12, 3);
  const X = slots.reduce((a, z) => a + z.x * z.mins, 0) / tot || 50, Y = slots.reduce((a, z) => a + z.y * z.mins, 0) / tot || 34;
  if (p.posCode === 'G' || slots[0]?.role === 'Gardien') { add(9, 34, 7, 12, (s.saves ? per90(s.saves, s.min) : 2) / 4); add(18, 34, 10, 18, per90(s.passes || 0, s.min || 1) / 40); return { blobs: B, role: r, slots }; }
  const n = k => per90(s[k] || 0, s.min || 1), wide = Math.abs(Y - 34) > 18, flank = Y < 34 ? 7 : 61;
  const def = n('tackles') + n('interceptions') + n('blocks') + .5 * n('recoveries');
  add(Math.max(12, X - 13), Y, 11, 9, def / 3.5);                                               // tacles, interceptions, récupérations : en retrait de son poste
  add(Math.max(8, Math.min(X - 16, 20)), 34 + (Y - 34) * .45, 7, 8, (n('clearances') + .5 * n('aerialsWon')) / 4);   // dégagements dans sa surface
  add(Math.min(72, X + 5), 34 + (Y - 34) * .75, 15, 11, (n('passes') + n('touches') / 2) / 45);  // circulation du ballon
  add(Math.min(86, X + 18), wide ? Y : 34 + (Y - 34) * .6, 10, 9, (1.6 * n('keyPasses') + .3 * n('duelsWon')) / 2.2);   // création, duels gagnés haut
  if (n('crosses') > .3) add(89, wide ? flank : (Y < 34 ? 12 : 56), 7, 7, n('crosses') / 1.6);   // centres depuis son couloir
  const xg90 = p.xg?.minutes ? per90(p.xg.xG, p.xg.minutes) : 0;
  add(93, 34 + (Y - 34) * .3, 6, 8, n('shots') / 1.5 + xg90 * 3);                               // tirs et xG : dans la surface
  if (X > 70) add(97, 34, 4, 6, n('aerialsWon') / 3);
  const g = slots.reduce((a, z) => a + z.goals, 0); if (g) add(96, 34 + (Y - 34) * .2, 4, 5, Math.min(2, g * (matchId ? 1 : 3 / Math.max(1, slots.length))));
  if (matchId) B.forEach((b, k) => { if (k >= slots.length) b.w *= .6; });   // sur un seul match, le poste compte davantage
  return { blobs: B, role: r, slots };
}
function drawEstimatedHeat(canvas, blobs) {
  const x = canvas.getContext('2d'), W = canvas.width, H = canvas.height, pad = 24;
  const sx = (W - 2 * pad) / 105, sy = (H - 2 * pad) / 68;
  const off = document.createElement('canvas'); off.width = W; off.height = H; const o = off.getContext('2d');
  const tot = blobs.reduce((a, b) => a + b.w, 0) || 1;
  blobs.forEach(b => { const cx = pad + b.x * sx, cy = pad + b.y * sy, rx = b.sx * sx * 1.6, ry = b.sy * sy * 1.6;
    o.save(); o.translate(cx, cy); o.scale(1, ry / rx); const g = o.createRadialGradient(0, 0, 0, 0, 0, rx); const a = Math.min(.95, .9 * b.w / tot * 3);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(-rx, -rx, 2 * rx, 2 * rx); o.restore(); });
  drawPitch(x, W, H, pad);
  const img = o.getImageData(0, 0, W, H), d = img.data; let mx = 0; for (let i = 3; i < d.length; i += 4) mx = Math.max(mx, d[i]);
  const stops = [[0, [255, 220, 120, 0]], [.15, [255, 210, 90, 90]], [.4, [255, 160, 32, 170]], [.7, [232, 67, 28, 210]], [1, [165, 14, 32, 235]]];
  const col = t => { for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]) { const [a, ca] = stops[k - 1], [b, cb] = stops[k]; const f = (t - a) / (b - a); return ca.map((v, j) => v + (cb[j] - v) * f); } return stops.at(-1)[1]; };
  for (let i = 0; i < d.length; i += 4) { const c = col(d[i + 3] / (mx || 1)); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = c[3]; }
  o.putImageData(img, 0, 0); x.drawImage(off, 0, 0);
  // redraw lines on top
  x.strokeStyle = 'rgba(255,255,255,.8)'; x.lineWidth = 2.5;
  const P = (a, b) => [pad + a * sx, pad + b * sy], rect = (a, b, c, e) => { const [p1, q1] = P(a, b), [p2, q2] = P(c, e); x.strokeRect(p1, q1, p2 - p1, q2 - q1); };
  rect(0, 0, 105, 68); rect(0, 13.84, 16.5, 54.16); rect(88.5, 13.84, 105, 54.16); rect(0, 24.84, 5.5, 43.16); rect(99.5, 24.84, 105, 43.16);
  x.beginPath(); x.moveTo(...P(52.5, 0)); x.lineTo(...P(52.5, 68)); x.stroke(); x.beginPath(); x.arc(...P(52.5, 34), 9.15 * sx, 0, 7); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '600 18px Inter,Arial'; x.textAlign = 'right'; x.fillText('Sens du jeu →', W - pad - 8, H - pad - 8);
}

header('matchs.html');
let comp = 'all';
const ALLC = [['all', 'Toutes'], ['L1', 'Ligue 1'], ['UECL', 'Conference League'], ['CDF', 'Coupe de France'], ['AM', 'Amicaux']].filter(([c]) => c === 'all' || D.matches.some(m => m.comp === c));
function renderRes() {
  const ms = playedMatches().filter(m => comp === 'all' ? m.comp !== 'AM' : m.comp === comp).reverse();
  $('#res').innerHTML = `<tr><th></th><th>Date</th><th>Match</th><th>Score</th><th>Compétition</th><th class="r">Poss.</th><th class="r">Tirs</th></tr>` + ms.map(m => `<tr style="cursor:pointer" onclick="location.href='${matchLink(m)}'">
   <td><span class="res ${resClass(m.result)}">${resLabel(m.result)}</span></td><td class="small" style="white-space:nowrap">${fdate(m.date)}</td>
   <td><a class="lnk" href="${matchLink(m)}">${esc(m.home)} – ${esc(m.away)}</a></td><td><b>${m.homeGoals}–${m.awayGoals}</b></td><td class="small">${esc(m.compName)} ${esc(m.round || '')}</td>
   <td class="r">${m.teamStats.Possession ? nf(m.teamStats.Possession[0], 0) + ' %' : '–'}</td><td class="r">${m.teamStats.Tirs ? m.teamStats.Tirs.join('–') : '–'}</td></tr>`).join('');
}
compTabs($('#ctabs'), ALLC, 'all', c => { comp = c; renderRes(); });
renderRes();
/* standings */
const H = D.standings[0]?.heads || [], rows = D.standings.slice(1).filter(r => r.vals.length === H.length);
$('#stand').innerHTML = `<tr><th>#</th><th>Club</th>${H.map(h => `<th class="r">${h}</th>`).join('')}</tr>` + rows.map(r => `<tr style="${r.monaco ? 'background:rgba(214,20,43,.08);font-weight:700' : ''}"><td>${r.rank}</td><td>${esc(r.team)}</td>${r.vals.map((v, i) => `<td class="r">${H[i].startsWith('Diff') && v > 0 ? '+' + v : v}</td>`).join('')}</tr>`).join('');
/* Monaco vs L1 */
const iv = h => H.indexOf(h), mon = rows.find(r => r.monaco), oth = rows.filter(r => !r.monaco);
if (mon) {
  const avg = f => oth.reduce((a, r) => a + f(r), 0) / oth.length;
  const M = [['Points / match', r => r.vals[iv('Pts')] / r.vals[iv('Matchs')]], ['Buts marqués / match', r => r.vals[iv('BP')] / r.vals[iv('Matchs')]], ['Buts encaissés / match', r => r.vals[iv('BC')] / r.vals[iv('Matchs')]], ['% de victoires', r => 100 * r.vals[iv('V')] / r.vals[iv('Matchs')]]];
  $('#vsl1').innerHTML = `<div class="row between small" style="font-weight:700"><span>Monaco</span><span>Moyenne L1</span></div>` + M.map(([l, f]) => { const a = f(mon), b = avg(f), tot = a + b || 1; const rk = 1 + oth.filter(r => (l.includes('encaissés') ? f(r) < a : f(r) > a)).length;
    return `<div class="b"><div class="lab">${l} · ${rk}e de L1</div><div class="l">${nf(a, l.startsWith('%') ? 0 : 2)}</div><div class="t"><i style="width:${100 * a / tot}%;background:#d6142b"></i><i style="width:${100 * b / tot}%;background:#9aa0a8"></i></div><div class="r">${nf(b, l.startsWith('%') ? 0 : 2)}</div></div>`; }).join('');
}
/* goals by period */
(function () {
  const off = playedMatches().filter(m => m.comp !== 'AM'), F = Array(6).fill(0), A = Array(6).fill(0);
  off.forEach(m => m.events.filter(e => e.type === 'goal').forEach(e => { const k = Math.min(5, Math.floor((parseInt(e.min) - 1) / 15)); (e.opponent ? A : F)[k]++; }));
  const S = $('#periods'); S.setAttribute('viewBox', '0 0 560 220'); const mx = Math.max(...F, ...A, 1);
  ['0-15', '16-30', '31-45', '46-60', '61-75', '76-90+'].forEach((l, i) => { const x0 = 30 + i * 88, h1 = 150 * F[i] / mx, h2 = 150 * A[i] / mx;
    svgEl(S, 'rect', { x: x0, y: 180 - h1, width: 34, height: h1, rx: 4, fill: '#d6142b' }); svgEl(S, 'rect', { x: x0 + 38, y: 180 - h2, width: 34, height: h2, rx: 4, fill: '#9aa0a8' });
    svgEl(S, 'text', { x: x0 + 17, y: 174 - h1, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: cssVar('--ink') }, F[i]); svgEl(S, 'text', { x: x0 + 55, y: 174 - h2, 'text-anchor': 'middle', 'font-size': 12, fill: cssVar('--muted') }, A[i]);
    svgEl(S, 'text', { x: x0 + 36, y: 200, 'text-anchor': 'middle', 'font-size': 11, fill: cssVar('--muted') }, l + "'"); });
  svgEl(S, 'text', { x: 30, y: 216, 'font-size': 10, fill: cssVar('--muted') }, 'D\'après les directs publiés par le club (matchs sans direct non comptés).');
})();
/* home / away */
(function () {
  const off = playedMatches().filter(m => m.comp !== 'AM');
  const agg = ms => ({ n: ms.length, v: ms.filter(m => m.result === 'V').length, nn: ms.filter(m => m.result === 'N').length, d: ms.filter(m => m.result === 'D').length, gf: ms.reduce((a, m) => a + m.gf, 0), ga: ms.reduce((a, m) => a + m.ga, 0) });
  const h = agg(off.filter(m => m.monacoHome)), a = agg(off.filter(m => !m.monacoHome));
  $('#ha').innerHTML = `<table><tr><th></th><th class="r">M</th><th class="r">V</th><th class="r">N</th><th class="r">D</th><th class="r">BP</th><th class="r">BC</th><th class="r">Pts/m</th></tr>${[['Domicile', h], ['Extérieur', a]].map(([l, x]) => `<tr><td><b>${l}</b></td><td class="r">${x.n}</td><td class="r">${x.v}</td><td class="r">${x.nn}</td><td class="r">${x.d}</td><td class="r">${x.gf}</td><td class="r">${x.ga}</td><td class="r"><b>${nf((3 * x.v + x.nn) / (x.n || 1), 2)}</b></td></tr>`).join('')}</table>`;
})();
/* fixtures */
$('#fix').innerHTML = `<tr><th>Date</th><th>Heure</th><th>Match</th><th>Compétition</th><th>Stade</th></tr>` + D.fixtures.map(f => `<tr><td style="white-space:nowrap">${fdate(f.date, true)}</td><td>${f.time || '–'}</td><td><b>${esc(f.home)} – ${esc(f.away)}</b></td><td class="small">${esc(f.compName)} ${esc(f.round || '')}</td><td class="small">${esc(f.venue || '')}</td></tr>`).join('');
$('#ics').onclick = () => {
  const pad = n => String(n).padStart(2, '0');
  const ev = D.fixtures.filter(f => f.date).map((f, i) => { const [hh, mm] = (f.time || '20:00').split(':'); const d = f.date.replace(/-/g, ''); const end = pad((+hh + 2) % 24);
    return `BEGIN:VEVENT\r\nUID:ms-${d}-${i}@monaco-stats\r\nDTSTAMP:${d}T000000Z\r\nDTSTART;TZID=Europe/Paris:${d}T${pad(hh)}${mm}00\r\nDTEND;TZID=Europe/Paris:${d}T${end}${mm}00\r\nSUMMARY:${f.home} - ${f.away} (${f.compName})\r\nLOCATION:${f.venue || ''}\r\nEND:VEVENT`; }).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Monaco Stats//FR\r\n${ev}\r\nEND:VCALENDAR`], { type: 'text/calendar' })); a.download = 'as-monaco-calendrier.ics'; a.click();
};
applyI18n();

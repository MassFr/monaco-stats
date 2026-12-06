"""Fiches de match tirées des comptes rendus officiels d'asmonaco.com (rubrique news, en anglais).
Sert quand le club ne publie pas de page de match (ou renvoie vers celle de la saison passée).
On y lit : date, score, buteurs, cartons, onze de départ par ligne (gardien – défense – milieu – attaque) et remplacements.
Écrit data/reports.json, indexé par date."""
import html, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from fetch_asmonaco import get

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "reports.json")
MONTHS = {m: i + 1 for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"])}
DATE = re.compile(r"^(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) (\d{1,2}) (\w+) (\d{4})")
MIN = r"(\d+(?:\+\d+)?)\s*[’']"


def lines(page):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", page, flags=re.S)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", t))
    return [l.strip() for l in t.split("\n") if l.strip()]


def split_top(s, sep=","):
    out, depth, cur = [], 0, ""
    for ch in s:
        depth += ch == "("; depth -= ch == ")"
        if ch == sep and depth == 0: out.append(cur); cur = ""
        else: cur += ch
    return [x.strip() for x in out + [cur] if x.strip()]


def clean(n):
    return re.sub(r"\s*(\(c\)|©️|©)\s*", " ", n).strip()


def lineup(v):
    groups = [split_top(g) for g in re.split(r"\s+[–-]\s+", v)]
    codes = ["G", "D"] + ["M"] * max(0, len(groups) - 3) + ["A"]
    if len(groups) == 5: codes = ["G", "D", "M", "A", "A"]
    pos = {"G": "Gardien", "D": "Défenseur", "M": "Milieu", "A": "Attaquant"}
    players, subs = [], []
    for g, code in zip(groups, codes[:len(groups)]):
        for x in reversed(g):  # les comptes rendus listent chaque ligne de droite à gauche ; le site travaille de gauche à droite
            m = re.match(r"(.+?)\s*\(([^()]+?),\s*" + MIN + r"\)\s*$", clean(x))
            name = clean(m.group(1) if m else x)
            players.append({"n": None, "full": name, "name": name, "pos": pos[code], "posCode": code})
            if m: subs.append((m.group(3), name, clean(m.group(2))))
    return players, subs


def people(v, kind):
    """« Abline (23’), Vanderson (71’) and Balogun (100’) for AS Monaco; Nakamura (15’) for Lyon » -> [(nom, min, monaco?)]"""
    out = []
    for part in v.split(";"):
        mm = re.search(r"\bfor (.+)$", part.strip())
        ours = bool(mm and "monaco" in mm.group(1).lower())
        body = part[:mm.start()] if mm else part
        for name, mins in re.findall(r"([^,();]+?)\s*\(([^)]*)\)", body.replace(" and ", ", ")):
            for mn in re.findall(MIN, mins):
                out.append({"name": clean(name.strip(" ,")), "min": mn, "ours": ours, "pen": "pen" in mins.lower(), "og": "o.g" in mins.lower() or "own" in mins.lower()})
    return out


def parse(url):
    L = lines(get(url))
    i = next((k for k, l in enumerate(L) if DATE.match(l) and k + 1 < len(L) and ("Matchday" in L[k + 1] or "–" in L[k + 1])), None)
    if i is None: return None
    d = DATE.match(L[i]); date = f"{d.group(3)}-{MONTHS.get(d.group(2), 0):02d}-{int(d.group(1)):02d}"
    title = L[i + 1]
    sc = re.search(r":\s*(.+?)\s+(\d+)-(\d+)\s+(.+)$", title)
    if not sc: return None
    home, hg, ag, away = sc.group(1), int(sc.group(2)), int(sc.group(3)), sc.group(4)
    kv, key = {}, None
    for l in L[i + 2:]:
        if l in ("See also", "Read also"): break
        if l.endswith(":") and len(l) < 40:
            key = l[:-1].strip()
            if key in kv: key = key + "#2"
            kv[key] = ""
        elif key: kv[key] = (kv[key] + " " + l).strip()
    mon_key = next((k for k in kv if k.lower().startswith("as monaco")), None)
    opp_key = next((k for k in kv if k not in (mon_key,) and not re.match(r"(Half-time|Goals|Yellow|Red|Substitutes|Head coach|Coach|Referee|Attendance)", k)), None)
    if not mon_key: return None
    mh = "monaco" in home.lower()
    ours, subs = lineup(kv[mon_key])
    theirs, osubs = lineup(kv[opp_key]) if opp_key else ([], [])
    goals = people(kv.get("Goals", ""), "goal")
    cards = [("yellow", x) for x in people(kv.get("Yellow cards", ""), "y")] + [("red", x) for x in people(kv.get("Red cards", "") + " " + kv.get("Red card", ""), "r")]
    ev = []
    for g in goals: ev.append({"min": g["min"], "type": "goal", "text": f"But de {g['name']}", "opponent": not g["ours"]})
    for t, c in cards: ev.append({"min": c["min"], "type": t, "text": f"Carton {'jaune' if t == 'yellow' else 'rouge'} pour {c['name']}", "opponent": not c["ours"]})
    for mn, out_, in_ in subs: ev.append({"min": mn, "type": "sub", "text": f"Remplacement de {out_} par {in_}", "opponent": False})
    for mn, out_, in_ in osubs: ev.append({"min": mn, "type": "sub", "text": f"Remplacement de {out_} par {in_}", "opponent": True})
    ev.sort(key=lambda e: int(e["min"].split("+")[0]) + (int(e["min"].split("+")[1]) / 100 if "+" in e["min"] else 0))
    sc_m = [{"min": g["min"], "name": g["name"] + (" (pen.)" if g["pen"] else "")} for g in goals if g["ours"]]
    sc_o = [{"min": g["min"], "name": g["name"]} for g in goals if not g["ours"]]
    return {"date": date, "url": url, "source": "report", "home": home, "away": away, "homeGoals": hg, "awayGoals": ag,
            "homeScorers": sc_m if mh else sc_o, "awayScorers": sc_o if mh else sc_m, "teamStats": {}, "events": ev,
            "lineups": [{"opponent": False, "players": ours}, {"opponent": True, "players": theirs}], "halfTime": kv.get("Half-time")}


def main():
    urls = []
    f = os.path.join(ROOT, "data", "rapports.txt")
    if os.path.exists(f):
        urls += [l.strip() for l in open(f, encoding="utf-8") if l.strip().startswith("http")]
    listing = get("/en/news")
    for h in re.findall(r'href="((?:https://www\.asmonaco\.com)?/en/news/[^"#?]+)"', listing):
        u = h if h.startswith("http") else "https://www.asmonaco.com" + h
        if u not in urls and re.search(r"(beat|draw|held|defeat|win|victory|fall|lose|loss|edge|stun|share|point|comeback|come-from-behind|sink|down)", u): urls.append(u)
    old = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    for u in urls:
        if any(r.get("url") == u for r in old.values()): continue
        r = parse(u)
        if r:
            old[r["date"]] = r
            print("fiche", r["date"], r["home"], r["homeGoals"], "-", r["awayGoals"], r["away"], "·", len(r["lineups"][0]["players"]), "titulaires")
    json.dump(old, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()

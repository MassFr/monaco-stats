#!/usr/bin/env python3
"""Récupère les données publiques d'asmonaco.com (effectifs, stats joueurs, matchs, classement).

Usage : python3 scripts/fetch_asmonaco.py [--cache]
Écrit data/asmonaco.json. Rythme volontairement lent (1 requête / seconde).
--cache : réutilise les pages déjà téléchargées dans raw/ (pas de réseau).
"""
import html, json, os, re, sys, time, unicodedata, urllib.parse, urllib.request, hashlib

BASE = "https://www.asmonaco.com"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "raw")
OUT = os.path.join(ROOT, "data", "asmonaco.json")
USE_CACHE = "--cache" in sys.argv
UA = "MonacoStats/1.0 (site perso de statistiques, contact via GitHub)"
SEASONS = {"10": "2026/27", "9": "2025/26"}
COMPS = {"": "all", "15": "L1", "9": "UCL", "29": "UECL", "14": "CDF"}
os.makedirs(RAW, exist_ok=True)


def get(path, data=None):
    key = hashlib.md5((path + json.dumps(data or {}, sort_keys=True)).encode()).hexdigest()[:16]
    f = os.path.join(RAW, key + ".html")
    if os.path.exists(f) and (USE_CACHE or time.time() - os.path.getmtime(f) < 6 * 3600):
        return open(f, encoding="utf-8").read()
    if USE_CACHE:
        return ""
    url = path if path.startswith("http") else BASE + path
    body = urllib.parse.urlencode(data).encode() if data else None
    req = urllib.request.Request(url, data=body, headers={"User-Agent": UA})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                txt = r.read().decode("utf-8", "replace")
            break
        except Exception as e:  # noqa
            print("  retry", url, e, file=sys.stderr)
            time.sleep(3)
    else:
        return ""
    open(f, "w", encoding="utf-8").write(txt)
    time.sleep(1)
    return txt


def text_tokens(s):
    s = re.sub(r"<script.*?</script>|<style.*?</style>", "", s, flags=re.S)
    s = re.sub(r"<[^>]+>", "\n", s)
    s = html.unescape(s)
    return [l.strip() for l in s.split("\n") if l.strip()]


def num(v):
    v = v.replace(" ", "").replace(" ", "").replace(",", ".").rstrip("%")
    try:
        return float(v) if "." in v else int(v)
    except ValueError:
        return None


POS_MAP = {"gardien": "G", "défenseur": "D", "defenseur": "D", "milieu": "M", "attaquant": "A",
           "goalkeeper": "G", "defender": "D", "midfielder": "M", "striker": "A", "forward": "A"}


def pos_code(p):
    p = (p or "").lower()
    for k, v in POS_MAP.items():
        if k in p:
            return v
    return "?"


# ---------------------------------------------------------------- squads
def parse_squad(page, group):
    players = []
    for m in re.finditer(r'<a href="(/fr/[a-z0-9/-]*joueurs/[^"]+)"[^>]*class="playerCard".*?</a>', page, flags=re.S):
        b = m.group(0)
        img = re.search(r'<img alt="[^"]*" src="([^"]+)"', b)
        pos = re.search(r'class="playerCardPos">([^<]*)<', b)
        name = re.search(r'class="playerCardName[^"]*">(.*?)</strong>', b, flags=re.S)
        nb = re.search(r'class="playerCardNb">.*?</span>\s*(\d+)', b, flags=re.S)
        flag = re.search(r'alt="([^"]+)"\s+src="/build/asm-club/db/flags/', b)
        age = re.search(r'class="playerCardAge">\s*(\d+)', b)
        first, last = "", ""
        if name:
            n = name.group(1)
            last_m = re.search(r"<span>(.*?)</span>", n, flags=re.S)
            last = html.unescape(last_m.group(1)).strip() if last_m else ""
            first = html.unescape(re.sub(r"<span>.*?</span>", "", n, flags=re.S)).strip()
        slug = m.group(1).rsplit("/", 1)[-1]
        players.append({
            "id": slug, "url": BASE + m.group(1), "group": group,
            "first": first.title(), "last": last.title() if last.isupper() else last,
            "pos": html.unescape(pos.group(1)).strip() if pos else "",
            "posCode": pos_code(pos.group(1) if pos else ""),
            "number": int(nb.group(1)) if nb else None,
            "nationality": html.unescape(flag.group(1)) if flag else "",
            "age": int(age.group(1)) if age else None,
            "photo": (BASE + img.group(1) if not img.group(1).startswith("http") else img.group(1)) if img and "/media/" in img.group(1) else None,
            "homegrown": "made-in-la-diagonale" in b,
        })
    return players


# ---------------------------------------------------------------- player stats
SKIP = {"Général", "Défense", "Milieu", "Attaque", "Saison", "Compétition", "Toutes compétitions"}


def parse_stats(tokens):
    stats, label = {}, None
    for t in tokens:
        if t in SKIP or t.startswith("Saison ") or t in ("UEFA Conference League", "Ligue 1 McDonald's",
                                                          "UEFA Champions League", "Coupe de France"):
            continue
        v = num(t)
        if v is None:
            label = t
            continue
        if label:
            key = label + (" %" if t.endswith("%") else "")
            stats.setdefault(key, v)
    return stats


def stats_block(tokens):
    starts = [tokens.index(k) for k in ("Général", "Titularisations", "Apparitions") if k in tokens]
    if not starts:
        return {}
    i = min(starts)
    end = len(tokens)
    for stop in ("Biographie", "Carrière", "Actualités du joueur"):
        if stop in tokens[i:]:
            end = min(end, tokens.index(stop, i))
    return parse_stats(tokens[i:end])


def parse_player(p):
    page = get(p["url"].replace(BASE, ""))
    toks = text_tokens(page)
    facts = {}
    for lab in ("Date de naissance", "Lieu de naissance", "Nationalité", "Arrivée au club", "Latéralité", "Taille", "Poids"):
        if lab in toks:
            facts[lab] = toks[toks.index(lab) + 1]
    p["facts"] = facts
    # career
    career = []
    if "Carrière" in toks:
        i = toks.index("Carrière") + 5
        while i + 3 < len(toks) and re.match(r"^\d{4}(-\d{4})?$", toks[i]):
            career.append({"season": toks[i], "club": toks[i + 1], "apps": num(toks[i + 2]), "goals": num(toks[i + 3])})
            i += 4
    p["career"] = career
    form = re.search(r'action="(/fr/_components/app-club/sport/player-stats/[^"]+)"', page)
    p["stats"] = {}
    if not form:
        return p
    endpoint = form.group(1)
    comps_avail = re.findall(r'<option value="(\d+)">', page.split('filters_competition', 1)[-1].split('</select>', 1)[0])
    for season in SEASONS:
        for comp in [""] + comps_avail:
            if season == "10" and comp == "":
                content = page
            else:
                raw = get(endpoint, {"filters[season]": season, "filters[competition]": comp})
                try:
                    content = json.loads(raw)["view"]["content"]
                except Exception:
                    content = raw
            st = stats_block(text_tokens(content))
            if st:
                p["stats"].setdefault(SEASONS[season], {})[COMPS.get(comp, comp)] = st
    return p


# ---------------------------------------------------------------- matches
EVENT_RE = re.compile(r"^(But (?:de|contre son camp de) .+|Remplacement de .+ par .+|Carton (?:jaune|rouge) pour .+|Penalty .+|Blessure pour .+)$")


def parse_match(url):
    page = get(url)
    if not page:
        return None
    toks = text_tokens(page)
    m = {"id": url.rstrip("/").rsplit("/", 1)[-1], "url": BASE + url if url.startswith("/") else url}
    head = next((t for t in toks if re.search(r" - \d{2}/\d{2}/\d{4}$", t)), "")
    m["title"] = head
    parts = head.split(" - ")
    if len(parts) >= 2:
        teams = parts[0].split(" / ")
        m["home"], m["away"] = (teams + ["", ""])[:2]
        m["competition"] = parts[1] if len(parts) > 2 else "Amical"
        m["round"] = parts[2] if len(parts) > 3 else ""
        d = parts[-1].split("/")
        m["date"] = f"{d[2]}-{d[1]}-{d[0]}"
    else:
        return None
    # score + scorers: tokens after the date/competition line: venue, home, score, [min, name]*, away, score, [min,name]*, time
    try:
        hi = toks.index(m["home"], toks.index(head) + 1)
        ai = toks.index(m["away"], hi + 1)
        m["homeGoals"] = num(toks[hi + 1])
        m["awayGoals"] = num(toks[ai + 1])
        m["venue"] = toks[hi - 1]

        def scorers(a, b):
            out = []
            k = a
            while k + 1 < b:
                if re.match(r"^\d+'", toks[k]):
                    out.append({"min": toks[k].rstrip("'"), "name": toks[k + 1]})
                    k += 2
                else:
                    k += 1
            return out
        m["homeScorers"] = scorers(hi + 2, ai)
        end = ai + 2
        while end < len(toks) and (re.match(r"^\d+'", toks[end]) or (end > ai + 2 and re.match(r"^\d+'", toks[end - 1]))):
            end += 1
        m["awayScorers"] = scorers(ai + 2, end + 1)
    except (ValueError, IndexError, KeyError):
        pass
    # core stats
    cs = re.search(r'data-component="MatchCoreStats"(.*?)(Le match en images|</section>|data-component="Section")', page, flags=re.S)
    stats = {}
    if cs:
        t = text_tokens(cs.group(1))
        i = 0
        while i + 4 < len(t):
            if num(t[i]) is None and num(t[i + 2]) is not None and num(t[i + 4]) is not None:
                stats[t[i]] = [num(t[i + 2]), num(t[i + 4])]
                i += 5
            else:
                i += 1
    m["teamStats"] = stats
    # lineups
    lineups = []
    for sl in re.finditer(r'data-component="StaffList".*?</ul>', page, flags=re.S):
        block = sl.group(0)
        opp = None
        pre = page[:sl.start()]
        o = pre.rfind("data-opponent=")
        if o >= 0:
            opp = pre[o + 15:o + 19] == "true"
        pl = []
        for pt in re.finditer(r'<b>(\d+)</b>.*?<img alt="([^"]*)".*?<strong><span>(.*?)</span></strong>\s*<span>(.*?)</span>', block, flags=re.S):
            pl.append({"n": int(pt.group(1)), "full": html.unescape(pt.group(2)), "name": html.unescape(pt.group(3)).replace(".. ", ""),
                       "pos": html.unescape(pt.group(4)), "posCode": pos_code(pt.group(4))})
        if pl:
            lineups.append({"opponent": opp, "players": pl})
    m["lineups"] = lineups
    # events (titles of the live feed only)
    events = []
    for it in re.finditer(r'data-component="LiveMatchItem".*?data-opponent="(true|false)"(.*?)(?=data-component="LiveMatchItem"|</ul>)', page, flags=re.S):
        t = text_tokens(it.group(2))
        minute = next((x for x in t if re.match(r"^\d+(\+\d+)?'$", x)), None)
        title = next((x for x in t if EVENT_RE.match(x.rstrip(" !"))), None)
        if title and minute:
            title = title.rstrip(" !")
            typ = "goal" if title.startswith("But") else "sub" if title.startswith("Remplacement") else \
                  "yellow" if "jaune" in title else "red" if "rouge" in title else "injury" if title.startswith("Blessure") else "other"
            events.append({"min": minute.rstrip("'"), "type": typ, "text": title, "opponent": it.group(1) == "true"})
    events.sort(key=lambda e: [int(x) for x in e["min"].split("+")])
    m["events"] = events
    return m


def parse_results(page):
    out = []
    for c in re.finditer(r'data-component="MatchPresentationCard"(.*?)(?=data-component="MatchPresentationCard"|<footer)', page, flags=re.S):
        b = c.group(1)
        href = re.search(r'href="((?:https://www\.asmonaco\.com)?/fr/pros/calendrier/[^"]+)"', b)
        t = text_tokens(b)
        out.append({"href": href.group(1).replace(BASE, "") if href else None, "tokens": t[:40]})
    return out


def main():
    data = {"source": "asmonaco.com", "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "squads": {}, "players": [], "matches": [], "fixtures": []}
    groups = {"pro": "/fr/pros/joueurs", "u19": "/fr/academy/u19/joueurs", "u17": "/fr/academy/u17/joueurs", "elite": "/fr/academy/groupe-elite/joueurs"}
    seen = {}
    for g, path in groups.items():
        sq = parse_squad(get(path), g)
        data["squads"][g] = [p["id"] for p in sq]
        print(g, len(sq), "joueurs")
        for p in sq:
            seen.setdefault(p["id"], p)
    for i, p in enumerate(seen.values()):
        print(f"[{i+1}/{len(seen)}] {p['id']}", flush=True)
        if p["group"] == "u17":
            p.update(facts={}, career=[], stats={})
            data["players"].append(p)
        else:
            data["players"].append(parse_player(p))
    # results + fixtures
    res = parse_results(get("/fr/pros/resultats"))
    for r in res:
        if not r["href"]:
            # le club ne met pas toujours le lien : on tente l'adresse habituelle « domicile-exterieur »
            toks = [x for x in r["tokens"] if "=" not in x and x not in (">", "<div")]
            teams = [x for x in toks[3:] if not re.match(r"^[\d:]+$", x) and x not in ("Après-match",) and "Journée" not in x and "Stade" not in x]
            nums = [i for i, x in enumerate(toks) if re.match(r"^\d+$", x)]
            if len(nums) >= 2:
                h, a = toks[nums[0] - 1], toks[nums[1] - 1]
                slug = lambda x: re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", x.lower()).encode("ascii", "ignore").decode()).strip("-")
                r["href"] = f"/fr/pros/calendrier/{slug(h)}-{slug(a)}"
                if not get(r["href"]):
                    r["href"] = None
        if r["href"]:
            m = parse_match(r["href"])
            if m:
                data["matches"].append(m)
    data["resultsCards"] = res
    data["fixturesCards"] = parse_results(get("/fr/pros/calendrier"))
    data["standingsTokens"] = text_tokens(get("/fr/pros/classement"))
    json.dump(data, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("écrit", OUT)


if __name__ == "__main__":
    main()

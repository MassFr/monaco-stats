#!/usr/bin/env python3
"""Transforme les données brutes (data/asmonaco.json, + data/understat.json si présent)
en un modèle unique data/data.js utilisé par le site (window.MS_DATA).
Ajouter une source = écrire un fetch_*.py qui produit un JSON, puis le fusionner ici."""
import json, os, re, unicodedata, time
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SEASON, PREV = "2026/27", "2025/26"

KEYS = {"Apparitions": "apps", "Titularisations": "starts", "Titularisations %": "startsPct", "Minutes jouées": "min",
        "Buts": "goals", "Passes décisives": "assists", "Duels gagnés": "duelsWon", "Duels gagnés %": "duelsPct",
        "Duels totaux": "duels", "Tacles": "tackles", "Interceptions": "interceptions", "Dégagements": "clearances",
        "Tirs bloqués": "blocks", "Ballons récupérés": "recoveries", "Duels aériens gagnés": "aerialsWon",
        "Passes réussies": "passesOk", "Passes réussies %": "passPct", "Passes totales": "passes", "Passes clés": "keyPasses",
        "Centres totaux": "crosses", "Touches de balle": "touches", "Tirs cadrés": "shotsOn", "Tirs cadrés %": "shotsOnPct",
        "Tirs totaux": "shots", "Buts sur penalty": "penGoals", "Arrêts": "saves", "Clean sheets": "cleanSheets",
        "Buts encaissés": "conceded", "Cartons jaunes": "yellow", "Cartons rouges": "red"}


def norm(s):
    s = unicodedata.normalize("NFD", s or "").encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", " ", s).split()


def comp_code(c):
    c = (c or "").lower()
    if "ligue 1" in c: return "L1"
    if "conference" in c: return "UECL"
    if "champions" in c: return "UCL"
    if "europa" in c: return "UEL"
    if "coupe de france" in c: return "CDF"
    return "AM"  # amical


COMP_NAMES = {"L1": "Ligue 1", "UECL": "Ligue Conférence", "UCL": "Ligue des champions", "UEL": "Ligue Europa", "CDF": "Coupe de France", "AM": "Amical"}
FR_MONTHS = {m: i + 1 for i, m in enumerate(["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"])}


def parse_fr_date(s):
    m = re.search(r"(\d{1,2}) (\w+) (\d{4})", s or "")
    if not m or m.group(2) not in FR_MONTHS: return None
    return f"{m.group(3)}-{FR_MONTHS[m.group(2)]:02d}-{int(m.group(1)):02d}"


def is_monaco(team): return "monaco" in (team or "").lower()


def nice_team(t):
    if not t: return t
    return t.title().replace("As ", "AS ").replace("Fc", "FC").replace("Ogc", "OGC").replace("Rc ", "RC ").replace("Aj ", "AJ ").replace("Sco", "SCO").replace("Estac", "ESTAC").replace("Osc", "OSC").replace(" Ac", " AC").replace(" Cf", " CF") if t.isupper() or t.replace(".", "").replace(" ", "").isupper() else t


def card_info(tokens):
    """Results / fixtures card tokens -> dict."""
    d = {}
    toks = [t for t in tokens if "=" not in t and t not in (">", "<div", "...", "Après-match", "Avant-match", "Billetterie", "Min", "H", "J")]
    d["date"] = parse_fr_date(toks[0]) if toks else None
    rest = toks[1:]
    d["competition"] = rest.pop(0) if rest and ("Ligue" in rest[0] or "UEFA" in rest[0] or "Coupe" in rest[0]) else "Amical"
    if rest: d["venue"] = rest.pop(0)
    rest = [r for r in rest if r != "Date et horaire non définitifs"]
    while rest and re.match(r"^\d{1,2}$", rest[0]):  # countdown digits
        rest.pop(0)
    if rest and re.match(r"^\d{1,2}:\d{2}$", rest[0]): d["time"] = rest.pop(0)
    if len(rest) >= 4 and re.match(r"^\d+$", rest[1]):
        d.update(home=rest[0], homeGoals=int(rest[1]), away=rest[2], awayGoals=int(rest[3]) if re.match(r"^\d+$", rest[3]) else None)
    elif len(rest) >= 2:
        d.update(home=rest[0], away=rest[1])
    return d


def main():
    raw = json.load(open(os.path.join(DATA, "asmonaco.json"), encoding="utf-8"))
    players = []
    for p in raw["players"]:
        seasons = {}
        for season, comps in (p.get("stats") or {}).items():
            seasons[season] = {c: {KEYS.get(k, k): v for k, v in s.items()} for c, s in comps.items()}
        p["first"] = p["first"].strip(". ")
        name = f"{p['first']} {p['last']}".strip()
        f = p.get("facts", {})
        players.append({
            "id": p["id"], "first": p["first"], "last": p["last"], "name": name, "group": p["group"],
            "pos": p["pos"], "posCode": p["posCode"], "number": p.get("number"), "nationality": p.get("nationality"),
            "age": p.get("age"), "photo": p.get("photo"), "url": p["url"], "homegrown": p.get("homegrown"),
            "born": f.get("Date de naissance"), "birthplace": f.get("Lieu de naissance"), "joined": f.get("Arrivée au club"),
            "foot": f.get("Latéralité"), "career": p.get("career", []), "seasons": seasons, "matches": [],
            "search": " ".join(norm(name + " " + p["id"].replace("-", " "))),
        })
    # name index for Monaco players
    def find(name):
        n = norm(name.replace(". ", " "))
        if not n: return None
        cands = []
        for p in players:
            full, last = norm(p["name"]), norm(p["last"])
            if n == full or (len(n) > 1 and n[-len(last):] == last and (len(n[0]) == 1 and full and full[0][0] == n[0][0] or n[:len(full)] == full)):
                cands.append(p)
            elif n == last or (len(n) == 1 and n[0] in full):
                cands.append(p)
        cands.sort(key=lambda p: (p["group"] != "pro",))
        return cands[0] if cands else None

    # matches: results cards + detailed pages
    detailed = {m["id"]: m for m in raw["matches"]}
    rf = os.path.join(DATA, "reports.json")
    REPORTS = json.load(open(rf, encoding="utf-8")) if os.path.exists(rf) else {}
    mf = os.path.join(DATA, "stats-manuelles.json")
    MANUAL = {k: v for k, v in json.load(open(mf, encoding="utf-8")).items() if not k.startswith("_")} if os.path.exists(mf) else {}
    by_href = {}
    for m in raw["matches"]:
        by_href[m["url"].replace("https://www.asmonaco.com", "")] = m
    matches = []
    for card in raw.get("resultsCards", []):
        c = card_info(card["tokens"])
        if "homeGoals" not in c: continue
        dm = by_href.get(card.get("href") or "", {})
        # le club réutilise parfois l'adresse d'un match de la saison passée (même affiche) : on vérifie la date
        stale = False
        if dm and dm.get("date") and c.get("date"):
            from datetime import date as _d
            if abs((_d.fromisoformat(dm["date"]) - _d.fromisoformat(c["date"])).days) > 3:
                print(f"  page de match périmée ignorée : {card.get('href')} (page du {dm['date']}, match du {c['date']})")
                dm, stale = {"id": dm.get("id")}, True
        rep = REPORTS.get(c.get("date") or "")
        if rep and (stale or not dm.get("lineups")):
            dm = {**rep, "id": dm.get("id") or rep.get("id")}
            stale = False
            print(f"  fiche du compte rendu officiel utilisée : {c['date']} {c['home']} - {c['away']}")
        mid = dm.get("id") or f"{c['date']}-{'-'.join(norm(c['home'] + ' ' + c['away']))}"
        home, away = c["home"], c["away"]
        mh = is_monaco(home)
        gf, ga = (c["homeGoals"], c["awayGoals"]) if mh else (c["awayGoals"], c["homeGoals"])
        cc = comp_code(dm.get("competition") or c["competition"])
        m = {"id": mid, "date": c["date"], "time": c.get("time"), "comp": cc, "compName": COMP_NAMES[cc],
             "round": (c["competition"].split(" - ")[-1] if " - " in c["competition"] else "") or dm.get("round", ""),
             "venue": c.get("venue"), "home": nice_team(home), "away": nice_team(away), "homeGoals": c["homeGoals"], "awayGoals": c["awayGoals"],
             "monacoHome": mh, "opponent": nice_team(away if mh else home), "gf": gf, "ga": ga,
             "result": "V" if gf > ga else "N" if gf == ga else "D", "url": dm.get("url"),
             "teamStats": dm.get("teamStats", {}), "events": dm.get("events", []), "lineup": [], "lineupOpp": [],
             "scorers": [], "scorersOpp": [], "noDetails": stale or not dm.get("lineups"), "detailSource": dm.get("source", "match") if dm.get("lineups") else None, "reportUrl": dm.get("url") if dm.get("source") == "report" else None}
        if stale or (m["detailSource"] == "report" and dm.get("id") in [x["id"] for x in raw["matches"] if x.get("date") != c["date"]]): m["id"] = f"{c['date']}-{m['id']}"
        # orient team stats to [monaco, opp]
        if not mh: m["teamStats"] = {k: v[::-1] for k, v in m["teamStats"].items()}
        man = MANUAL.get(c.get("date") or "")
        if man and not m["teamStats"]:
            m["teamStats"] = man["stats"]  # déjà orienté [monaco, adversaire]
            m["statsSources"] = man["sources"]; m["statsNote"] = man.get("ecarts", "")
            print(f"  stats d'équipe recoupées (saisie manuelle) : {c['date']}")
        for lu in dm.get("lineups", []):
            ours = lu["opponent"] is False if lu["opponent"] is not None else any(find(x["full"]) for x in lu["players"][:3])
            (m["lineup"] if ours else m["lineupOpp"]).extend(lu["players"])
        hs, as_ = dm.get("homeScorers", []), dm.get("awayScorers", [])
        m["scorers"], m["scorersOpp"] = (hs, as_) if mh else (as_, hs)
        # per-player participation
        end = max([90] + [int(e["min"].split("+")[0]) + (int(e["min"].split("+")[1]) if "+" in e["min"] else 0) for e in m["events"]])
        part = {}
        for x in m["lineup"]:
            p = find(x["full"]) or find(x["name"])
            x["id"] = p["id"] if p else None
            if p and x.get("n") is None: x["n"] = p.get("number")
            if p: part[p["id"]] = {"in": 0, "out": end, "start": True, "goals": 0, "yellow": 0, "red": 0}
        for e in m["events"]:
            if e["opponent"]: continue
            mn = int(e["min"].split("+")[0])
            if e["type"] == "sub":
                mm = re.match(r"Remplacement de (.+) par (.+)", e["text"])
                if not mm: continue
                outs = re.split(r",| et |&", mm.group(1)); ins = re.split(r",| et |&", mm.group(2))
                for o in outs:
                    p = find(o.strip())
                    if p and p["id"] in part: part[p["id"]]["out"] = mn
                for i in ins:
                    p = find(i.strip())
                    if p: part.setdefault(p["id"], {"in": mn, "out": end, "start": False, "goals": 0, "yellow": 0, "red": 0})
            elif e["type"] in ("yellow", "red"):
                p = find(re.sub(r"^Carton \w+ pour ", "", e["text"]))
                if p and p["id"] in part: part[p["id"]][e["type"]] += 1
        for s in m["scorers"]:
            if "csc" in s["name"].lower(): continue
            p = find(s["name"])
            s["id"] = p["id"] if p else None
            if p and p["id"] in part: part[p["id"]]["goals"] += 1
        # le fil du match du club oublie parfois un but : on l'ajoute depuis la liste des buteurs
        if m["events"]:
            for pid in {s["id"] for s in m["scorers"] if s.get("id")}:
                full = next(p["name"] for p in players if p["id"] == pid)
                listed = [s for s in m["scorers"] if s.get("id") == pid]
                in_feed = sum(1 for e in m["events"] if e["type"] == "goal" and not e["opponent"] and find(re.sub(r"^But de ", "", e["text"])) and find(re.sub(r"^But de ", "", e["text"]))["id"] == pid)
                for s in listed[in_feed:]:
                    m["events"].append({"min": s["min"], "type": "goal", "text": f"But de {full}", "opponent": False})
            m["events"].sort(key=lambda e: (int(e["min"].split("+")[0]), int(e["min"].split("+")[1]) if "+" in e["min"] else 0))
        for e in m["events"]:
            e["id"] = None
            if not e["opponent"]:
                nm = re.sub(r"^(But de|Carton \w+ pour|Blessure pour) ", "", e["text"])
                p = find(nm) if e["type"] != "sub" else None
                if p: e["id"] = p["id"]
        m["participation"] = part
        matches.append(m)
    matches.sort(key=lambda m: m["date"] or "")
    P = {p["id"]: p for p in players}
    for m in matches:
        for pid, x in m["participation"].items():
            P[pid]["matches"].append({"match": m["id"], "start": x["start"], "min": max(0, x["out"] - x["in"]), "goals": x["goals"], "yellow": x["yellow"], "red": x["red"]})
    # jeunes sans stats officielles : on reconstruit le minimum depuis les compositions (matchs officiels)
    M = {m["id"]: m for m in matches}
    for p in players:
        if p["matches"] and not p["seasons"].get(SEASON):
            off = [x for x in p["matches"] if M[x["match"]]["comp"] != "AM"]
            if off:
                agg = lambda xs: {"apps": len(xs), "starts": sum(x["start"] for x in xs), "min": sum(x["min"] for x in xs), "goals": sum(x["goals"] for x in xs), "computed": True}
                p["seasons"][SEASON] = {"all": agg(off)}
                for c in {M[x["match"]]["comp"] for x in off}:
                    p["seasons"][SEASON][c] = agg([x for x in off if M[x["match"]]["comp"] == c])
    # fixtures
    fixtures = []
    for card in raw.get("fixturesCards", []):
        c = card_info(card["tokens"])
        if not c.get("home"): continue
        cc = comp_code(c["competition"])
        fixtures.append({"date": c["date"], "time": c.get("time"), "comp": cc, "compName": COMP_NAMES[cc],
                         "round": c["competition"].split(" - ")[-1] if " - " in c["competition"] else "",
                         "venue": c.get("venue"), "home": nice_team(c["home"]), "away": nice_team(c["away"]),
                         "monacoHome": is_monaco(c["home"]), "opponent": nice_team(c["away"] if is_monaco(c["home"]) else c["home"])})
    fixtures.sort(key=lambda f: f["date"] or "")
    standings = parse_standings(raw.get("standingsTokens", []))
    shots = {}
    us = os.path.join(DATA, "understat.json")
    if os.path.exists(us):
        u = json.load(open(us, encoding="utf-8"))
        shots = u.get("shotsByPlayer", {})
        for pid, xg in u.get("xgByPlayer", {}).items():
            if pid in P: P[pid]["xg"] = xg
    # notes de match saisies à la main (data/notes.csv, même format que notes-modele.csv)
    import csv
    nf_ = os.path.join(DATA, "notes.csv")
    rated = 0
    if os.path.exists(nf_):
        for r in csv.DictReader(open(nf_, encoding="utf-8-sig"), delimiter=";"):
            v = (r.get("note") or "").replace(",", ".").strip()
            if not v: continue
            m = M.get(r.get("match"))
            if not m or r.get("joueur") not in m["participation"]: continue
            m["participation"][r["joueur"]]["rating"] = float(v)
            m.setdefault("ratingSource", r.get("source") or "")
            for x in P[r["joueur"]]["matches"]:
                if x["match"] == m["id"]: x["rating"] = float(v)
            rated += 1
    # widgets Sofascore officiels (data/widgets.txt)
    widgets = {"team": [], "players": {}, "matches": {}}
    wf = os.path.join(DATA, "widgets.txt")
    if os.path.exists(wf):
        for line in open(wf, encoding="utf-8"):
            if line.strip().startswith("#") or "|" not in line: continue
            target, code = [x.strip() for x in line.split("|", 1)]
            src = re.search(r'src="(https://widgets\.sofascore\.com/[^"]+)"', code) or re.match(r"(https://widgets\.sofascore\.com/\S+)", code)
            h = re.search(r'height="(\d+)', code)
            if not src: print("  widget ignoré (pas un widget Sofascore) :", target); continue
            w = {"src": src.group(1), "h": int(h.group(1)) if h else 400}
            if target == "equipe": widgets["team"].append(w)
            elif target.startswith("joueur:"): widgets["players"][target[7:]] = w
            elif target.startswith("match:"): widgets["matches"][target[6:]] = w
    sf = os.path.join(DATA, "sofascore.json")
    if os.path.exists(sf):
        sofa = json.load(open(sf, encoding="utf-8"))
        for pl in players:
            if pl["id"] in sofa.get("players", {}): pl["sofa"] = sofa["players"][pl["id"]]
    yf = os.path.join(DATA, "youth.json")
    youth = json.load(open(yf, encoding="utf-8")) if os.path.exists(yf) else {}
    rd = lambda n: json.load(open(os.path.join(DATA, n), encoding="utf-8")) if os.path.exists(os.path.join(DATA, n)) else {}
    history, loans = rd("history.json"), rd("prets.json").get("loans", [])
    print(f"notes : {rated}, widgets : {len(widgets['team'])} équipe, {len(widgets['players'])} joueurs, {len(widgets['matches'])} matchs")
    # xG par joueur (Ligue 1) depuis xgstat.com (connecteur MCP, fichier data/xgstat.json)
    xs = os.path.join(DATA, "xgstat.json")
    xg_meta = None
    if os.path.exists(xs):
        xj = json.load(open(xs, encoding="utf-8"))
        xg_meta = {"source": "xgstat.com", "asOf": xj.get("dataAsOf"), "competition": xj.get("competition", "Ligue 1")}
        for pid, v in xj.get("xgByPlayer", {}).items():
            if pid in P and v.get("minutes"): P[pid]["xg"] = v
    out = {"meta": {"season": SEASON, "prevSeason": PREV, "updated": raw.get("fetchedAt") or time.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "sources": ["asmonaco.com"] + (["understat.com"] if shots else []) + (["xgstat.com"] if xg_meta else []), "xg": xg_meta},
           "players": players, "matches": matches, "fixtures": fixtures, "standings": standings, "shots": shots, "widgets": widgets, "youth": youth, "history": history, "loans": loans}
    js = "window.MS_DATA=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n"
    open(os.path.join(DATA, "data.js"), "w", encoding="utf-8").write(js)
    print(f"data.js : {len(players)} joueurs, {len(matches)} matchs, {len(fixtures)} à venir, {len(standings)} équipes au classement")


def parse_standings(toks):
    """Tokens of /fr/pros/classement -> rows. Expected row: rank, team, pts, J, G, N, P, BP, BC, Diff (order checked on headers)."""
    rows = []
    try:
        i = next(k for k, t in enumerate(toks) if t in ("Pts", "PTS", "Points"))
    except StopIteration:
        return rows
    header_start = i
    while header_start > 0 and not re.match(r"^(#|Pos|Rang|Club|Équipe)$", toks[header_start - 1]): header_start -= 1
    heads = []
    k = header_start
    while k < len(toks) and not re.match(r"^\d+$", toks[k]):
        heads.append(toks[k]); k += 1
    heads = [h for h in heads if h not in ("Équipe", "Club")]
    while k < len(toks) and len(rows) < 20:
        if not re.match(r"^\d+$", toks[k]): break
        rank = int(toks[k]); team = toks[k + 1]; k += 2
        nums = []
        while k < len(toks) and len(nums) < len(heads) and re.match(r"^[+-]?\d+$", toks[k]):
            nums.append(int(toks[k])); k += 1
        rows.append({"rank": rank, "team": nice_team(team), "vals": nums, "monaco": is_monaco(team)})
    return [{"heads": heads}] + rows if rows else []


if __name__ == "__main__":
    main()

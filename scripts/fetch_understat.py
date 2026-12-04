#!/usr/bin/env python3
"""Positions de tirs + xG des joueurs de Monaco en Ligue 1 depuis understat.com.
Écrit data/understat.json : {"shotsByPlayer": {player_id: [{x, y, xg, goal, season, date, opponent}]}, "xgByPlayer": {...}}
Understat n'a pas d'API officielle : usage modéré (1 requête / 2 s), lecture seule des pages publiques.
Si le site est en maintenance, le script s'arrête proprement sans toucher au fichier existant."""
import codecs, json, os, re, sys, time, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SEASON_YEAR = os.environ.get("UNDERSTAT_SEASON", "2026")  # 2026 = saison 2026/27
UA = "MonacoStats/1.0 (site perso)"


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "X-Requested-With": "XMLHttpRequest"})
    with urllib.request.urlopen(req, timeout=40) as r:
        txt = r.read().decode("utf-8", "replace")
    time.sleep(2)
    return txt


def embedded(page, var):
    m = re.search(var + r"\s*=\s*JSON\.parse\('(.*?)'\)", page)
    return json.loads(codecs.decode(m.group(1), "unicode_escape")) if m else None


def norm(s):
    return " ".join(re.sub(r"[^a-z ]", " ", unicodedata.normalize("NFD", s).encode("ascii", "ignore").decode().lower()).split())


def main():
    page = get(f"https://understat.com/team/Monaco/{SEASON_YEAR}")
    players = embedded(page, "playersData")
    if players is None:
        try:  # nouvelle version du site : données servies en JSON
            players = json.loads(get(f"https://understat.com/getTeamData/Monaco/{SEASON_YEAR}")).get("players")
        except Exception:
            players = None
    if not players:
        print("Understat indisponible (maintenance ?) : rien n'est modifié.")
        return 0
    site = json.load(open(os.path.join(ROOT, "data", "asmonaco.json"), encoding="utf-8"))
    ours = {norm(f"{p['first']} {p['last']}"): p["id"] for p in site["players"]}
    last = {norm(p["last"]): p["id"] for p in site["players"]}
    out = {"season": SEASON_YEAR, "fetchedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "shotsByPlayer": {}, "xgByPlayer": {}}
    for up in players:
        n = norm(up["player_name"])
        pid = ours.get(n) or last.get(n.split(" ")[-1])
        if not pid:
            print("  pas de correspondance :", up["player_name"]); continue
        out["xgByPlayer"][pid] = {k: float(up.get(k, 0)) for k in ("xG", "xA", "npxG", "xGChain", "xGBuildup")} | {"shots": int(up.get("shots", 0)), "key_passes": int(up.get("key_passes", 0))}
        pp = get(f"https://understat.com/player/{up['id']}")
        shots = embedded(pp, "shotsData") or []
        out["shotsByPlayer"][pid] = [{"x": float(s["X"]), "y": float(s["Y"]), "xg": float(s["xG"]), "goal": s["result"] == "Goal",
                                      "season": f"{s['season']}/{str(int(s['season']) + 1)[2:]}", "date": s["date"][:10],
                                      "opponent": s["a_team"] if s["h_a"] == "h" else s["h_team"], "situation": s.get("situation")}
                                     for s in shots if s.get("season") in (SEASON_YEAR, str(int(SEASON_YEAR) - 1))]
        print(f"  {pid}: {len(out['shotsByPlayer'][pid])} tirs")
    json.dump(out, open(os.path.join(ROOT, "data", "understat.json"), "w", encoding="utf-8"), ensure_ascii=False)
    return 0


if __name__ == "__main__":
    sys.exit(main())

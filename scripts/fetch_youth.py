"""Résultats, calendrier et classement des équipes de jeunes (U19, U17, Groupe élite) publiés sur asmonaco.com.
Le club ne publie pas de stats individuelles pour les jeunes : seulement les scores et les classements.
Écrit data/youth.json."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from fetch_asmonaco import get, text_tokens  # même cache (raw/), même rythme d'1 requête / s

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MONTHS = {m: i + 1 for i, m in enumerate(["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"])}
TEAMS = {"u19": ("U19", "u19"), "u17": ("U17", "u17"), "elite": ("Groupe élite", "groupe-elite")}


def cards(page):
    out = []
    for c in re.finditer(r'data-component="MatchPresentationCard"(.*?)(?=data-component="MatchPresentationCard"|<footer)', page, flags=re.S):
        t = [x for x in text_tokens(c.group(1)) if "=" not in x and x not in (">", "<div", "...", "Après-match", "Avant-match", "Billetterie", "Min", "H", "J", "Date et horaire non définitifs")]
        m = re.search(r"(\d{1,2}) (\w+) (\d{4})", t[0] if t else "")
        if not m or m.group(2) not in MONTHS: continue
        d = {"date": f"{m.group(3)}-{MONTHS[m.group(2)]:02d}-{int(m.group(1)):02d}"}
        rest = t[1:]
        if rest and re.search(r"Championnat|Challenge|League|Cup|Coupe|Gambardella|Youth|Tournoi", rest[0]): d["comp"] = rest.pop(0)
        else: d["comp"] = "Amical"
        if rest and not re.match(r"^\d", rest[0]): d["venue"] = rest.pop(0)
        while rest and re.match(r"^\d{1,2}$", rest[0]): rest.pop(0)
        if rest and re.match(r"^\d{1,2}:\d{2}$", rest[0]): d["time"] = rest.pop(0)
        if len(rest) >= 4 and re.match(r"^\d+$", rest[1]) and re.match(r"^\d+$", rest[3]):
            d.update(home=rest[0], hg=int(rest[1]), away=rest[2], ag=int(rest[3]))
        elif len(rest) >= 2:
            d.update(home=rest[0], away=rest[-1] if len(rest) == 2 else rest[1])
        else: continue
        out.append(d)
    return out


def standings(toks):
    try: i = toks.index("Diff.")
    except ValueError: return []
    rows, k = [], i + 1
    while k + 9 < len(toks) and re.match(r"^\d+$", toks[k]):
        v = toks[k + 2:k + 10]
        if not all(re.match(r"^[+-]?\d+$", x) for x in v): break
        rows.append({"rank": int(toks[k]), "team": re.sub(r"\s+", " ", toks[k + 1]), "pts": int(v[0]), "j": int(v[1]), "v": int(v[2]), "n": int(v[3]), "d": int(v[4]), "bp": int(v[5]), "bc": int(v[6]), "diff": int(v[7]), "monaco": "monaco" in toks[k + 1].lower()})
        k += 10
    return rows


def main():
    out = {}
    for key, (label, slug) in TEAMS.items():
        base = f"/fr/academy/{slug}"
        res = cards(get(base + "/resultats"))
        fix = [c for c in cards(get(base + "/calendrier")) if "hg" not in c]
        st = standings(text_tokens(get(base + "/classement"))) if key != "elite" else []
        comp = next((c["comp"] for c in res if c["comp"] != "Amical"), "")
        out[key] = {"label": label, "url": "https://www.asmonaco.com" + base + "/resultats", "competition": comp,
                    "results": sorted(res, key=lambda c: c["date"], reverse=True), "fixtures": sorted(fix, key=lambda c: c["date"]), "standings": st}
        print(key, len(res), "résultats,", len(fix), "à venir,", len(st), "équipes au classement")
    json.dump(out, open(os.path.join(ROOT, "data", "youth.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()

"""Turn the raw research CSVs in data/raw/ into the small public data.json the site reads.

Run: python scripts/build_data.py

The raw research CSV mixes in IMDb-derived ratings that may not be republished
as-is, so only aggregates and coarsened values leave this script: ratings are
rounded to the nearest half point and vote counts to two significant figures.
"""
import json
import re
from collections import Counter
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data.json"

LAST_YEAR = 2026
MIN_VOTES = 1000
THEMES = ["family", "work_business", "santa", "romance", "travel", "christmas_eve",
          "magic", "homecoming", "snow_winter", "small_town", "redemption"]
STOP = set("a the of to in for and on an at with my is it i you our your from all this that by be how "
           "what who one me we his her its de la le christmas christmas' s".split())


def sig2(n):
    if not n or np.isnan(n):
        return 0
    n = int(n)
    digits = len(str(n))
    return int(round(n, -(digits - 2))) if digits > 2 else n


def first(s):
    return s.split("|")[0].strip() if isinstance(s, str) else ""


def director(r):
    for s in (r.directors_wikidata, r.directors_kaggle):
        name = first(s).split(",")[0].strip()
        if name and not re.fullmatch(r"Q\d+", name):
            return name
    return ""


def main():
    wd = pd.read_csv(RAW / "wikidata_christmas_films.csv", encoding="utf-8-sig")
    rs = pd.read_csv(RAW / "christmas_movies_research.csv", encoding="utf-8-sig")

    # Chapter 1: every Wikidata Christmas film with a known year.
    wd = wd[wd.earliest_reported_release_year.notna() & (wd.earliest_reported_release_year <= LAST_YEAR)]
    wd = wd[~wd.title.str.match(r"^Q\d+$")]
    snow = [[int(y), t, first(c)] for y, t, c in
            zip(wd.earliest_reported_release_year, wd.title, wd.countries)]
    snow.sort(key=lambda r: (r[0], r[1]))

    # Chapter 1b: theatrical vs TV in the 2023 IMDb holiday snapshot.
    tt = rs[rs.title_type_tidy.notna() & rs.release_year.between(1940, 2023)].copy()
    tt["dec"] = (tt.release_year // 10 * 10).astype(int)
    types = (tt.groupby(["dec", "title_type_tidy"]).size().unstack(fill_value=0)
             .rename(columns={"movie": "cinema", "tvMovie": "tv", "video": "video"}))
    decade_types = [{"dec": int(d), **{k: int(v) for k, v in row.items()}} for d, row in types.iterrows()]

    # Chapter 2: plot ingredients, overall and by era.
    cols = ["plot_mentions_" + t for t in THEMES]
    pl = rs[rs.plot_mentions_santa.notna() & rs.release_year.notna()].copy()
    pl["era"] = pd.cut(pl.release_year, [0, 1989, 2009, 2100], labels=["before 1990", "1990–2009", "2010 on"])
    themes = {
        "n": int(len(pl)),
        "overall": {t: round(float(pl[c].mean()), 3) for t, c in zip(THEMES, cols)},
        "eras": {str(e): {"n": int(len(g)), **{t: round(float(g[c].mean()), 3) for t, c in zip(THEMES, cols)}}
                 for e, g in pl.groupby("era", observed=True)},
    }

    # Title words by era in the snapshot (titles there were picked for holiday words, so we skip "christmas").
    words = {}
    tt["era"] = pd.cut(tt.release_year, [0, 1989, 2009, 2100], labels=["before 1990", "1990–2009", "2010 on"])
    for e, g in tt.groupby("era", observed=True):
        c = Counter(w for s in g.title for w in re.findall(r"[a-z']+", s.lower()) if w not in STOP and len(w) > 2)
        words[str(e)] = {"n": int(len(g)), "top": [[w, n] for w, n in c.most_common(14)]}

    # Chapters 3 and 4: the rated cohort. One snapshot per film (whichever had more votes), deduped by IMDb id.
    use_k = rs.imdb_votes_kaggle_2023.fillna(-1) > rs.imdb_votes_tidy_2023.fillna(-1)
    rs["rating"] = np.where(use_k, rs.imdb_rating_kaggle_2023, rs.imdb_rating_tidy_2023)
    rs["votes"] = np.where(use_k, rs.imdb_votes_kaggle_2023, rs.imdb_votes_tidy_2023)
    rs["kind"] = rs.title_type_tidy.map({"movie": "cinema", "tvMovie": "tv", "video": "video"})
    rs.loc[rs.kind.isna() & rs.type_kaggle.eq("Movie"), "kind"] = "cinema"
    co = rs[(rs.votes >= MIN_VOTES) & rs.rating.notna() & rs.release_year.notna()]
    co = co.sort_values("votes", ascending=False).drop_duplicates("imdb_id")

    films = []
    for _, r in co.iterrows():
        genres = r.genres_kaggle if isinstance(r.genres_kaggle, str) else r.genres_tidy
        th = None
        if not np.isnan(r.plot_mentions_santa):
            th = [t for t, c in zip(THEMES, cols) if r[c] == 1]
        films.append({
            "t": r.title, "y": int(r.release_year),
            "r": round(float(r.rating) * 2) / 2, "v": sig2(r.votes),
            "k": r.kind if isinstance(r.kind, str) else "",
            "g": [g.strip() for g in genres.split(",")] if isinstance(genres, str) else [],
            "th": th,
            "c": first(r.countries_wikidata),
            "d": director(r),
        })

    co = co.assign(dec=(co.release_year // 10 * 10).astype(int))
    decade_ratings = [{"dec": int(d), "n": int(len(g)), "median": round(float(g.rating.median()), 2)}
                      for d, g in co.groupby("dec") if len(g) >= 5]
    cpl = co[co.plot_mentions_santa.notna()]
    theme_ratings = [{"theme": t, "n": int((cpl[c] == 1).sum()),
                      "with": float(cpl[cpl[c] == 1].rating.median()),
                      "without": float(cpl[cpl[c] == 0].rating.median())} for t, c in zip(THEMES, cols)]
    kind_ratings = {k: {"n": int(len(g)), "median": float(g.rating.median())} for k, g in co.groupby("kind")}

    data = {
        "snow": snow, "decadeTypes": decade_types, "themes": themes, "titleWords": words,
        "films": films, "decadeRatings": decade_ratings, "themeRatings": theme_ratings,
        "kindRatings": kind_ratings, "minVotes": MIN_VOTES, "plotCohort": int(len(cpl)),
    }
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"snow {len(snow)}  films {len(films)}  plot-tagged rated {len(cpl)}  -> {OUT.name} "
          f"{OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()

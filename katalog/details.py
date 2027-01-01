"""Produktdetails (Designer, Beschreibung, Material, Masse, Bilder) aus den Produktseiten.

Aendern sich selten -> je Artikel einmal holen, danach nur noch selten auffrischen; pro Lauf ein Tageskontingent.
Ablage: k/details.bin (verschluesselt, gleiche Tabellenform wie die anderen Dateien).

  python -m katalog.details --limit 1500          # naechste 1500 Artikel ohne Details
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

from . import api, model, store

FIELDS = ["designer", "desc", "material", "color", "w", "h", "d", "imgs", "cat", "day", "ok", "dv", "dalt", "kg", "pk"]
# dv = "2": Designer ist der, den IKEA fuer die EIGENE Artikelnummer nennt (designerName neben productId).
# Aeltere Zeilen (dv leer) nahmen den ersten Designer der Seite, das konnte ein empfohlenes Produkt sein -> nicht mehr anzeigen.
# dalt: frueher erkannter Designer, falls er sich dadurch aendert (bleibt erhalten).
DV = "2"


def own_designer(html: str, own: str) -> str | None:
    """Designer, den IKEA fuer genau diese Artikelnummer nennt; None, wenn die Seite keine Angabe dazu hat."""
    m = re.search(r'"designerName":"((?:[^"\\]|\\.)*)"[^{]{0,400}?"productId":"' + re.escape(own.lstrip("s")) + '"', html)
    return json.loads('"' + m.group(1) + '"').strip() if m else None


def package(html: str) -> tuple[str, str]:
    """Verpackung laut Produktseite -> (Gesamtgewicht in kg, Zahl der Pakete); leer, wenn nicht angegeben."""
    i = html.find('"packaging":{"numberOfPackages"')
    if i < 0:
        return "", "0"
    try:
        obj, _ = json.JSONDecoder().raw_decode(html[i + len('"packaging":'):])
    except ValueError:
        return "", "0"
    kg, n, seen = 0.0, 0, False
    for p in obj.get("packages") or []:
        q = int((p.get("quantity") or {}).get("value") or 1)
        w = [m.get("value") for g in p.get("measurementGroups") or [] for m in g.get("measurements") or [] if m.get("type") == "weight"]
        if w and isinstance(w[0], (int, float)):
            kg += float(w[0]) * q; seen = True
        n += q
    return (f"{round(kg, 2):g}" if seen else ""), str(n)      # pk "0" = abgerufen, aber keine Verpackungsangabe


def parse_page(html: str, own: str | None = None) -> dict:
    """Produktseite -> {designer, desc, material, color, w, h, d, imgs}. Fehlende Angaben bleiben leer.
    own = Artikelnummer der Seite: Designer nur aus der Angabe zu genau diesem Artikel."""
    out = {k: "" for k in FIELDS if k not in ("day", "ok")}
    for m in re.finditer(r'<script type="application/ld\+json"[^>]*>(.*?)</script>', html, flags=re.S):
        try:
            d = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("@type") == "BreadcrumbList":      # Kategoriepfad (fehlt bei nachgeholten Artikeln)
            names = [str(x.get("name") or "") for x in sorted(d.get("itemListElement") or [], key=lambda x: x.get("position", 0))]
            out["cat"] = " › ".join(n for n in names[1:] if n)
        if isinstance(d, dict) and d.get("@type") == "Product":
            out["desc"] = re.sub(r"\s+", " ", str(d.get("description") or "")).strip()
            out["material"] = str(d.get("material") or "")
            out["color"] = str(d.get("color") or "")
            for src, dst in (("width", "w"), ("height", "h"), ("depth", "d")):
                out[dst] = str(d.get(src) or "")
            imgs = d.get("image") or []
            imgs = [imgs] if isinstance(imgs, (str, dict)) else imgs
            urls = [i if isinstance(i, str) else (i or {}).get("contentUrl", "") for i in imgs]
            out["imgs"] = "|".join(u.replace(model.IMG_PREFIX, "").split("?")[0] for u in urls[:8] if u)
            break
    out["kg"], out["pk"] = package(html)
    if own:
        dn = own_designer(html, own)
        out["designer"], out["dv"] = (dn or "", DV) if dn is not None else ("", "")
        return out
    i = html.find('"designer":{')
    if i >= 0:
        try:
            obj, _ = json.JSONDecoder().raw_decode(html[i + len('"designer":'):])
            out["designer"] = str(obj.get("name") or "")
        except ValueError:
            pass
    return out


def pack(rows: dict) -> dict:
    table, ix = [""], {"": 0}
    out = []
    for k in sorted(rows):
        r = rows[k]
        row = [k]
        for f in FIELDS:
            v = str(r.get(f, ""))
            i = ix.get(v)
            if i is None:
                i = ix[v] = len(table)
                table.append(v)
            row.append(i)
        out.append(row)
    return {"f": ["id"] + FIELDS, "s": table, "r": out}


def unpack(d: dict | None) -> dict:
    if not d:
        return {}
    names, table = d["f"], d["s"]
    return {row[0]: {f: table[row[i + 1]] for i, f in enumerate(names[1:])} for row in d["r"]}


# Technik, die nur im Text der Produktseite steht. „USB-Sticks“ nennt IKEA bei Schreibtischboxen als Inhalt; „matter“ klein ist die Oberflaeche.
TECHNIK = {
    "USB": re.compile(r"\bUSB\b(?!-?\s?Stick)"),
    "Bluetooth": re.compile(r"\bBluetooth"),
    "Matter": re.compile(r"\bMatter(?:-| over | Standard)"),
    "Smart": re.compile(r"\bDIRIGERA\b|\bZigbee\b|\bIKEA Home [Ss]mart\b"),
}


def facets(rows: dict, db: dict | None = None) -> dict:
    by: dict[str, list[str]] = {}
    for k, r in sorted(rows.items()):
        if r.get("designer") and r.get("dv") == DV:          # nur Designer, die IKEA fuer genau diesen Artikel nennt
            by.setdefault(r["designer"], []).append(k)
    mat: dict[str, list[str]] = {}
    for k, r in sorted(rows.items()):
        m = re.split(r"\s*[,(;/]\s*", r.get("material") or "")[0].strip()
        if m:
            mat.setdefault(m[:1].upper() + m[1:], []).append(k)
    mat = dict(sorted(mat.items(), key=lambda kv: -len(kv[1]))[:60])         # nur die haeufigsten Materialien
    # Kategorie und Farbe fuer Artikel, deren Listeneintrag sie nicht hat (nachgeholte Luecken)
    cat = {k: r["cat"] for k, r in rows.items() if r.get("cat") and db is not None and k in db and not db[k].get("cat")}
    col = {k: r["color"] for k, r in rows.items() if r.get("color") and db is not None and k in db and not db[k].get("col")}
    tech = {n: [k for k, r in sorted(rows.items()) if p.search(r.get("desc") or "")] for n, p in TECHNIK.items()}
    return {"designer": by, "material": mat, "cat": cat, "col": col, "technik": tech, "n": len(rows)}


def pick(db: dict, have: dict, limit: int, max_age_days: int, today: str) -> list[str]:
    """Erst Artikel ohne Details (neueste zuerst), dann die am laengsten nicht aufgefrischten."""
    todo = sorted((i for i, o in db.items() if o["status"] == "active" and o.get("slug") and i not in have), key=lambda i: db[i]["first_seen"], reverse=True)
    # dann: Artikel, deren Designer noch nach dem alten Verfahren erkannt wurde (dv fehlt)
    seen = set(todo)
    redo = sorted((i for i, o in db.items() if o["status"] == "active" and o.get("slug") and i in have and have[i].get("ok") and have[i].get("dv") != DV), key=lambda i: (not have[i].get("designer"), i))
    todo += redo; seen |= set(redo)
    # danach: Artikel ohne Kategorie, deren Details noch keinen Kategoriepfad haben
    todo += [i for i, o in db.items() if o["status"] == "active" and o.get("slug") and not o.get("cat") and i in have and not have[i].get("cat") and i not in seen]
    # danach: Artikel, deren Details noch ohne Verpackungsangaben abgerufen wurden (pk leer)
    seen |= set(todo)
    todo += [i for i, o in db.items() if o["status"] == "active" and o.get("slug") and i in have and have[i].get("ok") and not have[i].get("pk") and i not in seen]
    if len(todo) < limit:
        cutoff = (date.fromisoformat(today) - timedelta(days=max_age_days)).isoformat()
        old = sorted((i for i, r in have.items() if i in db and r.get("day", "") < cutoff), key=lambda i: have[i].get("day", ""))
        todo += old
    return todo[:limit]


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=1500)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--max-age-days", type=int, default=180)
    ap.add_argument("--budget-min", type=int, default=75)
    a = ap.parse_args(argv)
    t0, today = time.time(), datetime.now(timezone.utc).date().isoformat()
    db = store.load_db()
    if not db:
        print("[details] Kein Katalog vorhanden.")
        return 1
    have = unpack(store.read_bin("details.bin"))
    todo = pick(db, have, a.limit, a.max_age_days, today)
    print(f"[details] {len(have)} vorhanden, {len(todo)} jetzt holen")
    lock, blocked, n_ok, n_fail = threading.Lock(), threading.Event(), [0], [0]

    def one(i: str) -> None:
        if blocked.is_set() or time.time() - t0 > a.budget_min * 60:
            return
        try:
            html = api.get(f"{api.BASE}/de/de/p/{db[i]['slug']}/", timeout=60).decode("utf-8", "replace")
            r = parse_page(html, i)
            with lock:
                prev = have.get(i) or {}
                alt = prev.get("dalt") or (prev.get("designer") if prev.get("designer") and prev.get("designer") != r["designer"] else "")
                have[i] = {**r, "day": today, "ok": "1", "dalt": alt or ""}
                n_ok[0] += 1
        except api.Blocked as ex:
            blocked.set()
            print(f"[details] GESPERRT: {ex}")
        except FileNotFoundError:
            with lock:                              # Seite gibt es nicht mehr: nicht ewig neu versuchen
                have[i] = {**{k: "" for k in FIELDS}, "day": today, "ok": ""}
                n_fail[0] += 1
        except Exception as ex:
            with lock:
                n_fail[0] += 1
            print(f"[details] {i}: {ex}")
        api.pause()

    with ThreadPoolExecutor(max_workers=max(1, a.workers)) as ex:
        list(ex.map(one, todo))
    if blocked.is_set() and not n_ok[0]:
        return 2
    store.write_bin("details.bin", pack(have))
    store.write_bin("facets.bin", facets(have, db))          # klein: Designer -> Artikel (fuer Filter, ohne die langen Texte zu laden)
    print(f"[details] fertig: {n_ok[0]} geholt, {n_fail[0]} ohne Ergebnis, gesamt {len(have)}, {round(time.time() - t0)} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())

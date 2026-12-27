"""Lücken der deutschen Erfassung schließen. IKEAs Kategorielisten zeigen je Produkt nur eine Farbe oder Größe; die übrigen kommen
sonst nur über das Seitenverzeichnis herein. Hier wird jede Nummer nachgeschlagen, für die es einen Beleg gibt, die aber fehlt:
IKEAs deutsche Variantenliste, eine deutsche Produktseite (k/hier.bin) oder ein früherer Versuch ohne Antwort ("stub")."""
from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor

from . import api, laender, model, pruef


def missing(db: dict, hier: dict) -> list[str]:
    open_ = lambda i: i not in db or db[i]["status"] == "stub"
    out = [i for i, o in db.items() if o["status"] == "stub"]
    out += [v for o in db.values() if o["status"] == "active" for v in (o.get("vars") or "").split(",") if v and open_(v)]
    out += [i for i, v in hier.items() if v[1] == "seite" and open_(i)]
    return list(dict.fromkeys(out))


def german(r: dict) -> dict:
    """Datensatz wie aus der deutschen Liste: kurze Adressen, ohne Hilfsfelder"""
    slug, img = r.get("slug") or "", r.get("img") or ""
    out = {k: v for k, v in r.items() if k not in ("cur", "_lid")}
    return {**out, "slug": slug[len(model.P_PREFIX):].rstrip("/") if slug.startswith(model.P_PREFIX) else slug, "img": img.replace(model.IMG_PREFIX, "")}


def run(db: dict, day: str, hier: dict, first: bool, baseline: str | None, limit: int = 1500, workers: int = 4, fetch=None, price=None) -> dict:
    """first: erste Nachholung. Was dabei auftaucht, gab es meist schon länger, nur nicht bei uns: Vermerk "nachgeholt", nie "neu".
    Ausnahme: Nummern, deren Seite erst nach dem Startbestand im Seitenverzeichnis auftauchte (stub mit späterem Datum)."""
    fetch = fetch or (lambda i: laender.fetch_number("de", "de", i))
    price = price or pruef.live_price
    todo, found, only_price, lock, stop = missing(db, hier)[:limit], {}, {}, threading.Lock(), threading.Event()

    def one(i: str) -> None:
        if stop.is_set() or i in found:
            return
        try:
            got = fetch(i)
            with lock:
                found.update({r["id"]: german(r) for r in got})
            if not got and i in db:
                p = price(i)
                if p is not None and p >= 0:
                    only_price[i] = p
        except api.Blocked:
            stop.set()
        except Exception:
            pass                                             # morgen wieder
        api.pause()

    with ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(one, todo))
    new = []
    for i, r in found.items():
        o = db.get(i)
        if o and o["status"] != "stub":
            continue                                         # Bekannte pflegt der normale Lauf
        late = bool(o) and bool(baseline) and o["first_seen"] > baseline
        if o:
            o["status"], o["ph"] = "active", []
            o["price"] = None
        model.merge(db, [r], day, complete=False)
        if first and not late:
            db[i]["log"].append([day, "nachgeholt"])
        new.append(i)
    for i, p in only_price.items():
        o = db[i]
        if o["status"] == "stub":
            o.update(status="active", price=float(p), ph=[[day, float(p)]], last_seen=day)
            if first and not (baseline and o["first_seen"] > baseline):
                o["log"].append([day, "nachgeholt"])
            new.append(i)
    return {"asked": len(todo), "found": sorted(new), "blocked": stop.is_set()}

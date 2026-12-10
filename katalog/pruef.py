"""Prüfung des Sortiments: Tagesabdruck, Gegenprobe vor dem Auslisten, Zufallsstichprobe, Auffälligkeiten.

Alles landet verschlüsselt in k/:
  snap-JJJJ-MM.bin  Tagesabdruck je Monat: {"ids": [...], "days": {Tag: [Preis|None, ...]}} (ids nur angehängt, nie umsortiert)
  check.bin         Prüfprotokoll: {"runs": [{day, sample, mismatch, kept, gone_in_sitemap}]} (wird nie gekürzt)
Die App vergleicht ihre zurückgerechneten Stände (Time Machine) mit den Tagesabdrucken.
"""
from __future__ import annotations

import random

from . import api, model, store

SAMPLE = 100          # Zufallsstichprobe je Lauf
VERIFY_MAX = 400      # höchstens so viele Gegenproben vor dem Auslisten je Lauf


def json_price(art: str):
    """Preis laut Produkt-JSON; None = Seite gibt es nicht oder ohne Preis."""
    try:
        p = api.fetch_product_json(art)
    except FileNotFoundError:
        return None
    return (p or {}).get("priceNumeral")


def at_risk(db: dict, seen: set[str]) -> list[str]:
    """Aktive Artikel, die in diesem (vollständigen) Lauf fehlen und dadurch ausgelistet würden."""
    return [i for i, o in db.items() if o["status"] == "active" and i not in seen and o.get("cat") and o.get("missing", 0) + 1 >= model.GONE_AFTER]


def verify_before_gone(db: dict, items: list[dict], seen: set[str], fetch=json_price, checked: list | None = None) -> list[str]:
    """Gegenprobe: gibt es den Artikel laut eigener Produktseite noch, zählt er als gesehen (nicht ausgelistet).
    Ergänzt items um diese Artikel und gibt ihre IDs zurück."""
    keys = list(items[0].keys()) if items else []
    kept = []
    for i in at_risk(db, seen)[:VERIFY_MAX]:
        try:
            price = fetch(i)
        except api.Blocked:
            break
        except Exception:
            continue
        if checked is not None:
            checked.append(i)
        if price is not None and keys:
            o = db[i]
            items.append({**{k: o.get(k) for k in keys}, "id": i, "price": float(price)})
            kept.append(i)
        api.pause()
    return kept


def sample_check(db: dict, n: int = SAMPLE, fetch=json_price, rnd=random) -> tuple[int, list]:
    """Zufallsstichprobe gegen die Produktseite: [(id, Preis bei uns, Preis bei IKEA)] für Abweichungen."""
    ids = [i for i, o in db.items() if o["status"] == "active"]
    pick = rnd.sample(ids, min(n, len(ids)))
    bad, done = [], 0
    for i in pick:
        try:
            p = fetch(i)
        except api.Blocked:
            break
        except Exception:
            continue
        done += 1
        ours = db[i].get("price")
        if p is None or abs(float(p) - float(ours or 0)) > 0.011:
            bad.append([i, ours, p])
        api.pause()
    return done, bad


def write_snapshot(db: dict, day: str) -> None:
    """Tagesabdruck (nur Artikelnummer und Preis der aktiven Artikel) in die Monatsdatei."""
    name = f"snap-{day[:7]}.bin"
    snap = store.read_bin(name, {}) or {}
    ids = snap.setdefault("ids", [])
    pos = {x: n for n, x in enumerate(ids)}
    for i, o in db.items():
        if o["status"] == "active" and i not in pos:
            pos[i] = len(ids)
            ids.append(i)
    col = [None] * len(ids)
    for i, o in db.items():
        if o["status"] == "active":
            col[pos[i]] = o.get("price")
    snap.setdefault("days", {})[day] = col
    store.write_bin(name, snap)


def log_run(day: str, sample_n: int, mismatch: list, kept: list, gone_in_sitemap: list) -> None:
    log = store.read_bin("check.bin", {}) or {}
    log.setdefault("runs", []).append({"day": day, "sample": sample_n, "mismatch": mismatch, "kept": kept,
                                       "gone_in_sitemap": gone_in_sitemap})
    store.write_bin("check.bin", log)

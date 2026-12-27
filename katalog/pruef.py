"""Prüfung des Sortiments: Tagesabdruck, Gegenprobe vor dem Auslisten, Zufallsstichprobe, Auffälligkeiten.

Alles landet verschlüsselt in k/:
  snap-JJJJ-MM.bin  Tagesabdruck je Monat: {"ids": [...], "days": {Tag: [Preis|None, ...]}} (ids nur angehängt, nie umsortiert)
  check.bin         Prüfprotokoll: {"runs": [{day, sample, mismatch, kept, gone_in_sitemap}]} (wird nie gekürzt)
Die App vergleicht ihre zurückgerechneten Stände (Time Machine) mit den Tagesabdrucken.
"""
from __future__ import annotations

import hashlib
import random
import threading
from concurrent.futures import ThreadPoolExecutor

from . import api, model, store

SAMPLE = 100          # Zufallsstichprobe je Lauf
VERIFY_MAX = 400      # höchstens so viele Gegenproben vor dem Auslisten je Lauf
GONE_MAX = 100        # mehr Auslistungen in einem Lauf gelten als verdächtig: nichts auslisten, melden
REST_DAY = 1000       # so viele Artikel ohne Kategorie je Tag reihum pruefen (rund 18.000, also alle etwa 18 Tage)
SAMPLE_BAD = 5        # ab so vielen Abweichungen in der Stichprobe melden
NO_PRICE = -1.0       # Artikel gibt es, sein Preis ist nicht lesbar


def json_price(art: str):
    """Preis laut Produkt-JSON; None = Seite gibt es nicht oder ohne Preis."""
    try:
        p = api.fetch_product_json(art)
    except FileNotFoundError:
        return None
    return (p or {}).get("priceNumeral")


WORLD: dict[str, str] = {}                            # nebenbei erfahrene weltweite Nummern, run.py speichert sie


def live_price(art: str):
    """Gibt es den Artikel bei IKEA? Preis, NO_PRICE oder None. Es entscheiden Suche und Produktseite; None nur, wenn beide ihn
    nicht kennen. Die Produkt-JSON taugt nicht als Beleg: Sie fehlt bei normal verkauften Artikeln und bleibt bei manchen
    verschwundenen stehen. Fehler werden weitergereicht: ungeprüft, nie "weg"."""
    v = api.search_article(art)
    i, g = model.world_id(v or {})
    if i == art:
        WORLD[i] = g
    n = ((v or {}).get("salesPrice") or {}).get("numeral")
    if n is not None:
        return float(n)
    if v is None and not api.page_exists(art):
        return None
    p = json_price(art)
    return float(p) if p is not None else NO_PRICE


def revive(db: dict, day: str, fetch=live_price, workers: int = 3) -> list[str]:
    """Alle ausgelisteten Artikel täglich nachprüfen; gibt es sie noch, wieder aktiv (Vermerk "back", Verlauf bleibt)."""
    ids, found, stop = [i for i, o in db.items() if o["status"] == "gone"], {}, threading.Event()

    def one(i: str) -> None:
        if stop.is_set():
            return
        try:
            p = fetch(i)
            if p is not None:
                found[i] = p
        except api.Blocked:
            stop.set()
        except Exception:
            pass
        api.pause()

    with ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(one, ids))
    for i in sorted(found):
        o, p = db[i], found[i]
        o["status"], o["missing"], o["last_seen"] = "active", 0, day
        o.setdefault("log", []).append([day, "back"])
        if p >= 0 and o.get("price") != p:
            o.setdefault("ph", []).append([day, p])
            o["price"] = p
    return sorted(found)


def check_rest(db: dict, day: str, fetch=live_price, n: int = REST_DAY, workers: int = 3, limit: int = GONE_MAX, pages=None) -> dict:
    """Artikel ohne Kategorie stehen nie in den Listen und fielen deshalb nie auf, wenn IKEA sie streicht. Reihum prüfen:
    zuerst die, die zuletzt fehlten, dann die am längsten ungeprüften (Feld chk). Ausgelistet wird erst, wenn ein Artikel an
    GONE_AFTER verschiedenen Tagen fehlt, und nie mehr als limit auf einmal (limit < 0: von Hand freigegeben).
    pages = IKEAs Seitenverzeichnis: Was dort nicht mehr steht, kommt täglich zuerst dran (es ist meist wirklich weg)."""
    todo = [i for i, o in db.items() if o["status"] == "active" and not o.get("cat") and (o.get("chk") or "") < day]
    todo.sort(key=lambda i: (0 if db[i].get("missing") else 1 if pages and i not in pages else 2, db[i].get("chk") or "", hashlib.md5(i.encode()).hexdigest()))   # gemischt, sonst fallen ganze Serien auf einen Tag
    found, stop = {}, threading.Event()

    def one(i: str) -> None:
        if stop.is_set():
            return
        try:
            found[i] = fetch(i)
        except api.Blocked:
            stop.set()
        except Exception:
            pass                                      # ungeprüft: bleibt vorn in der Reihe
        api.pause()

    with ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(one, todo[:n]))
    gone = sorted(i for i, p in found.items() if p is None and (db[i].get("missing") or 0) + 1 >= model.GONE_AFTER)
    # Bremse nur für Fälle mit Widerspruch: Suche, Produktseite UND Seitenverzeichnis kennen den Artikel nicht mehr -> kein Zweifel
    doubt = [i for i in gone if not pages or i in pages]
    stopped = doubt if 0 <= limit < len(doubt) else []
    prices = 0
    for i, p in sorted(found.items()):
        o = db[i]
        o["chk"] = day
        if p is None:
            if i in stopped:
                continue
            o["missing"] = (o.get("missing") or 0) + 1
            if i in gone:
                o["status"] = "gone"
                o.setdefault("log", []).append([day, "gone"])
            continue
        o["missing"] = 0
        if p >= 0 and abs(p - float(o.get("price") or 0)) > 0.011:
            o.setdefault("ph", []).append([day, p])
            o["price"] = p
            prices += 1
    return {"n": len(found), "miss": sorted(i for i, p in found.items() if p is None), "gone": [i for i in gone if i not in set(stopped)],
            "prices": prices, "stopped": stopped}


def suspicious_gone(risk: list[str], checked: list[str], kept: list[str], limit: int = GONE_MAX) -> list[str]:
    """Artikel, die dieser Lauf auslisten würde, falls es ungewöhnlich viele sind; sonst leer."""
    gone = sorted((set(risk) & set(checked)) - set(kept))
    return gone if len(gone) > limit else []


def alarm(sample_n: int, mismatch: list, stopped: list, revived: list) -> str:
    """Kurzer Text für Telegram, leer = alles in Ordnung."""
    t = []
    if stopped:
        t.append(f"{len(stopped)} Artikel würden heute ausgelistet, das ist ungewöhnlich viel. Nichts wurde ausgelistet, bitte prüfen lassen.")
    if len(mismatch) >= SAMPLE_BAD:
        t.append(f"Stichprobe: {len(mismatch)} von {sample_n} Artikeln weichen von IKEA ab.")
    if sample_n < SAMPLE // 2:
        t.append(f"Stichprobe: nur {sample_n} von {SAMPLE} Artikeln prüfbar.")
    if len(revived) >= 20:
        t.append(f"{len(revived)} Artikel waren zu Unrecht ausgelistet und sind wieder da.")
    return " ".join(t)


def at_risk(db: dict, seen: set[str]) -> list[str]:
    """Aktive Artikel, die in diesem (vollständigen) Lauf fehlen und dadurch ausgelistet würden."""
    return [i for i, o in db.items() if o["status"] == "active" and i not in seen and o.get("cat") and o.get("missing", 0) + 1 >= model.GONE_AFTER]


def verify_before_gone(db: dict, items: list[dict], seen: set[str], fetch=live_price, checked: list | None = None) -> list[str]:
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
            items.append({**{k: o.get(k) for k in keys}, "id": i, "price": float(price) if price >= 0 else o.get("price")})
            kept.append(i)
        api.pause()
    return kept


def sample_check(db: dict, n: int = SAMPLE, fetch=live_price, rnd=random) -> tuple[int, list]:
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
        if p == NO_PRICE:                         # vorhanden, aber ohne lesbaren Preis: nicht vergleichbar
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


def log_run(day: str, sample_n: int, mismatch: list, kept: list, gone_in_sitemap: list, **extra) -> None:
    log = store.read_bin("check.bin", {}) or {}
    log.setdefault("runs", []).append({"day": day, "sample": sample_n, "mismatch": mismatch, "kept": kept,
                                       "gone_in_sitemap": gone_in_sitemap, **{k: v for k, v in extra.items() if v}})
    store.write_bin("check.bin", log)

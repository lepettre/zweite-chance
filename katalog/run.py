"""Katalog-Lauf: alle Kategorien abrufen -> abgleichen -> verschluesselt speichern.

  python -m katalog.run                      # alle Kategorien
  python -m katalog.run --limit 20           # Probelauf mit 20 Kategorien (aendert den Bestand nicht ausser Neuzugaengen)
  python -m katalog.run --sitemap --fill 300 # zusaetzlich Luecken gegen die Produkt-Sitemaps, 300 Luecken-Artikel nachladen
"""
from __future__ import annotations

import argparse
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from . import api, fotos, model, nachholen, pruef, store

SITEMAP_MIN = 10000    # weniger Eintraege in den Produkt-Sitemaps -> Lesefehler, Sitemap nicht verwenden
MIN_SHARE = 0.7        # weniger als 70 % des bekannten aktiven Bestands gesehen -> Lauf zaehlt als unvollstaendig


def now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def collect(keys: list[str], workers: int = 3, world: dict | None = None) -> tuple[list[dict], list[str], bool]:
    """-> (Artikel, fehlgeschlagene Kategorien, gesperrt?)"""
    items, failed, blocked = [], [], threading.Event()
    lock = threading.Lock()

    def one(key: str) -> None:
        if blocked.is_set():
            with lock:
                failed.append(key)
            return
        try:
            page = api.fetch_category(key)
            got = [x for x in (model.parse_item(i) for i in page.get("productWindow") or []) if x]
            with lock:
                items.extend(got)
                if world is not None:
                    world.update(model.world_ids(page))
        except api.Blocked as ex:
            blocked.set()
            print(f"[katalog] GESPERRT: {ex}")
            with lock:
                failed.append(key)
        except FileNotFoundError:
            pass                                   # Kategorie existiert nicht (mehr): kein Fehler, nur uebersprungen
        except Exception as ex:
            print(f"[katalog] Kategorie {key}: {ex}")
            with lock:
                failed.append(key)
        api.pause()

    with ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        list(ex.map(one, keys))
    return items, failed, blocked.is_set()


def sitemap_ids() -> dict[str, str]:
    out: dict[str, str] = {}
    for url in api.sitemap_urls():
        out.update(api.parse_sitemap(api.get(url, timeout=300).decode("utf-8", "replace")))
        api.pause()
    return out


def gaps(db: dict, in_map: dict[str, str]) -> dict:
    active = {i for i, o in db.items() if o["status"] == "active"}
    only_map = sorted(set(in_map) - set(db))
    only_list = sorted(active - set(in_map))
    return {"sitemap": len(in_map), "only_sitemap": len(only_map), "only_list": len(only_list),
            "only_sitemap_ids": only_map[:300], "only_list_ids": only_list[:300]}


def revive_from_sitemap(db: dict, in_map: dict[str, str], day: str, limit: int = 300) -> int:
    """Ausgelistete Artikel, die noch in der Sitemap stehen: Produktseite fragen; mit Preis wieder aktiv (mit Vermerk)."""
    n = 0
    for i in [i for i, o in db.items() if o["status"] == "gone" and i in in_map][:limit]:
        try:
            price = pruef.live_price(i)
        except api.Blocked:
            break
        except Exception:
            continue
        if price is not None:
            o = db[i]
            o["status"], o["missing"], o["last_seen"] = "active", 0, day
            o["log"].append([day, "back"])
            if price >= 0 and o["price"] != float(price):
                o["ph"].append([day, float(price)])
                o["price"] = float(price)
            n += 1
        api.pause()
    return n


def fill(db: dict, ids: list[str], in_map: dict[str, str], day: str, limit: int, workers: int = 3) -> int:
    """Luecken-Artikel (nur in der Sitemap) ueber ihre Produkt-JSON nachladen (Einzelartikel und Sets).
    Artikel ohne Treffer werden als "stub" vermerkt, damit sie nicht jeden Tag neu versucht werden."""
    todo = [i for i in ids if i not in db][:limit]
    results: dict[str, dict | None] = {}
    blocked = threading.Event()

    def one(art: str) -> None:
        if blocked.is_set():
            return
        try:
            results[art] = api.fetch_product_json(art)
        except api.Blocked:
            blocked.set()
        except Exception:
            results[art] = None
        api.pause()

    with ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        list(ex.map(one, todo))
    if blocked.is_set() and not results:
        raise api.Blocked("Produkt-JSON gesperrt")
    done = 0
    for art in todo:
        if art not in results:
            continue
        slug = in_map.get(art, "")
        p = results[art] or {}
        pip = str(p.get("pipUrl") or "")
        rec = {"id": art, "no": art.lstrip("s"), "type": "SPR" if art.startswith("s") else "ART",
               "name": p.get("name") or slug.rsplit("-", 1)[0].replace("-", " ").upper(), "kind": p.get("typeName", ""), "measure": "",
               "slug": pip[len(model.P_PREFIX):].rstrip("/") if pip.startswith(model.P_PREFIX) else slug, "cat": "",
               "img": (p.get("mainImage") or {}).get("url", "").replace(model.IMG_PREFIX, ""), "price": p.get("priceNumeral"), "prev": None,
               "vfrom": "", "vto": "", "tag": "", "last": 0, "online": 0, "col": "", "ctx": "", "rating": 0, "rcount": 0}
        if rec["price"] is None:
            db[art] = {**rec, "price": 0.0, "first_seen": day, "last_seen": day, "status": "stub", "missing": 0, "ph": [], "log": []}
        else:
            model.merge(db, [rec], day, complete=False)
            db[art]["status"] = "active"
        done += 1
    return done


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="nur die ersten N Kategorien (Probelauf)")
    ap.add_argument("--sitemap", action="store_true", help="Luecken gegen die Produkt-Sitemaps ermitteln")
    ap.add_argument("--fill", type=int, default=0, help="so viele Luecken-Artikel nachladen")
    ap.add_argument("--viele-auslisten", action="store_true", help="angehaltene, ungewoehnlich viele Auslistungen freigeben")
    ap.add_argument("--workers", type=int, default=3)
    a = ap.parse_args(argv)
    t0, ts = time.time(), now()
    day = ts[:10]
    db = store.load_db()
    before = len(db)
    meta = store.read_bin("meta.bin", {}) or {}
    keys = api.category_ids()
    if a.limit:
        keys = keys[: a.limit]
    print(f"[katalog] {len(keys)} Kategorien, bisher {before} Artikel")
    world: dict[str, str] = {}
    items, failed, blocked = collect(keys, a.workers, world)
    # nur Artikel zaehlen, die je in den Kategorielisten standen; nachgeladene Sets/Einzelartikel ohne Kategorie nicht
    active_before = sum(1 for o in db.values() if o["status"] == "active" and o.get("cat"))
    uniq = {i["id"] for i in items}
    complete = (not failed and not a.limit and not blocked and (active_before == 0 or len(uniq) >= MIN_SHARE * active_before))
    kept, hold, stopped = [], set(), []
    if complete:                                    # Gegenprobe: vor dem Auslisten Produkt-JSON, Suche und Produktseite fragen
        risk, checked = pruef.at_risk(db, uniq), []
        try:
            kept = pruef.verify_before_gone(db, items, uniq, checked=checked)
            if kept:
                print(f"[katalog] {len(kept)} Artikel fehlten in den Listen, gibt es laut Produktseite aber noch")
        except Exception as ex:
            print(f"[katalog] Gegenprobe fehlgeschlagen: {ex}")
        hold = set(risk) - set(checked)             # ohne Gegenprobe in diesem Lauf: nicht auslisten
        stopped = [] if a.viele_auslisten else pruef.suspicious_gone(risk, checked, kept)
        if stopped:                                 # ungewoehnlich viele auf einmal: erst ansehen, dann (von Hand) freigeben
            hold |= set(stopped)
            print(f"[katalog] {len(stopped)} Auslistungen auf einmal - angehalten")
    stats = model.merge(db, items, day, complete, only_listed=True, hold=hold)
    revived = [] if blocked or a.limit else pruef.revive(db, day, workers=a.workers)
    if revived:
        stats["back"] += len(revived)
        print(f"[katalog] {len(revived)} ausgelistete Artikel gibt es bei IKEA noch: wieder aktiv")
    pages = None
    if not blocked and not a.limit:
        try:
            pages = sitemap_ids()
            pages = pages if len(pages) >= SITEMAP_MIN else None
        except Exception as ex:
            print(f"[katalog] Seitenverzeichnis nicht lesbar ({ex}): Reihenfolge ohne Vorrang")
    rest = {} if blocked or a.limit else pruef.check_rest(db, day, workers=a.workers, pages=pages, limit=-1 if a.viele_auslisten else pruef.GONE_MAX)
    if rest:
        stats["gone"] += len(rest["gone"])
        stats["price_change"] += rest["prices"]
        stopped = stopped + rest.pop("stopped")
        print(f"[katalog] Ohne Kategorie: {rest['n']} geprueft, {len(rest['miss'])} nicht gefunden, {len(rest['gone'])} ausgelistet, {rest['prices']} Preise berichtigt")
    if len(db) < before:
        raise SystemExit(f"Abbruch: Bestand waere von {before} auf {len(db)} geschrumpft.")
    gap = meta.get("gaps")
    in_map = None
    if a.sitemap and not blocked:
        in_map = sitemap_ids()
        if len(in_map) < SITEMAP_MIN:               # Sitemap unvollstaendig gelesen: nicht fuer Luecken und Anlernphase verwenden
            print(f"[katalog] Sitemap nur {len(in_map)} Eintraege gelesen – wird nicht verwendet")
            in_map = None
        else:
            back = revive_from_sitemap(db, in_map, day)
            if back:
                print(f"[katalog] {back} ausgelistete Artikel stehen in der Sitemap und haben laut Produktseite einen Preis: wieder aktiv")
    if a.sitemap and in_map is not None:
        store.write_bin("gaps.bin", {"day": day, "map": {i: u for i, u in in_map.items() if i not in db}})   # alle Luecken, fuer die taeglichen Nachlade-Laeufe
    elif a.fill and not blocked:
        saved = store.read_bin("gaps.bin", {}) or {}
        in_map = saved.get("map") or None
    if in_map is not None:
        real = {k: v for k, v in (meta.get("gaps") or {}).items() if k in ("sitemap", "only_list", "only_list_ids")} if not a.sitemap else {}   # gespeicherte Lueckenliste ist nicht die ganze Sitemap
        gap = {**gaps(db, in_map), **real, "day": day}
        if a.fill:
            todo = [i for i in sorted(in_map, key=lambda x: (x.startswith("s"), x)) if i not in db]
            try:
                gap["filled"] = fill(db, todo, in_map, day, a.fill, a.workers)
            except api.Blocked as ex:
                print(f"[katalog] Nachladen gesperrt: {ex}")
            gap = {**gaps(db, in_map), **real, "day": day, "filled": gap.get("filled", 0)}
    if not blocked and not a.limit:                 # Fehlende Farben, Größen und Artikel mit deutscher Produktseite nachholen
        try:
            first = not meta.get("nachgeholt_seit")
            got = nachholen.run(db, day, store.read_bin("hier.bin", {}) or {}, first, meta.get("baseline_until"))
            if not got["blocked"]:
                meta["nachgeholt_seit"] = meta.get("nachgeholt_seit") or day
            print(f"[katalog] Nachgeholt: {len(got['found'])} Artikel aus {got['asked']} offenen Nummern")
        except Exception as ex:
            print(f"[katalog] Nachholen fehlgeschlagen: {ex}")
    for i, g in {**pruef.WORLD, **world}.items():   # weltweite Nummern, auch der Varianten, die in keiner Liste vorn stehen
        if i in db:
            db[i]["glob"] = g
    print(f"[katalog] Weltweite Nummern: {sum(1 for o in db.values() if o.get('glob'))} bekannt, {sum(1 for i, o in db.items() if o.get('glob') and o['glob'] != i)} weichen von der deutschen ab")
    version = store.save_db(db)
    if not blocked:                                 # Prüfung: Tagesabdruck, Stichprobe, Fotos sichern
        try:
            pruef.write_snapshot(db, day)
            n, bad = pruef.sample_check(db)
            gis = sorted(i for i, o in db.items() if o["status"] == "gone" and in_map and i in in_map) if a.sitemap else []
            pruef.log_run(day, n, bad, kept, gis, stopped=stopped, revived=revived, rest=rest)
            text = pruef.alarm(n, bad, stopped, revived)
            if text:
                from tracker import problem
                problem.report(text)
            print(f"[katalog] Stichprobe: {n} geprüft, {len(bad)} Abweichungen; ausgelistet aber in der Sitemap: {len(gis)}")
        except Exception as ex:
            print(f"[katalog] Prüfung fehlgeschlagen: {ex}")
        try:
            from . import koll
            koll.run(day)
        except Exception as ex:
            print(f"[katalog] Kollektionen fehlgeschlagen: {ex}")
        try:
            fotos.run(db, day)
        except Exception as ex:
            print(f"[katalog] Fotos sichern fehlgeschlagen: {ex}")
    run = {"ts": ts, "categories": len(keys), "failed": len(failed), "seen": len(uniq), "complete": int(complete),
           "total": len(db), "active": sum(1 for o in db.values() if o["status"] == "active"), **stats,
           "duration_s": round(time.time() - t0, 1)}
    runs = (meta.get("runs") or []) + [run]
    # Ende der Anlernphase: erster Tag, an dem keine Sitemap-Luecke mehr offen ist. Alles bis dahin gilt als Startbestand.
    baseline = meta.get("baseline_until") or (day if gap and gap.get("only_sitemap", 1) == 0 and complete else None)
    store.write_bin("meta.bin", {"updated": ts, "items_version": version, "last_run": run, "runs": runs, "gaps": gap, "schema": 1,
                                 **({"baseline_until": baseline} if baseline else {}),
                                 **({"nachgeholt_seit": meta["nachgeholt_seit"]} if meta.get("nachgeholt_seit") else {})})
    print(f"[katalog] fertig: {run}")
    if items and not blocked:                       # Folgen: neue, ausgelistete, im Preis geaenderte Artikel melden
        try:
            from tracker import subs
            subs.notify_catalog(db, day, baseline)
        except Exception as ex:
            print(f"[katalog] Folgen-Meldungen fehlgeschlagen: {ex}")
    return 2 if blocked and not items else 0


if __name__ == "__main__":
    sys.exit(main())

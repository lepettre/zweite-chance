"""Fotos sichern, bevor IKEA sie entfernt: kleine WebP-Bilder (320 px, ~15 KB) für Artikel mit „letzte Chance“,
ausgelistete und gemerkte Artikel; gemerkte zusätzlich groß (800 px).

  k/img-JJJJ-MM.bin  {Bildschlüssel: base64-WebP, Bildschlüssel + "@l": groß}  (verschlüsselt, Monatspakete)
  k/img-index.bin    {Bildschlüssel: [Monat, groß 0/1]}
Bildschlüssel = Feld "img" des Artikels (Pfad unter .../images/products/). Die App zeigt das gesicherte Bild nur,
wenn das IKEA-Bild nicht mehr lädt. Nichts wird gelöscht.
"""
from __future__ import annotations

import base64
import io

from . import api, model, store

LIMIT = 400


def favorites() -> set[str]:
    try:
        from tracker import watch
        rules, _, _ = watch.load_watchlist()
    except Exception as ex:
        print(f"[fotos] Merkliste nicht lesbar: {ex}")
        return set()
    out = set()
    for r in rules:
        arts = r.get("article_numbers") or []
        if len(arts) == 1 and not r.get("keywords") and not r.get("stores") and not r.get("ui"):
            out.add(str(arts[0]).replace(".", ""))
    return out


def webp(raw: bytes, size: int) -> bytes:
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    im.thumbnail((size, size))
    out = io.BytesIO()
    im.save(out, "WEBP", quality=70, method=6)
    return out.getvalue()


def candidates(db: dict, index: dict, favs: set[str]) -> list[tuple[str, bool]]:
    """(Bildschlüssel, groß?) – erst gemerkte, dann letzte Chance, dann ausgelistete."""
    out, seen = [], set()
    for prio in (0, 1, 2):
        for o in db.values():
            key = o.get("img")
            if not key or o.get("status") == "stub" or key in seen:
                continue
            fav = o.get("no") in favs
            if (prio == 0 and fav) or (prio == 1 and o.get("last") and o.get("status") == "active") or (prio == 2 and o.get("status") == "gone"):
                have = index.get(key)
                if not have or (fav and not have[1]):
                    out.append((key, fav))
                    seen.add(key)
    return out


def run(db: dict, day: str, limit: int = LIMIT, fetch=None) -> int:
    fetch = fetch or (lambda key, size: api.get(f"{model.IMG_PREFIX}{key}?f={size}", retries=1, timeout=40))
    index = store.read_bin("img-index.bin", {}) or {}
    todo = candidates(db, index, favorites())[:limit]
    if not todo:
        return 0
    month = day[:7]
    pack = store.read_bin(f"img-{month}.bin", {}) or {}
    done = 0
    for key, big in todo:
        try:
            pack[key] = base64.b64encode(webp(fetch(key, "s"), 320)).decode()
            if big:
                pack[key + "@l"] = base64.b64encode(webp(fetch(key, "xl"), 800)).decode()
            index[key] = [month, 1 if big else 0]
            done += 1
        except api.Blocked:
            break
        except Exception as ex:
            print(f"[fotos] {key}: {ex}")
        api.pause()
    store.write_bin(f"img-{month}.bin", pack)
    store.write_bin("img-index.bin", index)
    print(f"[fotos] {done} Bilder gesichert ({len(todo)} fällig)")
    return done

"""Kollektionen aus IKEAs eigener Übersicht (Sitemap collection-de-DE): welche Artikel gehören zu welcher Kollektion.

k/coll.bin = {"updated", "colls": {Schlüssel: {"name", "url", "first", "last", "n": {Tag: Artikelzahl},
              "items": {Artikel-ID: [erster Tag, letzter Tag]}}}}
Nichts wird gelöscht: verschwundene Kollektionen und Artikel behalten ihr letztes Datum.
"""
from __future__ import annotations

import re

from . import api, model, store

SITEMAP = "https://www.ikea.com/sitemaps/collection-de-DE_1.xml"


def collection_pages() -> list[tuple[str, str]]:
    """-> [(Schlüssel, URL)] aus der Kollektions-Sitemap."""
    text = api.get(SITEMAP, timeout=120).decode("utf-8", "replace")
    return sorted({(m.group(2), m.group(1)) for m in re.finditer(r"<loc>(https://www\.ikea\.com/de/de/cat/[^<]*?-([0-9a-z]+)/)</loc>", text)})


def run(day: str) -> int:
    data = store.read_bin("coll.bin", {}) or {}
    colls = data.setdefault("colls", {})
    pages = collection_pages()
    done = 0
    for key, url in pages:
        if key == "collections":                       # Übersichtsseite aller Kollektionen, keine eigene Kollektion
            continue
        try:
            page = api.fetch_category(key)
        except api.Blocked:
            break
        except FileNotFoundError:
            continue
        except Exception as ex:
            print(f"[koll] {key}: {ex}")
            continue
        ids = sorted({x["id"] for x in (model.parse_item(i) for i in page.get("productWindow") or []) if x})
        name = ((page.get("category") or {}).get("name") or "").strip()
        c = colls.setdefault(key, {"name": name, "url": url, "first": day, "items": {}, "n": {}})
        c.update({"name": name or c.get("name", ""), "url": url, "last": day})
        c["n"][day] = len(ids)
        for i in ids:
            it = c["items"].setdefault(i, [day, day])
            it[1] = day
        done += 1
        api.pause()
    data["updated"] = day
    if done:
        store.write_bin("coll.bin", data)
    print(f"[koll] {done} von {len(pages)} Kollektionsseiten gelesen")
    return done

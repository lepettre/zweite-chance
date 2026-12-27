"""Laendervergleich: dieselben IKEA-Listen in anderen Laendern, woechentlich je Land.

Je Land eine eigene Datei k/intl-<land>.bin (gleiches Format wie das deutsche Sortiment, mit Preisverlauf,
nichts wird geloescht). Daraus entsteht k/intl.bin: Preis je Land fuer jeden Artikel plus Wechselkurse,
klein genug fuer die Web-App.

  python -m katalog.laender                  # faellige Laender (aelter als 6 Tage), in Prioritaetsreihenfolge
  python -m katalog.laender --only dk,pl     # nur diese
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import threading
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from . import api, arten, hier, model, store

# Reihenfolge = Prioritaet: erst Nachbarn mit eigenem Profil, dann uebriges Europa, dann grosse Maerkte
COUNTRIES = [
    ("dk", "da"), ("pl", "pl"), ("se", "sv"), ("fi", "fi"), ("nl", "nl"),
    ("at", "de"), ("be", "nl"), ("fr", "fr"), ("ch", "de"), ("it", "it"), ("es", "es"), ("no", "no"), ("pt", "pt"),
    ("cz", "cs"), ("sk", "sk"), ("hu", "hu"), ("ro", "ro"), ("hr", "hr"), ("si", "sl"), ("rs", "sr"),
    ("ee", "et"), ("lv", "lv"), ("lt", "lt"), ("ie", "en"), ("gb", "en"),
    ("us", "en"), ("jp", "ja"), ("kr", "ko"), ("au", "en"), ("ca", "en"), ("in", "en"), ("mx", "es"),
    ("sa", "en"), ("ae", "en"), ("il", "he"), ("th", "th"), ("sg", "en"), ("my", "en"), ("ph", "en"),
    ("nz", "en"), ("cl", "es"), ("co", "es"),
]
ECB = "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml"
FILL = 900            # höchstens so viele Einzelabfragen je Land und Lauf für Artikel, die in keiner Liste stehen
PAGES_MIN = 3000      # weniger Artikel im Seitenverzeichnis -> Lesefehler, nicht verwenden
DUE_DAYS = 0.8        # ein Land ist fällig, wenn seine letzte Messung älter als ~19 Stunden ist (zwei Läufe am Tag -> je Land täglich)


def now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def category_ids(cc: str, lang: str) -> list[str]:
    index = api.get(f"{api.BASE}/sitemaps/sitemap.xml").decode("utf-8", "replace")
    maps = sorted(set(re.findall(rf"<loc>(https://www\.ikea\.com/sitemaps/cat-{lang}-{cc.upper()}_\d+\.xml)</loc>", index)))
    ids: list[str] = []
    for m in maps:
        text = api.get(m, timeout=120).decode("utf-8", "replace")
        ids += re.findall(rf"/{cc}/{lang}/cat/[^<]*?-([0-9a-z]+)/</loc>", text)
        api.pause()
    return sorted(set(ids))


def page_ids(cc: str, lang: str) -> set[str]:
    """Alle Produktseiten des Landes laut IKEAs Seitenverzeichnis (örtliche Nummern, Sets mit s)."""
    index = api.get(f"{api.BASE}/sitemaps/sitemap.xml").decode("utf-8", "replace")
    maps = sorted(set(re.findall(rf"<loc>(https://www\.ikea\.com/sitemaps/prod-{lang}-{cc.upper()}_\d+\.xml)</loc>", index)))
    out: set[str] = set()
    for m in maps:
        out |= set(re.findall(rf"/{cc}/{lang}/p/[^<]*?-(s?\d{{8}})/?</loc>", api.get(m, timeout=120).decode("utf-8", "replace")))
        api.pause()
    return out


def fetch_number(cc: str, lang: str, local: str) -> list[dict]:
    """IKEAs Suche nach einer Nummer: der Treffer samt allen Farben und Größen, leer = die Suche kennt sie nicht."""
    d = api.get_json(f"https://sik.search.blue.cdtapps.com/{cc}/{lang}/search-result-page?types=PRODUCT&size=5&q={local.lstrip('s')}", retries=1, timeout=30)
    main = ((d.get("searchResultPage") or {}).get("products") or {}).get("main")
    if not isinstance(main, dict) or not isinstance(main.get("items"), list):
        raise RuntimeError("Suche: unerwartete Antwort")
    for it in main["items"]:
        got = with_variants(it.get("product") or {}, cc, lang)
        if any(local_id(x) == local for x in got):
            return got
    return []


def fetch_category(cc: str, lang: str, key: str) -> dict:
    return api.get_json(f"https://sik.search.blue.cdtapps.com/{cc}/{lang}/product-list-page?category={key}&size=1000")["productListPage"]


def parse(it: dict, cc: str, lang: str) -> dict | None:
    r = model.parse_item(it)
    if not r:
        return None
    pip, img = str(it.get("pipUrl") or ""), str(it.get("mainImageUrl") or "")
    r["slug"] = pip                                   # volle Adresse im jeweiligen Land
    r["img"] = img.split("?")[0]
    r["cur"] = (it.get("salesPrice") or {}).get("currencyCode", "")
    # Manche Länder (z. B. Philippinen, Malaysia) haben eigene örtliche Nummern; verglichen wird über IKEAs weltweite Nummer
    g = str(it.get("itemNoGlobal") or "")
    if g.isdigit() and g != r["no"]:
        r["_lid"], r["no"] = r["id"], g
        r["id"] = model.item_id(g, it.get("itemType", "ART"))
    r["glob"] = ""                                    # hier ist die Kennung selbst schon die weltweite Nummer
    return r


def local_id(r: dict) -> str:
    """Örtliche Nummer: IKEAs Adresse endet darauf"""
    m = re.search(r"-(s?\d{8})/?$", r.get("slug") or "")
    return m.group(1) if m else r.get("_lid") or r.get("id") or ""


def with_variants(it: dict, cc: str, lang: str) -> list[dict]:
    """IKEAs Listen zeigen je Produkt nur EINE Farbe oder Größe; die übrigen stehen vollständig (Preis, Bild, Adresse) unter
    gprDescription.variants. Kategorie und Bereich nennt IKEA nur beim gezeigten Artikel, sie gelten für das ganze Produkt."""
    first = parse(it, cc, lang) if it else None
    if not first:
        return []
    vs = (it.get("gprDescription") or {}).get("variants") or []
    # weltweite Nummern: In Asien, Australien und Amerika weichen die örtlichen ab, sonst fände der Vergleich die Geschwister nicht
    ids = [model.item_id(str(v.get("itemNoGlobal") or str(v.get("id") or "").lstrip("s")), v.get("itemType", "ART")) for v in [it, *vs]]
    first["vars"] = ",".join(i for i in ids[1:] if i)
    out = [first]
    for n, v in enumerate(vs, 1):
        r = parse({**v, "categoryPath": it.get("categoryPath"), "businessStructure": it.get("businessStructure"),
                   "colors": v.get("colors") or ([{"name": v["validDesignText"]}] if v.get("validDesignText") else []),
                   "gprDescription": {"numberOfVariants": len(vs), "variants": [{"id": i} for k, i in enumerate(ids) if i and k != n]}}, cc, lang)
        if r:
            out.append(r)
    return out


def fill_rest(cc: str, lang: str, db: dict, items: list[dict], day: str, limit: int = FILL, workers: int = 3, budget_s: float = 1e9) -> tuple[list[dict], int]:
    """Artikel mit Produktseite, die in keiner Liste stehen (auch nicht als Variante). Bekannte gelten durch ihre Seite als vorhanden;
    unbekannte, zuletzt fehlende und am längsten nicht geprüfte werden einzeln nachgeschlagen (höchstens limit je Lauf).
    Rückgabe: (weitere Artikel, noch nicht nachgeschlagene unbekannte)."""
    pages = {i for i in page_ids(cc, lang) if i[0] != "s"}
    if len(pages) < PAGES_MIN:
        raise RuntimeError(f"Seitenverzeichnis unvollständig ({len(pages)} Artikel)")
    seen = {local_id(r) for r in items}
    known = {local_id(o): o for o in db.values() if o["status"] != "moved"}
    rest = sorted(pages - seen)
    due = [i for i in rest if i not in known or known[i]["status"] != "active" or known[i].get("missing")]
    old = sorted((i for i in rest if i not in due), key=lambda i: (known[i].get("chk") or "", i))
    ask = (due + old[: max(50, limit // 6)])[:limit]
    out: dict[str, dict] = {}
    asked, failed, stop, lock, t0 = set(), set(), threading.Event(), threading.Lock(), time.time()

    def one(i: str) -> None:
        if stop.is_set() or i in out or time.time() - t0 > budget_s:
            return
        try:
            got = fetch_number(cc, lang, i)
        except api.Blocked:
            stop.set()
            return
        except Exception:
            with lock:
                failed.add(i)
            return
        with lock:
            asked.add(i)
            for r in got:
                if local_id(r) not in seen:
                    out.setdefault(local_id(r), {**r, "chk": day})
        api.pause()

    with ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        list(ex.map(one, ask))
    open_ = sum(1 for i in due if i not in known and i not in out and i not in asked)
    keep = [i for i in rest if i in known and i not in out and i not in asked and known[i]["status"] == "active" and not (known[i].get("missing") and i not in failed)]
    fields = [k for k in model.STR + model.NUM if k not in ("first_seen", "last_seen", "status", "ph", "log", "missing")]
    return list(out.values()) + [{k: known[i].get(k) for k in fields} for i in keep], open_


def migrate_ids(db: dict, items: list[dict], day: str) -> int:
    """Einträge, die bisher unter der örtlichen Nummer stehen, samt Preisverlauf unter die weltweite Nummer übernehmen.
    Der alte Eintrag bleibt erhalten und verweist im Protokoll auf den neuen."""
    n = 0
    for r in items:
        lid = r.get("_lid")
        if not lid or lid not in db or r["id"] in db or db[lid].get("status") == "moved":
            continue
        db[r["id"]] = {**db[lid], "id": r["id"], "no": r["no"], "log": list(db[lid].get("log") or []) + [[day, "von " + lid]]}
        db[lid]["status"] = "moved"
        db[lid].setdefault("log", []).append([day, "weiter unter " + r["id"]])
        n += 1
    return n


def measure_country(cc: str, lang: str, workers: int = 3, budget_s: float = 1e9) -> tuple[list[dict], int, bool]:
    keys = category_ids(cc, lang)
    items, others, failed, blocked, lock, t0 = [], [], [0], threading.Event(), threading.Lock(), time.time()

    def one(key: str) -> None:
        if blocked.is_set() or time.time() - t0 > budget_s:
            return
        try:
            page = fetch_category(cc, lang, key)
            got = [g for g in (with_variants(i, cc, lang) for i in page.get("productWindow") or []) if g]
            with lock:
                items.extend(g[0] for g in got)
                others.extend(r for g in got for r in g[1:])
        except api.Blocked:
            blocked.set()
        except FileNotFoundError:
            pass
        except Exception:
            with lock:
                failed[0] += 1
        api.pause()

    with ThreadPoolExecutor(max_workers=max(1, workers)) as ex:
        list(ex.map(one, keys))
    complete = not blocked.is_set() and failed[0] <= max(3, len(keys) // 50) and time.time() - t0 <= budget_s
    return items + others, len(keys), complete        # eigene Listeneinträge zuerst: sie sind am vollständigsten


def ecb_rates() -> dict[str, float]:
    """Euro-Referenzkurse der EZB: 1 EUR = x Waehrung."""
    xml = api.get(ECB, retries=2).decode("utf-8", "replace")
    rates = {c: float(r) for c, r in re.findall(r"currency='([A-Z]{3})' rate='([0-9.]+)'", xml)}
    rates.update(extra_rates(rates))
    return rates


# Waehrungen ohne EZB-Referenzkurs: 1 EUR = x Waehrung. Jeder Kurs wird auf Plausibilitaet geprueft und mit Quelle vermerkt.
PLAUS = {"SAR": (3.0, 6.0), "AED": (3.0, 6.0), "RSD": (90, 150), "CLP": (700, 1500), "COP": (3000, 7000)}


def extra_rates(ecb: dict) -> dict:
    out, src = {}, {}
    usd = ecb.get("USD")
    if usd:                                          # amtliche feste Bindung an den US-Dollar
        out["SAR"], src["SAR"] = round(usd * 3.75, 4), "feste Bindung 3,75 SAR je USD, EZB-Kurs EUR/USD"
        out["AED"], src["AED"] = round(usd * 3.6725, 4), "feste Bindung 3,6725 AED je USD, EZB-Kurs EUR/USD"
    def j(url):
        return json.loads(api.get(url, retries=1).decode("utf-8", "replace"))
    try:                                             # Kolumbien: amtlicher Tageskurs TRM (COP je USD), Superintendencia Financiera, datos.gov.co
        trm = float(j("https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC")[0]["valor"])
        if usd:
            out["COP"], src["COP"] = round(trm * usd, 2), "TRM (datos.gov.co) × EZB-Kurs EUR/USD"
    except Exception as ex:
        print(f"[laender] Kurs COP nicht abrufbar: {ex}")
    try:                                             # Chile: Dólar observado der Banco Central de Chile (über mindicador.cl)
        clp = float(j("https://mindicador.cl/api/dolar")["serie"][0]["valor"])
        if usd:
            out["CLP"], src["CLP"] = round(clp * usd, 2), "Dólar observado Banco Central de Chile (mindicador.cl) × EZB-Kurs EUR/USD"
    except Exception as ex:
        print(f"[laender] Kurs CLP nicht abrufbar: {ex}")
    try:                                             # Serbien: Mittelkurs EUR der Narodna banka Srbije (über kurs.resenje.org)
        out["RSD"], src["RSD"] = float(j("https://kurs.resenje.org/api/v1/currencies/eur/rates/today")["exchange_middle"]), "Mittelkurs Narodna banka Srbije (kurs.resenje.org)"
    except Exception as ex:
        print(f"[laender] Kurs RSD nicht abrufbar: {ex}")
    for c in list(out):
        lo, hi = PLAUS[c]
        if not lo <= out[c] <= hi:
            print(f"[laender] Kurs {c} = {out[c]} unplausibel, verworfen"); out.pop(c); src.pop(c, None)
    print(f"[laender] zusätzliche Kurse: {out}")
    return {**out, "_src": src} if out else {}


# Kaufkraft je Land (Weltbank): BIP je Einwohner in Kaufkraftparitaeten (internationale Dollar) und
# KKP-Umrechnungsfaktor (Landeswaehrung je internationalem Dollar), jeweils das juengste verfuegbare Jahr.
WB = "https://api.worldbank.org/v2/country/{cc}/indicator/{ind}?format=json&mrnev=1&per_page=200"
WB_IND = {"gdp": "NY.GDP.PCAP.PP.CD", "ppp": "PA.NUS.PPP"}


def worldbank(ccs: list[str], old: dict) -> dict:
    """{land: {gdp, ppp, y}}; was nicht abrufbar ist, bleibt auf dem letzten bekannten Stand."""
    out = {k: dict(v) for k, v in (old or {}).items()}
    for key, ind in WB_IND.items():
        try:
            d = json.loads(api.get(WB.format(cc=";".join(ccs), ind=ind), retries=1).decode("utf-8", "replace"))
            for r in d[1] or []:
                cc, v = (r.get("country", {}).get("id") or "").lower(), r.get("value")
                if cc in ccs and isinstance(v, (int, float)) and v > 0:
                    out.setdefault(cc, {})[key] = round(float(v), 4)
                    out[cc][key + "_y"] = str(r.get("date") or "")
        except Exception as ex:
            print(f"[laender] Weltbank {ind} nicht abrufbar ({ex}) - nutze die letzten bekannten Werte.")
    return out


def caught_up(o: dict) -> bool:
    """Beim Umstieg auf die vollständige Erfassung nachgeholt: gab es schon, war nur nicht erfasst"""
    return any(m == "nachgeholt" for _, m in (o.get("log") or []))


PHOTO = re.compile(r"_(pe\d+)_", re.I)


ENGLISH = ("gb", "ie", "us", "ca", "au", "nz", "sg", "in", "sa", "ae", "my", "ph")


def learn_english(dbs: dict) -> dict[str, dict[str, str]]:
    """Je Land: Bezeichnung dort -> englische Bezeichnung (häufigste Zuordnung, mindestens die Hälfte der Fälle)"""
    en: dict[str, str] = {}
    for c in ENGLISH:
        for i, o in (dbs.get(c) or {}).items():
            if o.get("kind"):
                en.setdefault(i, o["kind"].strip().lower())
    out = {}
    for c, db in dbs.items():
        m: dict[str, dict[str, int]] = {}
        for i, o in db.items():
            if o.get("kind") and i in en:
                k = m.setdefault(o["kind"].strip().lower(), {}); k[en[i]] = k.get(en[i], 0) + 1
        out[c] = {lk: max(v, key=v.get) for lk, v in m.items() if max(v.values()) * 2 >= sum(v.values())}
    return out


def latin(o: dict) -> str:
    return re.sub(r"[^a-zà-ÿ]+", "", (o.get("name") or "").lower())


def german_numbers(dbs: dict, de_db: dict) -> dict[str, list[str]]:
    """{weltweite Nummer: deutsche Artikel}, wo beide voneinander abweichen. Zuerst zählt, was IKEA Deutschland selbst nennt (glob).
    Ist das nicht bekannt, etwa weil der Artikel hier ausgelistet ist: Ein anderes Land führt die weltweite Nummer unter der deutschen
    als örtlicher Nummer. Das zählt nur bei gleichem Namen, wenn alle Länder dasselbe sagen und die weltweite Nummer hier kein eigener Artikel ist."""
    usable = lambda i: i in de_db and de_db[i].get("status") not in ("moved", "stub")
    out: dict[str, list[str]] = {}
    for i in sorted(de_db):
        g = de_db[i].get("glob")
        if g and g != i and usable(i):
            out.setdefault(g, []).append(i)
    said: dict[str, set[str]] = {}
    for db in dbs.values():
        for g, o in db.items():
            l = local_id(o)
            if l != g and o.get("status") in ("active", "gone") and usable(l) and not de_db[l].get("glob") and not usable(g) and latin(o) and latin(o) == latin(de_db[l]):
                said.setdefault(l, set()).add(g)
    for l in sorted(said):
        if len(said[l]) == 1:
            out.setdefault(next(iter(said[l])), []).append(l)
    return out


def same_article(german: dict[str, list[str]], dbs: dict, de_db: dict) -> dict[str, str]:
    """{weltweite Nummer: deutscher Artikel}, wenn es wirklich derselbe ist und Preise vergleichbar sind. IKEA gibt Bettwäsche
    in landesüblichen Größen (150x200 statt 140x200) dieselbe weltweite Nummer; deshalb muss auch das Maß übereinstimmen."""
    size = lambda o: re.findall(r"\d+(?:[.,]\d+)?", (o.get("measure") or "").replace(",", ".")) if "cm" in (o.get("measure") or "") else []
    out = {}
    for g, here in german.items():
        if g in de_db and de_db[g].get("status") not in ("moved", "stub"):
            continue
        there = [size(db[g]) for db in dbs.values() if g in db and size(db[g])]
        fit = [i for i in here if size(de_db[i]) and size(de_db[i]) in there]
        if len(fit) == 1:
            out[g] = fit[0]
    return out


def same_product(dbs: dict, de_db: dict) -> dict[str, str]:
    """Welche Artikelnummern sind dasselbe Produkt? Drei Belege von IKEA, sonst nichts:
    0. dieselbe weltweite Nummer (german_numbers);
    1. die Variantenliste (Farben und Größen) irgendeines Landes, bei gleichem Namen;
    2. dasselbe Produktfoto (gleiche Fotonummer) bei gleichem Namen und gleicher Art. So finden sich Ausführungen mit anderer
       Nummer, etwa mit anderem Stecker. Das Foto allein reicht nicht: Bezüge für Sofa und Hocker zeigen oft dasselbe Bild.
    Gleicher Name allein reicht nie: SYMFONISK ist eine Serie, kein Produkt. {Nummer: Gruppe}"""
    up: dict[str, str] = {}

    def root(i: str) -> str:
        up.setdefault(i, i)
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    def usable(o: dict) -> bool:
        return o.get("status") not in ("moved", "stub")

    names, kinds, areas, photo = {}, {}, {}, {}
    for cc, db in {"de": de_db, **dbs}.items():
        world = {} if cc == "de" else {local_id(o): i for i, o in db.items() if usable(o)}
        for i, o in db.items():
            if not usable(o):
                continue
            n = latin(o)
            root(i)
            names.setdefault(i, set()).add(n)
            if o.get("kind"):
                kinds.setdefault(i, {})[cc] = o["kind"].strip().lower()
            if o.get("pa"):
                areas.setdefault(i, o["pa"])
            for v in filter(None, (o.get("vars") or "").split(",")):
                # Nummer im Land unbekannt: auch die deutsche nehmen (gleicher Name schützt vor zufällig gleichen örtlichen Nummern)
                g, src = (v, db) if v in db and usable(db[v]) else (world[v], db) if v in world else (v, de_db)
                if g and g in src and usable(src[g]) and latin(src[g]) == n:
                    up[root(g)] = root(i)
            m = PHOTO.search(o.get("img") or "")
            if m and i[:1] != "s":
                photo.setdefault(m.group(1).lower(), set()).add(i)

    for g, here in german_numbers(dbs, de_db).items():
        for i in here:
            if g in names and i in names:
                up[root(g)] = root(i)

    def alike(a: str, b: str) -> bool:
        both = kinds.get(a, {}).keys() & kinds.get(b, {}).keys()
        if not (names[a] & names[b]) - {""}:
            return False
        return any(kinds[a][c] == kinds[b][c] for c in both) if both else bool(areas.get(a)) and areas.get(a) == areas.get(b)

    for same in photo.values():
        clusters: list[list[str]] = []
        for i in sorted(same):
            own = next((c for c in clusters if all(alike(i, j) for j in c)), None)
            if own:
                up[root(i)] = root(own[0])
                own.append(i)
            else:
                clusters.append([i])
    return {i: root(i) for i in names}


def siblings_de(group: dict[str, str], de_db: dict, foreign, status: str = "active") -> dict[str, str]:
    """Artikel, die es hier nicht gibt, deren Produkt aber schon (status "gone": gab). {Artikel: deutscher Artikel}"""
    here: dict[str, str] = {}
    for i in sorted(de_db):
        if de_db[i].get("status") == status and i in group:
            here.setdefault(group[i], i)
    return {i: here[group[i]] for i in foreign if group.get(i) in here}


def running_out(dbs: dict, foreign) -> dict[str, list[str]]:
    """Länder, in denen IKEA den Artikel als letzte Chance oder auslaufend führt"""
    out: dict[str, list[str]] = {}
    for c, db in dbs.items():
        for i in foreign:
            o = db.get(i)
            if o and o["status"] == "active" and (o.get("last") or o.get("tag") == "DISCONTINUED_PRODUCT"):
                out.setdefault(i, []).append(c)
    return out


def start_day(db: dict) -> str:
    """Startbestand eines Landes: erste Messung oder, falls später, der Tag der Umstellung auf weltweite Artikelnummern.
    Das ist der Tag mit den meisten Umzügen. Einzelne spätere Umzüge zählen nicht: Der Eintrag behält sein erstes Datum,
    und sonst gälte alles, was bis dahin neu erschien, wieder als Startbestand."""
    if not db:
        return "9999"
    first = min((o.get("first_seen") or "9999") for o in db.values())
    moved = Counter(d for o in db.values() if o["status"] == "moved" for d, msg in (o.get("log") or []) if str(msg).startswith("weiter unter"))
    return max(first, max(moved, key=lambda d: (moved[d], d))) if moved else first


def known_products(db: dict, first_day: str) -> set[str]:
    """Artikel, deren Produkt es im Land schon beim Start gab. Bis zur vollständigen Erfassung zeigte die Liste nur eine Farbe oder
    Größe; tauschte IKEA sie aus, sah die andere wie neu aus. Neu ist nur, wovon kein Geschwister im Startbestand war."""
    world = {local_id(o): i for i, o in db.items() if o["status"] != "moved"}
    up = {i: i for i in db}

    def root(i: str) -> str:
        while up[i] != i:
            up[i] = up[up[i]]
            i = up[i]
        return i

    for i, o in db.items():
        if o["status"] == "moved":
            continue
        for v in (o.get("vars") or "").split(","):
            g = v if v in db and db[v]["status"] != "moved" else world.get(v)
            if g:
                up[root(g)] = root(i)
    base = {root(i) for i, o in db.items() if o["status"] != "moved" and (o.get("first_seen") or "") <= first_day}
    return {i for i in db if root(i) in base}


def build_matrix(index: dict, de_db: dict, found_here: dict | None = None) -> dict:
    """Preis je Land und Artikel (nur aktuelle Artikel) plus Angaben zu Artikeln, die es in Deutschland nicht gibt."""
    found_here = found_here if found_here is not None else store.read_bin(hier.FILE, {}) or {}
    countries = [c for c, _ in COUNTRIES if c in index.get("countries", {})]
    dbs = {c: model.unpack(store.read_bin(f"intl-{c}.bin")) for c in countries}
    ids = sorted({i for db in dbs.values() for i, o in db.items() if o["status"] == "active"})
    pos = {i: n for n, i in enumerate(ids)}
    prices = {}
    for c, db in dbs.items():
        col = [None] * len(ids)
        for i, o in db.items():
            if o["status"] == "active" and i in pos:
                col[pos[i]] = o["price"]
        prices[c] = col
    # IKEA-Oberkategorie (weltweit gleich) je Artikel: aus Deutschland, sonst aus dem ersten Land, das sie nennt
    hl, h = [""], []
    for i in ids:
        v = (de_db.get(i) or {}).get("hfb") or next((dbs[c][i].get("hfb") for c in countries if dbs[c].get(i, {}).get("hfb")), "")
        if v not in hl:
            hl.append(v)
        h.append(hl.index(v))
    # Art des Artikels auf Deutsch: aus Artikelnummern, die es im Land UND in Deutschland gibt, lernt jedes Land
    # "Art im Land -> Art in Deutschland" (haeufigste Zuordnung, mindestens die Haelfte der Faelle)
    kinds = {}
    for c, db in dbs.items():
        m: dict[str, dict[str, int]] = {}
        for i, o in db.items():
            d = de_db.get(i)
            if d and d.get("status") != "stub" and o.get("kind") and d.get("kind"):
                k = m.setdefault(o["kind"].strip().lower(), {}); k[d["kind"]] = k.get(d["kind"], 0) + 1
        kinds[c] = {lk: max(v, key=v.get) for lk, v in m.items() if max(v.values()) * 2 >= sum(v.values())}
    # Kategoriepfad auf Deutsch, ebenso gelernt: voller Pfad im Land -> deutscher Pfad; sonst Elternpfad -> deutsche Ober-/Unterkategorie
    cats, cats_up = {}, {}
    for c, db in dbs.items():
        m: dict[str, dict[str, int]] = {}; up: dict[str, dict[str, int]] = {}
        for i, o in db.items():
            d = de_db.get(i)
            if d and d.get("status") != "stub" and o.get("cat") and d.get("cat"):
                k = m.setdefault(o["cat"], {}); k[d["cat"]] = k.get(d["cat"], 0) + 1
                par, dp = " › ".join(o["cat"].split(" › ")[:-1]), " › ".join(d["cat"].split(" › ")[:2])
                if par:
                    k = up.setdefault(par, {}); k[dp] = k.get(dp, 0) + 1
        pick = lambda mm: {lk: max(v, key=v.get) for lk, v in mm.items() if max(v.values()) * 2 >= sum(v.values())}
        cats[c], cats_up[c] = pick(m), pick(up)
    def de_cat(i: str) -> str:
        for c in countries:
            o = dbs[c].get(i)
            if o and o.get("cat"):
                t = cats[c].get(o["cat"]) or cats_up[c].get(" › ".join(o["cat"].split(" › ")[:-1]))
                if t:
                    return t
        return ""
    def translated(i: str) -> str:
        """Kein deutsches Gegenstück: feste Übersetzung (arten.txt), direkt oder über die englische Bezeichnung derselben Nummer"""
        for c in ENGLISH + tuple(countries):
            t = arten.german(((dbs.get(c) or {}).get(i) or {}).get("kind") or "")
            if t:
                return t
        for c in countries:                                    # örtliche Bezeichnung -> englische, gelernt aus gemeinsamen Nummern
            t = arten.german(english[c].get(((dbs[c].get(i) or {}).get("kind") or "").strip().lower(), ""))
            if t:
                return t
        return ""

    def de_kind(i: str) -> str:
        for c in countries:
            o = dbs[c].get(i)
            if o and o.get("kind"):
                t = kinds[c].get(o["kind"].strip().lower())
                if t:
                    return t
        return translated(i)
    english = learn_english(dbs)
    group = same_product(dbs, de_db)
    foreign, nw = {}, {}
    # Angaben bevorzugt aus deutschsprachigen Laendern (Art des Artikels auf Deutsch), dann englischsprachigen
    pref = [c for c in ("at", "ch", "ie", "gb", "us", "ca", "au", "nz", "sg") if c in countries] + [c for c in countries if c not in ("at", "ch", "ie", "gb", "us", "ca", "au", "nz", "sg")]
    for i in ids:
        if i in de_db and de_db[i].get("status") != "stub":
            continue
        for c in pref:
            o = dbs[c].get(i)
            if o and o["status"] == "active":
                # [Name, Art, Bild, Land, Link, Kategorie im Land, IKEA-Oberkategorie (weltweit), IKEA-Produktbereich (weltweit)]
                # ..., Art auf Deutsch, Kategoriepfad auf Deutsch (beide gelernt aus gemeinsamen Artikelnummern, leer wenn unbekannt)
                foreign[i] = [o.get("name", ""), o.get("kind", ""), o.get("img", ""), c, o.get("slug", ""), o.get("cat", ""), o.get("hfb", ""), o.get("pa", ""), de_kind(i), de_cat(i)]
                break
        if not (i in de_db and de_db[i].get("status") == "active"):
            # neu angekündigt: in anderen Ländern von IKEA als neu markiert, in Deutschland (noch) nicht im Sortiment
            new_in = {c: dbs[c][i].get("first_seen", "") for c in countries if dbs[c].get(i, {}).get("status") == "active" and dbs[c][i].get("tag") == "NEW_PRODUCT"}
            if new_in:
                nw[i] = new_in
    # Erstes Erscheinen je Land: nur Artikel, die NACH der ersten Messung des Landes auftauchten (der Startbestand zählt nicht)
    # Solange ein Land nicht vollständig erfasst war, tauchte dort auch Altes erst später auf (HAVSTA in Chile): dann zählt nur, was IKEA irgendwo selbst als neu kennzeichnet
    marked = {i for db in [de_db, *dbs.values()] for i, o in db.items() if o.get("tag") == "NEW_PRODUCT"}
    fs, pre = {}, {}
    for c, db in dbs.items():
        first_day = start_day(db)
        full = index["countries"][c].get("full") or "9999"
        known = known_products(db, first_day)
        for i, o in db.items():
            if o["status"] != "active":
                continue
            if (o.get("first_seen") or "") > first_day and not caught_up(o) and (o["first_seen"] > full or (i in marked and i not in known)):
                fs.setdefault(i, {})[c] = o["first_seen"]
            if not o.get("online"):
                pre.setdefault(i, []).append(c)              # gelistet, aber online (noch) nicht bestellbar
    # Weltweit neu nur, was vorher nirgends bekannt war: nicht im Startbestand irgendeines Landes und nicht schon vorher in Deutschland
    old = set()
    for c, db in dbs.items():
        first_day = start_day(db)
        old.update(i for i, o in db.items() if (o.get("first_seen") or "") <= first_day or caught_up(o))
    de_base = (store.read_bin("meta.bin", {}) or {}).get("baseline_until") or "9999"
    old.update(i for i, o in de_db.items() if o.get("status") != "stub" and (o.get("first_seen") or "") <= de_base)
    fs = {i: m for i, m in fs.items() if i not in old}
    sd = siblings_de(group, de_db, foreign)
    past = [i for i in group if i not in pos and (i not in de_db or de_db[i].get("status") == "stub")]      # heute nirgends mehr: für build_history
    mate = {**siblings_de(group, de_db, past, "gone"), **siblings_de(group, de_db, past)}
    return {"_past": {i: [de_kind(i) or de_db.get(mate.get(i), {}).get("kind", ""), de_cat(i) or de_db.get(mate.get(i), {}).get("cat", ""), mate.get(i, "")] for i in past},
            "wd": {i: v for i, v in siblings_de(group, de_db, foreign, "gone").items() if i not in sd},
            "updated": now(), "countries": [{"cc": c, **index["countries"][c]} for c in countries], "rates": index.get("rates", {}),
            "ids": ids, "p": prices, "x": foreign, "sd": sd, "gl": same_article(german_numbers(dbs, de_db), dbs, de_db), "pg": {i: group[i] for i in foreign if group.get(i, i) != i}, "la": running_out(dbs, foreign),
            "wg": {i: n for i in foreign for n in [sum(1 for db in dbs.values() if db.get(i, {}).get("status") == "gone")] if n}, "nw": nw, "fs": fs, "hi": {i: v[1] for i, v in found_here.items() if v[1] and i in foreign}, "pre": pre, "hl": hl, "h": h, "wb": index.get("wb", {})}


def build_history(index: dict, de_db: dict, past: dict | None = None) -> dict:
    """Weltweiter Verlauf für die Time Machine, klein genug für die App.
    ev: je Land [Tag-Nr., Artikel, Art, Preis vorher, Preis nachher]; Art 0 neu, 1 weg, 2 wieder da, 3 Preis.
    fr: je Land {Artikel: [zuletzt gesehen, letzter Preis]} für dort nicht mehr geführte Artikel.
    x:  Angaben zu Artikeln, die es heute nirgends mehr gibt und unter dieser Nummer in Deutschland nie gab.
    wd: {Artikel daraus: deutscher Artikel desselben Produkts}, auch wenn er hier ausgelistet ist.
    lo: je Land {Artikel: örtliche Nummer}, wo sie von der weltweiten abweicht (für den Link dorthin).
    Zu- und Abgänge zählen erst nach dem Tag der vollständigen Erfassung (full); davor fehlte ein Teil der Farben und Größen."""
    days, dn, ev, fr, lo, x, last = [], {}, {}, {}, {}, {}, {}
    active: set[str] = set()

    def day(d: str) -> int:
        if d not in dn:
            dn[d] = len(days)
            days.append(d)
        return dn[d]

    for c, _ in COUNTRIES:
        info = index.get("countries", {}).get(c)
        if not info:
            continue
        full, rows, gone, local = info.get("full") or "9999", [], {}, {}
        for i, o in model.unpack(store.read_bin(f"intl-{c}.bin")).items():
            if o["status"] not in ("active", "gone"):
                continue
            if o["status"] == "active":
                active.add(i)
            if local_id(o) != i:
                local[i] = local_id(o)
            if (o.get("first_seen") or "") > full:
                rows.append([day(o["first_seen"]), i, 0, None, o["ph"][0][1]])
            for (_, a), (d, b) in zip(o["ph"], o["ph"][1:]):
                if a != b:
                    rows.append([day(d), i, 3, a, b])
            for d, msg in o.get("log") or []:
                if msg in ("gone", "back") and d > full:
                    rows.append([day(d), i, 1 if msg == "gone" else 2, o["price"], o["price"]])
            if o["status"] == "gone" and full != "9999":
                gone[i] = [o.get("last_seen", ""), o["price"]]
                if o.get("last_seen", "") >= last.get(i, ("",))[0]:
                    last[i] = (o.get("last_seen", ""), [o.get("name", ""), o.get("kind", ""), o.get("img", ""), c, o.get("slug", ""), o.get("cat", ""), o.get("hfb", ""), o.get("pa", ""), "", ""])
        ev[c], fr[c], lo[c] = sorted(rows, key=lambda r: (days[r[0]], r[1])), gone, local
    for i, (_, v) in last.items():
        if i not in active and (i not in de_db or de_db[i].get("status") == "stub"):
            x[i] = v[:8] + ((past or {}).get(i) or ["", ""])[:2]
    return {"updated": now(), "days": days, "ev": ev, "fr": fr, "x": x, "lo": lo, "wd": {i: past[i][2] for i in x if past and past.get(i, ["", "", ""])[2]}}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="Laenderkuerzel, kommagetrennt")
    ap.add_argument("--budget-min", type=int, default=100)
    ap.add_argument("--workers", type=int, default=4)
    a = ap.parse_args(argv)
    t0 = time.time()
    index = store.read_bin("intl-index.bin", {}) or {}
    index.setdefault("countries", {})
    try:
        rates = ecb_rates()
        if rates:
            index["rates"] = {**rates, "_day": now()[:10]}
    except Exception as ex:
        print(f"[laender] Wechselkurse nicht abrufbar ({ex}) - nutze die letzten bekannten.")
    index["wb"] = worldbank(["de"] + [c for c, _ in COUNTRIES], index.get("wb", {}))
    print(f"[laender] Kaufkraft (Weltbank): {len([c for c, v in index['wb'].items() if v.get('gdp') and v.get('ppp')])} Länder vollständig")
    want = [x.strip() for x in a.only.split(",") if x.strip()]
    cutoff = (datetime.now(timezone.utc) - timedelta(days=DUE_DAYS)).isoformat()
    todo = [(c, l) for c, l in COUNTRIES if (c in want if want else (index["countries"].get(c, {}).get("updated", "") < cutoff))]
    todo.sort(key=lambda x: index["countries"].get(x[0], {}).get("updated", ""))   # am längsten nicht gemessene zuerst
    done = []
    for cc, lang in todo:
        left = a.budget_min * 60 - (time.time() - t0)
        if left < 300:
            break
        try:
            items, n_keys, complete = measure_country(cc, lang, a.workers, left - 60)
        except api.Blocked as ex:
            print(f"[laender] {cc}: GESPERRT ({ex}) - Abbruch.")
            break
        except Exception as ex:
            print(f"[laender] {cc}: {ex}")
            continue
        if not items:
            print(f"[laender] {cc}: keine Artikel")
            continue
        db = model.unpack(store.read_bin(f"intl-{cc}.bin"))
        before = len(db)
        moved = migrate_ids(db, items, now()[:10])
        if moved:
            print(f"[laender] {cc}: {moved} Einträge auf IKEAs weltweite Artikelnummer übernommen")
        day, info, open_ = now()[:10], index["countries"].get(cc, {}), -1
        try:
            more, open_ = fill_rest(cc, lang, db, items, day, workers=a.workers, budget_s=min(900, left - 60))
            items = items + more
        except Exception as ex:                          # ohne Seitenverzeichnis zählt nichts als fehlend
            complete = False
            print(f"[laender] {cc}: Artikel außerhalb der Listen nicht geprüft: {ex}")
        full = info.get("full") or (day if complete and open_ == 0 else "")
        fresh = {r["id"] for r in items if r["id"] not in db}
        stats = model.merge(db, items, day, complete)
        if not info.get("full"):                         # Startbestand der vollständigen Erfassung: nachgeholt, nicht neu
            for i in fresh:
                db[i]["log"].append([day, "nachgeholt"])
        if len(db) < before:
            raise SystemExit(f"Abbruch: {cc} wuerde schrumpfen")
        store.write_bin(f"intl-{cc}.bin", model.pack(db))
        cur = next((i["cur"] for i in items if i.get("cur")), "")
        index["countries"][cc] = {"lang": lang, "cur": cur, "updated": now(), "categories": n_keys, "complete": int(complete), "full": full, "open": open_,
                                  "active": sum(1 for o in db.values() if o["status"] == "active"), **stats}
        done.append(cc)
        print(f"[laender] {cc}: {index['countries'][cc]['active']} Artikel ({cur}), {stats}")
    store.write_bin("intl-index.bin", index)
    de_db = store.load_db()
    matrix = build_matrix(index, de_db)
    past = matrix.pop("_past")
    try:                                                 # Fremde Nummern bei ikea.de nachschlagen: gibt es sie hier doch, gab es sie früher?
        matrix["hi"] = {i: v[1] for i, v in hier.check(list(matrix["x"]), now()[:10]).items() if v[1] and i in matrix["x"]}
    except Exception as ex:
        print(f"[laender] ikea.de nicht geprüft: {ex}")
    store.write_bin("intl.bin", matrix)
    store.write_bin("verlauf.bin", build_history(index, de_db, past))
    print(f"[laender] fertig: {', '.join(done) or 'nichts faellig'} in {round(time.time() - t0)} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())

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
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from . import api, model, store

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
    return r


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
    items, failed, blocked, lock, t0 = [], [0], threading.Event(), threading.Lock(), time.time()

    def one(key: str) -> None:
        if blocked.is_set() or time.time() - t0 > budget_s:
            return
        try:
            page = fetch_category(cc, lang, key)
            got = [x for x in (parse(i, cc, lang) for i in page.get("productWindow") or []) if x]
            with lock:
                items.extend(got)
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
    return items, len(keys), complete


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


def build_matrix(index: dict, de_db: dict) -> dict:
    """Preis je Land und Artikel (nur aktuelle Artikel) plus Angaben zu Artikeln, die es in Deutschland nicht gibt."""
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
    def de_kind(i: str) -> str:
        for c in countries:
            o = dbs[c].get(i)
            if o and o.get("kind"):
                t = kinds[c].get(o["kind"].strip().lower())
                if t:
                    return t
        return ""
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
    fs, pre = {}, {}
    for c, db in dbs.items():
        # Startbestand je Land: erste Messung und – falls später – der Tag der Umstellung auf weltweite Artikelnummern
        first_day = min((o.get("first_seen") or "9999") for o in db.values()) if db else "9999"
        moved = [d for o in db.values() if o["status"] == "moved" for d, msg in (o.get("log") or []) if str(msg).startswith("weiter unter")]
        first_day = max([first_day] + moved)
        for i, o in db.items():
            if o["status"] != "active":
                continue
            if (o.get("first_seen") or "") > first_day:
                fs.setdefault(i, {})[c] = o["first_seen"]
            if not o.get("online"):
                pre.setdefault(i, []).append(c)              # gelistet, aber online (noch) nicht bestellbar
    # Weltweit neu nur, was vorher nirgends bekannt war: nicht im Startbestand irgendeines Landes und nicht schon vorher in Deutschland
    old = set()
    for c, db in dbs.items():
        first_day = min((o.get("first_seen") or "9999") for o in db.values()) if db else "9999"
        moved = [d for o in db.values() if o["status"] == "moved" for d, msg in (o.get("log") or []) if str(msg).startswith("weiter unter")]
        first_day = max([first_day] + moved)
        old.update(i for i, o in db.items() if (o.get("first_seen") or "") <= first_day)
    de_base = (store.read_bin("meta.bin", {}) or {}).get("baseline_until") or "9999"
    old.update(i for i, o in de_db.items() if o.get("status") != "stub" and (o.get("first_seen") or "") <= de_base)
    fs = {i: m for i, m in fs.items() if i not in old}
    return {"updated": now(), "countries": [{"cc": c, **index["countries"][c]} for c in countries], "rates": index.get("rates", {}),
            "ids": ids, "p": prices, "x": foreign, "nw": nw, "fs": fs, "pre": pre, "hl": hl, "h": h, "wb": index.get("wb", {})}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="", help="Laenderkuerzel, kommagetrennt")
    ap.add_argument("--budget-min", type=int, default=100)
    ap.add_argument("--workers", type=int, default=3)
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
        stats = model.merge(db, items, now()[:10], complete)
        if len(db) < before:
            raise SystemExit(f"Abbruch: {cc} wuerde schrumpfen")
        store.write_bin(f"intl-{cc}.bin", model.pack(db))
        cur = next((i["cur"] for i in items if i.get("cur")), "")
        index["countries"][cc] = {"lang": lang, "cur": cur, "updated": now(), "categories": n_keys, "complete": int(complete),
                                  "active": sum(1 for o in db.values() if o["status"] == "active"), **stats}
        done.append(cc)
        print(f"[laender] {cc}: {index['countries'][cc]['active']} Artikel ({cur}), {stats}")
    store.write_bin("intl-index.bin", index)
    store.write_bin("intl.bin", build_matrix(index, store.load_db()))
    print(f"[laender] fertig: {', '.join(done) or 'nichts faellig'} in {round(time.time() - t0)} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())

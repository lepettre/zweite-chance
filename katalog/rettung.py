"""Zwei Staende derselben Ablage verlustfrei zusammenfuehren (alter, vollstaendiger Stand + neuer, leer begonnener Stand).

Anlass: Am 18.12.2026 um 20:06 Uhr UTC war GitHub kurz nicht erreichbar; der Abruf hielt das fuer einen ersten Lauf und
begann leer. Beide Staende enthalten echte Beobachtungen: der alte bis dahin, der neue ab dann.

  python -m katalog.rettung ALT NEU ZIEL      # Ordner mit je d/ und k/; ZIEL wird neu geschrieben, ALT und NEU bleiben unberuehrt

Regel: Angaben von heute aus NEU, Vergangenheit (erstmals gesehen, Preisverlauf, Protokoll) aus ALT, danach die Ereignisse
aus NEU. Nichts faellt weg; am Ende wird das geprueft, sonst Abbruch.
"""
from __future__ import annotations

import os
import shutil
import sys
from pathlib import Path

from tracker import crypto
from tracker.pack import unpack_offers

from . import details, model

CUT = "2026-12-18T19:30"          # letzter Abruf des alten Stands 19:06, erster des neuen 20:06 Uhr UTC


def reader(base: Path):
    key = crypto.key_from_env()
    return lambda name, default=None: crypto.open_((base / name).read_bytes(), key) if (base / name).exists() else default


def join_hist(old: list, new: list) -> list:
    """Verlauf [[Zeit, Preis], ...]: alt vollstaendig, dann nur echte Aenderungen aus neu."""
    out = [list(x) for x in old]
    for t, p in new:
        if not out or (p != out[-1][1] and str(t) >= str(out[-1][0])):
            out.append([t, p])
    return out


def merge_items(old: dict, new: dict, day_cut: str = "2026-12-19") -> dict:
    out = {}
    for i in set(old) | set(new):
        a, b = old.get(i), new.get(i)
        if a is None:
            out[i] = b
            continue
        if b is None or (b["status"] == "stub" and a["status"] != "stub"):
            o = dict(a)
            if o["status"] == "active" and o.get("cat"):      # in den Listen seither nicht gesehen: naechster Lauf macht die Gegenprobe
                o["missing"] = model.GONE_AFTER - 1
            out[i] = o
            continue
        o = {**a, **{k: v for k, v in b.items() if v not in ("", None) or k in ("prev", "tag", "vfrom", "vto", "last", "online")}}
        o["first_seen"] = min(x for x in (a.get("first_seen"), b.get("first_seen")) if x)
        o["ph"] = join_hist(a["ph"], b["ph"]) if a["status"] != "stub" else b["ph"]
        o["log"] = list(a.get("log") or []) + ([[b["first_seen"], "back"]] if a["status"] == "gone" and b["status"] in ("active", "gone") else []) + \
            [e for e in (b.get("log") or []) if e not in (a.get("log") or [])]
        if a["status"] == "stub":
            o["first_seen"] = b["first_seen"]
        out[i] = o
    return out


def merge_offers(old: dict, new: dict) -> dict:
    out = {}
    for i in set(old) | set(new):
        a, b = old.get(i), new.get(i)
        if a is None:
            out[i] = b
            continue
        seen = b is not None and (b["status"] == "active" or str(b.get("last_seen") or "") > CUT)
        if not seen:                                          # im neuen Stand nie gesehen
            o = dict(a)
            if o["status"] == "active":
                o.update(status="gone", gone_at=o["last_seen"], log=list(o.get("log") or []) + [[o["last_seen"], "gone"]])
            out[i] = o
            continue
        o = dict(b)
        o["first_seen"] = min(a["first_seen"], b["first_seen"])
        o["price_history"] = join_hist(a["price_history"], [x for x in b["price_history"] if x[0] > CUT] or [[CUT, b["price_history"][0][1]]])
        late = [e for e in (b.get("log") or []) if e[0] > CUT and not (e[0][:13] == "2026-12-18T20" and a["status"] == "active")]
        if a["status"] == "gone" and not any(e[1] == "back" for e in late):
            late.insert(0, ["2026-12-18T20:06:20+00:00", "back"])
        o["log"] = sorted(list(a.get("log") or []) + late, key=lambda e: e[0])
        o["reappear_count"] = (a.get("reappear_count") or 0) + sum(1 for e in late if e[1] == "back")
        out[i] = o
    return out


def merge_range(old: dict, new: dict) -> dict:
    from .sortiment import from_bits, to_bits
    ids = list(old["ids"]); pos = {x: n for n, x in enumerate(ids)}
    for x in new["ids"]:
        if x not in pos:
            pos[x] = len(ids); ids.append(x)
    so, sn = {s["id"]: s for s in old["stores"]}, {s["id"]: s for s in new["stores"]}
    out = {**new, "ids": ids, "range": {}, "stock": {}, "stores": []}
    for sid in sorted(set(so) | set(sn)):
        for key in ("range", "stock"):
            flags = [False] * len(ids)
            if (old.get(key) or {}).get(sid):
                for n, f in enumerate(from_bits(old[key][sid], min(so[sid].get("n", 0), len(old["ids"])))):
                    flags[n] = f
            if (new.get(key) or {}).get(sid):
                m = min(sn[sid].get("n", 0), len(new["ids"]))
                for n, f in enumerate(from_bits(new[key][sid], m)):
                    flags[pos[new["ids"][n]]] = f
            out[key][sid] = to_bits(flags)
        out["stores"].append({**so.get(sid, {}), **sn.get(sid, {}), "n": len(ids)})
    out["snapshots"] = sorted(set(old.get("snapshots") or []) | set(new.get("snapshots") or []))
    return out


def merge_snap(old: dict | None, new: dict | None, items: dict) -> dict:
    """Tagesabdrucke: alte Tage unveraendert; Tage des neuen Stands auf die gemeinsame Nummernliste umgesetzt.
    Artikel, die an diesen Tagen nur noch nicht wieder nachgeladen waren, bekommen den Preis laut Verlauf."""
    if not old or not new:
        return old or new
    ids = list(old["ids"]); pos = {x: n for n, x in enumerate(ids)}
    for x in new["ids"]:
        if x not in pos:
            pos[x] = len(ids); ids.append(x)
    days = dict(old["days"])
    for d, col in new["days"].items():
        if d in days:
            continue
        c = [None] * len(ids)
        for n, p in enumerate(col):
            c[pos[new["ids"][n]]] = p
        for x, n in pos.items():
            o = items.get(x)
            if c[n] is None and o and o["status"] == "active" and o["first_seen"] <= d and not o.get("cat"):
                c[n] = next((p for t, p in reversed(o["ph"]) if t <= d), None)
        days[d] = c
    return {"ids": ids, "days": days}


def merge_coll(old: dict, new: dict) -> dict:
    out = {**new, "colls": {}}
    for k in set(old["colls"]) | set(new["colls"]):
        a, b = old["colls"].get(k), new["colls"].get(k)
        if not a or not b:
            out["colls"][k] = a or b
            continue
        items = {i: [min(a["items"].get(i, b["items"].get(i))[0], b["items"].get(i, a["items"].get(i))[0]),
                     max(a["items"].get(i, b["items"].get(i))[1], b["items"].get(i, a["items"].get(i))[1])] for i in set(a["items"]) | set(b["items"])}
        out["colls"][k] = {**a, **b, "first": min(a["first"], b["first"]), "items": items, "n": {**a["n"], **b["n"]}}
    return out


def main(argv: list[str]) -> int:
    alt, neu, ziel = (Path(x) for x in argv)
    ra, rb = reader(alt), reader(neu)
    if ziel.exists():
        raise SystemExit("Ziel existiert schon")
    shutil.copytree(neu, ziel, ignore=shutil.ignore_patterns(".git"))
    for sub in ("d", "k"):                                    # Dateien, die es nur im alten Stand gibt, uebernehmen
        for p in (alt / sub).iterdir():
            if not (ziel / sub / p.name).exists():
                shutil.copy2(p, ziel / sub / p.name)
    os.environ["ZC_DATA"], os.environ["KATALOG_DATA"] = str(ziel / "d"), str(ziel / "k")
    from tracker import storage
    from . import laender, store
    storage.DATA, store.DATA = ziel / "d", ziel / "k"
    fehler, bericht = [], []

    def pruefe(name: str, a: dict, b: dict, m: dict, hist: str) -> None:
        weg = [i for i in set(a) | set(b) if i not in m]
        kurz = [i for i in a if a[i].get("status") != "stub" and (len(m[i][hist]) < len(a[i][hist]) or m[i][hist][:len(a[i][hist])] != a[i][hist])] if not weg else []
        spaet = [i for i in a if a[i].get("status") != "stub" and m.get(i, {}).get("first_seen", "9") > a[i]["first_seen"]]
        bericht.append(f"{name}: alt {len(a)}, neu {len(b)}, zusammen {len(m)}")
        if weg or kurz or spaet:
            fehler.append(f"{name}: {len(weg)} fehlen, {len(kurz)} Verlaeufe unvollstaendig, {len(spaet)} zu spaetes Erstdatum")

    # Sortiment Deutschland und Laender
    a, b = model.unpack(ra("k/items.bin")), model.unpack(rb("k/items.bin"))
    items = merge_items(a, b)
    pruefe("Sortiment", a, b, items, "ph")
    version = store.write_bin("items.bin", model.pack(items))
    for p in sorted((alt / "k").glob("intl-??.bin")):
        x, y = model.unpack(ra(f"k/{p.name}")), model.unpack(rb(f"k/{p.name}"))
        m = merge_items(x, y)
        pruefe(p.name, x, y, m, "ph")
        store.write_bin(p.name, model.pack(m))
    # Produktseiten: juengerer erfolgreicher Abruf gewinnt, frueher erkannte Designer bleiben
    da, dn = details.unpack(ra("k/details.bin")), details.unpack(rb("k/details.bin"))
    det = dict(da)
    for i, r in dn.items():
        o = da.get(i)
        if o and o.get("ok") and not r.get("ok"):
            continue
        det[i] = {**r, "designer": r.get("designer") or ((o or {}).get("designer", "") if (o or {}).get("dv") != r.get("dv") else r.get("designer", "")),
                  "dalt": r.get("dalt") or (o or {}).get("dalt", "")} if o else r
        if o and not r.get("dv") and o.get("dv"):              # Angabe zum Designer nur im alten Abruf gesichert
            det[i].update(designer=o.get("designer", ""), dv=o["dv"])
    bericht.append(f"Produktseiten: alt {len(da)}, neu {len(dn)}, zusammen {len(det)}")
    if len(det) < max(len(da), len(dn)):
        fehler.append("Produktseiten geschrumpft")
    store.write_bin("details.bin", details.pack(det))
    store.write_bin("facets.bin", details.facets(det, items))
    # Verfuegbarkeit, Tagesabdrucke, Fotos, Kollektionen, Protokolle
    r = merge_range(ra("k/range.bin"), rb("k/range.bin"))
    store.write_bin("range.bin", r)
    for name in {p.name for p in (ziel / "k").glob("snap-*.bin")}:
        store.write_bin(name, merge_snap(ra(f"k/{name}"), rb(f"k/{name}"), items))
    for name in {p.name for p in (ziel / "k").glob("img-????-??.bin")}:
        store.write_bin(name, {**(rb(f"k/{name}", {}) or {}), **(ra(f"k/{name}", {}) or {})})
    ia, ib = ra("k/img-index.bin", {}), rb("k/img-index.bin", {})
    store.write_bin("img-index.bin", {**ib, **ia, **{k: [ia[k][0], max(ia[k][1], ib[k][1])] for k in set(ia) & set(ib) if ia[k][0] == ib[k][0]}})
    store.write_bin("coll.bin", merge_coll(ra("k/coll.bin"), rb("k/coll.bin")))
    ca, cb = ra("k/check.bin"), rb("k/check.bin")
    store.write_bin("check.bin", {"runs": ca["runs"] + [x for x in cb["runs"] if x not in ca["runs"]]})
    store.write_bin("subsent.bin", {"keys": {**ra("k/subsent.bin")["keys"], **rb("k/subsent.bin")["keys"]}})
    store.write_bin("gaps.bin", {**rb("k/gaps.bin"), "map": {k: v for k, v in rb("k/gaps.bin")["map"].items() if k not in items or items[k]["status"] == "stub"}})
    ma, mb = ra("k/meta.bin"), rb("k/meta.bin")
    store.write_bin("meta.bin", {**ma, **mb, "items_version": version, "runs": ma["runs"] + [x for x in mb["runs"] if x["ts"] > ma["runs"][-1]["ts"]],
                                 "baseline_until": ma["baseline_until"]})
    store.write_bin("intl.bin", {k: v for k, v in laender.build_matrix(rb("k/intl-index.bin"), items).items() if k != "_past"})
    # Fundgrube
    def offers(rd, base):
        meta = rd("d/meta.bin"); st = {str(s["id"]): s for s in meta["stores"]}; ok = {k: s.get("last_ok") for k, s in st.items()}
        db = {o["id"]: o for o in unpack_offers(rd("d/current.bin"), st, ok, meta["updated"])}
        for p in sorted((base / "d").glob("a-*.bin")):
            for o in unpack_offers(rd(f"d/{p.name}"), st, ok, meta["updated"]):
                db.setdefault(o["id"], o)
        return db
    oa, on = offers(ra, alt), offers(rb, neu)
    om = merge_offers(oa, on)
    pruefe("Fundgrube", oa, on, om, "price_history")
    months, ver, hashes = storage.save_db(om, None)
    na, nb = ra("d/meta.bin"), rb("d/meta.bin")
    storage.write_bin("meta.bin", {**na, **nb, "archive_months": months, "archive_hash": hashes, "total_offers": len(om),
                                   **({"current_version": ver} if "current_version" in nb else {})})
    if len([o for o in om.values() if o["status"] == "active"]) != len([o for o in on.values() if o["status"] == "active"]):
        fehler.append("Fundgrube: Zahl der aktuellen Angebote weicht vom neuen Stand ab")
    qa, qb = ra("d/runs.bin"), rb("d/runs.bin")
    ts = {x["ts"] for x in qa}
    storage.write_bin("runs.bin", sorted(qa + [x for x in qb if x["ts"] not in ts], key=lambda x: x["ts"]))
    ga, gb = ra("d/state.bin"), rb("d/state.bin")
    sent = {(m["ts"], m["text"]): m for m in ga["sent"] + gb["sent"]}
    storage.write_bin("state.bin", {**ga, **gb, "notified": {**gb["notified"], **ga["notified"]}, "sent": sorted(sent.values(), key=lambda m: m["ts"])})
    print("\n".join("[rettung] " + x for x in bericht))
    # Gegenprobe an der geschriebenen Ablage
    rz = reader(ziel)
    zurueck = model.unpack(rz("k/items.bin"))
    if len(zurueck) != len(items) or any(zurueck[i]["ph"] != items[i]["ph"] for i in items):
        fehler.append("Sortiment laesst sich nicht unveraendert zuruecklesen")
    for sub in ("d", "k"):
        fehlt = {p.name for q in (alt, neu) for p in (q / sub).iterdir()} - {p.name for p in (ziel / sub).iterdir()}
        if fehlt:
            fehler.append(f"Dateien fehlen: {fehlt}")
    if fehler:
        print("\n".join("[rettung] FEHLER " + x for x in fehler))
        return 1
    print("[rettung] geprueft: nichts fehlt, alle Verlaeufe vollstaendig")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

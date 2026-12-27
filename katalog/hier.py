"""Gibt es einen Artikel aus einem anderen Land auch bei IKEA Deutschland, oder gab es ihn hier früher?
Gefragt wird die deutsche Adresse der Nummer: IKEA leitet sie auf die Produktseite (gibt es hier), auf eine eigene Kategorie (gab es
hier) oder auf die allgemeine Übersicht. Letzteres heißt NICHTS: Auch ausgelistete deutsche Artikel landen dort.
Ablage k/hier.bin: {Nummer: [Tag, Befund]}, Befund "seite" | "war" | "" """
from __future__ import annotations

import threading
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from . import api, store

FILE = "hier.bin"
PROBE = ("10000019", "57694451", "13068963")                 # erfundene Nummern: Wohin leitet IKEA, wenn es nichts weiß?
AGAIN = {"seite": 1, "": 7, "war": 30}                       # so viele Tage gilt ein Befund


def verdict(target: str, unknown: set[str]) -> str:
    if "/de/de/p/" in target:
        return "seite"
    return "war" if "/de/de/cat/" in target and target not in unknown else ""


def due(ids, known: dict, day: str) -> list[str]:
    """Nie geprüfte zuerst, dann die ältesten Befunde"""
    age = lambda i: (date.fromisoformat(day) - date.fromisoformat(known[i][0])).days
    return sorted((i for i in ids if i[:1] != "s" and (i not in known or age(i) >= AGAIN.get(known[i][1], 7))), key=lambda i: (known.get(i, [""])[0], i))


def check(ids, day: str, budget_s: float = 900, workers: int = 5, fetch=None) -> dict[str, list]:
    fetch = fetch or api.redirect
    known = store.read_bin(FILE, {}) or {}
    todo, end, stop = due(ids, known, day), time.time() + budget_s, threading.Event()
    unknown = {fetch(f"{api.BASE}/de/de/p/-{n}/") for n in PROBE}
    if len(unknown) != 1 or "/cat/" not in next(iter(unknown)):    # IKEA antwortet anders als gewohnt: lieber kein Befund als ein falscher
        print(f"[hier] Probe unklar ({sorted(unknown)}): nichts geprüft")
        return known
    n = {"seite": 0, "war": 0, "": 0}

    def one(i: str) -> None:
        if stop.is_set() or time.time() > end:
            return
        try:
            v = verdict(fetch(f"{api.BASE}/de/de/p/-{i}/"), unknown)
        except api.Blocked:
            stop.set()
            return
        except Exception:
            return                                           # ungeprüft bleibt ungeprüft
        if not v and known.get(i, ["", ""])[1]:
            v = "war"                                        # was hier einmal belegt war, bleibt belegt
        known[i] = [day, v]
        n[v] += 1

    with ThreadPoolExecutor(max_workers=workers) as ex:
        list(ex.map(one, todo))
    store.write_bin(FILE, known)
    print(f"[hier] {sum(n.values())} von {len(todo)} fälligen Nummern bei ikea.de geprüft: {n['seite']} gibt es hier, {n['war']} gab es hier{', gesperrt' if stop.is_set() else ''}")
    return known

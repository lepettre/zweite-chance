"""Befunde der Prüfungen und fehlgeschlagene Läufe, verschlüsselt für die App (d/befunde.bin).

  python -m tracker.befunde teil <Teil> <Protokoll> <ok|befund> <Ziel>   # ein Ergebnis verschlüsselt ablegen (Übergabe zwischen den Jobs)
  python -m tracker.befunde sammeln <Ordner> <Läufe.json> <bisher> <Ziel>   # mit dem bisherigen Stand zusammenführen

Es wird nie etwas gelöscht: Behobenes bekommt ein Ende (bis) und bleibt in der Liste.
Ins Protokoll kommen nur Stichworte, denn die Befunde enthalten Daten.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from . import crypto

UNWICHTIG = re.compile(r"ohne Befund|Bildschirm|^gleich|geprüft|^\s*$")
LAEUFE = {"Abruf": "Fundgrube", "Katalog": "Sortiment Deutschland", "Länder": "andere Länder", "Sortiment": "Verfügbarkeit je Markt", "Details": "Produktseiten"}
AUFFRISCHEN = timedelta(hours=6)            # auch ohne Änderung, damit die App sieht, dass noch geprüft wird


def zeilen(log: str) -> list[str]:
    return [z.strip()[:300] for z in log.splitlines() if not UNWICHTIG.search(z)][-8:]


def zusammen(alt: dict, ergebnisse: dict[str, list[str] | None], jetzt: str) -> tuple[dict, bool]:
    """ergebnisse: Schlüssel -> None (in Ordnung) oder Zeilen des Befunds. Rückgabe: neuer Stand und ob sich etwas geändert hat."""
    liste = [dict(e) for e in alt.get("liste", [])]
    offen = {e["was"]: e for e in liste if not e.get("bis")}
    geaendert = False
    for was, text in ergebnisse.items():
        e = offen.get(was)
        if text is None:
            if e:
                e["bis"] = jetzt; geaendert = True
        elif not e:
            liste.append({"was": was, "text": text, "von": jetzt, "bis": None}); geaendert = True
        elif e["text"] != text:
            e.setdefault("frueher", []).append({"bis": jetzt, "text": e["text"]}); e["text"] = text; geaendert = True
    return {"stand": jetzt, "liste": liste}, geaendert


def laeufe(daten: dict) -> dict[str, list[str] | None]:
    """Letzter abgeschlossener Lauf je Datenquelle: {"Abruf": "success"}; Abgebrochenes und Unbekanntes sagt nichts aus."""
    return {f"lauf:{n}": None if s == "success" else [f"Der letzte Lauf für {LAEUFE[n]} ist fehlgeschlagen."] for n, s in daten.items() if n in LAEUFE and s in ("success", "failure", "timed_out", "startup_failure")}


def main(argv=None) -> int:
    a = list(sys.argv[1:] if argv is None else argv)
    key = crypto.key_from_env()
    if a[0] == "teil":
        teil, log, stand, ziel = a[1:5]
        text = Path(log).read_text(encoding="utf-8", errors="replace") if Path(log).exists() else ""
        Path(ziel).write_bytes(crypto.seal({"was": f"pruefung:{teil}", "text": None if stand == "ok" else zeilen(text) or ["Abgebrochen, ohne Einzelheiten."]}, key))
        return 0
    ordner, lj, bisher, ziel = a[1:5]
    alt = crypto.open_(Path(bisher).read_bytes(), key) if Path(bisher).exists() else {}
    erg = laeufe(json.loads(Path(lj).read_text(encoding="utf-8")))
    for p in sorted(Path(ordner).rglob("*.bin")):
        d = crypto.open_(p.read_bytes(), key); erg[d["was"]] = d["text"]
    jetzt = datetime.now(timezone.utc)
    neu, geaendert = zusammen(alt, erg, jetzt.isoformat(timespec="seconds"))
    if not geaendert and alt.get("stand") and jetzt - datetime.fromisoformat(alt["stand"]) < AUFFRISCHEN:
        print("[befunde] unverändert"); return 0
    Path(ziel).parent.mkdir(parents=True, exist_ok=True)
    Path(ziel).write_bytes(crypto.seal(neu, key))
    print(f"[befunde] {sum(1 for e in neu['liste'] if not e.get('bis'))} offen")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Artikelarten auf Deutsch, wenn IKEA Deutschland keine nennt: feste Liste (arten.txt) und wenige Regeln für Mengen und Leuchtmittel."""
from __future__ import annotations

import functools
import re
import unicodedata
from pathlib import Path


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", s or "")).strip().lower()


@functools.lru_cache(maxsize=1)
def words() -> dict[str, str]:
    out = {}
    for line in (Path(__file__).with_name("arten.txt")).read_text("utf-8").splitlines():
        if line and line[0] != "#":
            a, b = line.split(" = ")
            out[norm(a)] = b.strip()
    return out


RULES = [
    (re.compile(r"^led bulb ([a-z]+\d+) (\d+) ?(?:lumen|lm)$"), lambda m, w: f"LED-Leuchtmittel {m[1].upper()} {m[2]} lm"),
    (re.compile(r"^(.+?),? (?:set of|set om|set de) (\d+)$"), lambda m, w: w.get(m[1]) and f"{w[m[1]]}, {m[2]} Stück"),
    (re.compile(r"^(\d+)-piece (.+)$"), lambda m, w: w.get(m[2]) and f"{w[m[2]]}, {m[1]}-teilig"),
]


def german(kind: str) -> str:
    """Deutsche Bezeichnung oder leer, wenn sie nicht bekannt ist: nichts wird geraten."""
    k, w = norm(kind), words()
    if k in w:
        return w[k]
    for rule, build in RULES:
        m = rule.match(k)
        if m:
            return build(m, w) or ""
    return ""

"""Probleme kurz per Telegram melden (und im Lauf-Protokoll).

  python -m tracker.problem "Text"         # meldet den Text, wenn Telegram eingerichtet ist
  python -m tracker.problem --worker        # prueft den Hilfsdienst (Cloudflare-Worker) mit dem App-Passwort
Ohne TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID wird nur ins Protokoll geschrieben; ein Fehler beim Senden bricht nichts ab.
"""
from __future__ import annotations

import html
import os
import sys
import urllib.error
import urllib.request

from . import watch


def report(text: str) -> None:
    # PROBLEM_LEISE: Der Text enthält Daten und darf nicht ins öffentliche Lauf-Protokoll
    print("[problem] gemeldet" if os.environ.get("PROBLEM_LEISE") else f"[problem] {text}")
    token, chat = os.environ.get("TELEGRAM_BOT_TOKEN", ""), os.environ.get("TELEGRAM_CHAT_ID", "")
    if not (token and chat):
        return
    try:
        watch.send_telegram(f"⚠️ <b>ÖVERBLICK: Problem</b>\n{html.escape(text)}", token, chat)
    except Exception as ex:                                   # Melden darf nie selbst einen Lauf scheitern lassen
        print(f"[problem] Telegram nicht erreichbar: {ex}")


def check_worker() -> str | None:
    """None = in Ordnung, sonst ein verständlicher Satz."""
    url, pw = (os.environ.get("WORKER_URL") or "").rstrip("/"), os.environ.get("ZC_PASSWORD", "")
    if not url:
        return None
    if not url.startswith("http"):
        url = "https://" + url
    req = urllib.request.Request(f"{url}/api/status", headers={"x-key": pw})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            r.read()
        return None
    except urllib.error.HTTPError as ex:
        if ex.code == 401:
            return ("Der Hilfsdienst lehnt das Passwort ab (Fehler 401). Gespeicherte Suchen und Merkliste können nicht "
                    "geladen oder gespeichert werden. Lösung: Im Cloudflare-Worker das Secret ACCESS_PASSWORD auf das App-Passwort setzen.")
        return f"Der Hilfsdienst antwortet mit Fehler {ex.code}."
    except Exception as ex:
        return f"Der Hilfsdienst ist nicht erreichbar ({ex.__class__.__name__})."


def main(argv=None) -> int:
    a = list(sys.argv[1:] if argv is None else argv)
    if a and a[0] == "--worker":
        msg = check_worker()
        if msg:
            report(msg)
        else:
            print("[problem] Hilfsdienst in Ordnung")
        return 0
    report(" ".join(a) or "Unbekanntes Problem")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

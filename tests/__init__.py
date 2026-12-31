"""Tests laufen auch in Laeufen mit echten Zugangsdaten: Diese vorher entfernen, damit kein Test etwas verschickt oder den Hilfsdienst anfragt.
Auch IKEA wird aus Tests nie angefragt."""
import os

for _k in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "WORKER_URL"):
    os.environ.pop(_k, None)

from katalog import api as _api


def _kein_netz(url, *a, **k):
    raise RuntimeError(f"Test ohne Netz: {url}")


_api._open = _kein_netz

# Die Tests prüfen das Senden selbst und hängen nicht am Schalter "telegram" in config/settings.json
from tracker import watch as _watch
_watch.telegram_aus = lambda: False

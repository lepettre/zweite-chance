"""Tests laufen auch in Laeufen mit echten Zugangsdaten: Diese vorher entfernen, damit kein Test etwas verschickt oder den Hilfsdienst anfragt."""
import os

for _k in ("TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID", "WORKER_URL"):
    os.environ.pop(_k, None)

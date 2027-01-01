#!/usr/bin/env bash
# Eine Prüfung: pruefe.sh code|fundgrube|ansichten|abgleich|seiten-1..6|iphone-1..3
# Geprüft wird docs/ mit den veröffentlichten Daten. Das Protokoll (pruefung.log) enthält Daten und erscheint nie im öffentlichen Lauf.
set -uo pipefail
cd "$(dirname "$0")/.."
teil="${1:?Teil fehlt}"
[ -n "${ZC_PASSWORD:-}" ] || { echo "Passwort fehlt."; exit 1; }
if [ "$teil" != code ]; then
  stand="$(mktemp -d)"; seite="$(mktemp -d)"
  git clone -q --depth 1 -b gh-pages "${SITE_URL:-https://github.com/${GITHUB_REPOSITORY}.git}" "$stand" || { echo "Stand nicht abrufbar."; exit 1; }
  cp -r docs/. "$seite/" && cp -r "$stand/d" "$stand/k" "$stand/files.json" "$seite/" || { echo "Daten unvollständig."; exit 1; }
fi
pruefe() {
  case "$teil" in
    code) env -u ZC_PASSWORD python -m unittest discover -s tests -t . -q && node tests/test_core.js && node tests/test_worker.mjs && node tests/test_extension.js ;;
    fundgrube) node tests/neubau_check.js "$seite" ;;
    ansichten) node tests/ui_check.js "$seite" ;;
    abgleich) node tests/abgleich.js "$seite" tests/regeln_probe.json ;;
    seiten-[1-6]) TEIL="${teil#seiten-}/6" node tests/neubau_seiten.js "$seite" ;;
    iphone-[1-3]) MOTOR=webkit TEIL="${teil#iphone-}/3" node tests/neubau_seiten.js "$seite" ;;      # Safari-Motor, nur Handygröße
    *) echo "Unbekannter Teil $teil"; return 1 ;;
  esac
}
if pruefe > "${LOG:-pruefung.log}" 2>&1; then echo "Prüfung $teil: ohne Befund"; else echo "Prüfung $teil: Befund"; exit 1; fi

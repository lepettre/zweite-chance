#!/usr/bin/env bash
# Holt den zuletzt veröffentlichten Stand (verschlüsselte Daten) nach site/.
# Grundsatz: Ein Verbindungsfehler ist nie ein "erster Lauf". Ohne vollständigen alten Stand bricht der Lauf ab,
# sonst würde leer begonnen und der Bestand überschrieben (so geschehen am 18.12.2026).
set -euo pipefail
cd "${GITHUB_WORKSPACE:-$(pwd)}"
URL="${SITE_URL:-https://x-access-token:${GH_TOKEN:-}@github.com/${GITHUB_REPOSITORY:-}.git}"
rm -rf site
for wait in ${SITE_WAITS:-5 15 30 60 0}; do
  rc=0; git ls-remote --exit-code --heads "$URL" gh-pages >/dev/null 2>&1 || rc=$?
  if [ "$rc" -eq 0 ] && git clone -q --depth 1 -b gh-pages "$URL" site; then
    if [ -s site/d/meta.bin ] && [ -s site/d/current.bin ] && [ -s site/k/items.bin ]; then git -C site rev-parse HEAD > site/.basis; exit 0; fi
    echo "::error::Veröffentlichter Stand ist unvollständig (d/ oder k/ fehlt) - Abbruch, nichts wird überschrieben."
    exit 1
  fi
  rm -rf site
  if [ "$rc" -eq 2 ]; then                          # 2 = GitHub hat geantwortet, der Branch fehlt
    if [ "${FIRST_RUN:-}" = "1" ]; then echo "Erster Lauf (ausdrücklich gewünscht)."; mkdir -p site/d; exit 0; fi
    echo "::error::Branch gh-pages fehlt. Ein Neubeginn braucht ausdrücklich FIRST_RUN=1."
    exit 1
  fi
  echo "GitHub nicht erreichbar, neuer Versuch in ${wait} s."
  sleep "$wait"
done
echo "::error::Letzter Stand nicht abrufbar - Abbruch, damit nichts überschrieben wird."
exit 1

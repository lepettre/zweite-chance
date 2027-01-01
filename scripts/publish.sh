#!/usr/bin/env bash
# Veröffentlicht docs/ (App) + Daten als verlaufsloser Branch gh-pages.
#   publish.sh            -> Fundgrube-Lauf: besitzt d/ (k/ wird frisch vom Server übernommen)
#   publish.sh none       -> nur App-Dateien (docs/) erneuern, Daten unverändert vom Server (nur nach bestandener Browserprüfung)
#   publish.sh extra      -> nur extra/ (Handbuch), App und Daten unverändert vom Server
#   publish.sh alles      -> d/ und k/ vollständig aus site/ (nur für Rettungen; nur, wenn der Server seit dem Holen unverändert ist)
#   publish.sh k a b ...  -> Katalog-/Sortiment-Lauf: besitzt nur die Dateien a, b ... in k/ (alles andere wird frisch übernommen)
# Langlaufende Jobs überschreiben so nie die Daten, die ein anderer Job inzwischen veröffentlicht hat.
set -euo pipefail
cd "${GITHUB_WORKSPACE:-$(pwd)}"
OWN="${1:-d}"; [ $# -gt 0 ] && shift || true
URL="${SITE_URL:-https://x-access-token:${GH_TOKEN:-}@github.com/${GITHUB_REPOSITORY:-}.git}"
FILES=("$@")

# Baut auf dem aktuellen Stand des Servers auf und veröffentlicht nur, wenn dieser inzwischen unverändert ist.
# Rückgabe 0 = veröffentlicht, 1 = neuer Versuch sinnvoll, 3 = Abbruch (nichts wird überschrieben).
versuch() {
fresh="$(mktemp -d)"; base=""
if git clone -q --depth 1 -b gh-pages "$URL" "$fresh"; then
  base="$(git -C "$fresh" rev-parse HEAD)"
elif [ "${FIRST_RUN:-}" = "1" ]; then
  mkdir -p "$fresh/d" "$fresh/k"
else
  echo "Aktueller Stand nicht abrufbar."; return 1
fi
rm -rf out/pub && mkdir -p out/pub
# App-Dateien kommen nur beim App-Lauf (none) aus docs/ - der hat sie vorher im Browser geprüft. Alle anderen Läufe übernehmen
# die veröffentlichte App unverändert: Sonst ginge Ungeprüftes online oder ein lange laufender Lauf stellte eine alte App wieder her.
if [ "$OWN" = none ] || [ ! -s "$fresh/index.html" ]; then
cp docs/index.html docs/app.js docs/core.js docs/styles.css docs/alt.html docs/app-alt.js docs/styles-alt.css docs/neu.html docs/app-neu.js docs/styles-neu.css docs/entwurf.html docs/app-entwurf.js docs/styles-entwurf.css docs/bookmarklet.src.js out/pub/
cp docs/manifest.webmanifest docs/sw.js docs/map.json out/pub/
cp -r docs/icons out/pub/icons
cp docs/neubau.html out/pub/ && cp -r docs/n out/pub/n          # Neubau, Seite für Seite neben der bisherigen App
touch out/pub/.nojekyll
# Jede Veröffentlichung bekommt eine eigene Versionsmarke, damit Browser nie eine alte App aus dem Zwischenspeicher nehmen
V="$(git rev-parse --short HEAD 2>/dev/null || date +%s)"
for f in out/pub/index.html out/pub/alt.html out/pub/neu.html out/pub/entwurf.html out/pub/neubau.html; do
  sed -i -E "s#(src|href)=\"(app|app-alt|app-neu|app-entwurf|core)\.js\"#\1=\"\2.js?v=$V\"#g; s#href=\"(styles|styles-alt|styles-neu|styles-entwurf)\.css\"#href=\"\1.css?v=$V\"#g" "$f"
  sed -i -E "s#(src|href)=\"n/(app\.js|stil\.css)\"#\1=\"n/\2?v=$V\"#g" "$f"
  # Icons und Manifest ebenfalls mit Versionsmarke (sonst zeigt der Browser alte Icons)
  sed -i -E "s#href=\"(icons/[^\"?]+|manifest\.webmanifest)\"#href=\"\1?v=$V\"#g" "$f"
done
sed -i -E "s#from \"\./([a-z]+)\.js\"#from \"./\1.js?v=$V\"#g" out/pub/n/*.js      # alle Module derselben Version
sed -i -E "s#\"src\": \"(icons/[^\"?]+)\"#\"src\": \"\1?v=$V\"#g" out/pub/manifest.webmanifest
else
  ( cd "$fresh" && tar -cf - --exclude=./.git --exclude=./d --exclude=./k --exclude=./files.json . ) | tar -xf - -C out/pub
fi
[ -d "$fresh/d" ] && cp -r "$fresh/d" out/pub/d
[ -d "$fresh/k" ] && cp -r "$fresh/k" out/pub/k
if [ "$OWN" = none ] || [ "$OWN" = extra ]; then
  :   # App bzw. Beigaben (extra/) erneuern, alle Daten bleiben wie auf dem Server
elif [ "$OWN" = alles ]; then
  if [ "$(cat site/.basis 2>/dev/null)" != "$base" ]; then echo "::error::Abbruch: Der Server hat sich seit dem Holen geändert - Rettung neu starten."; return 3; fi
  rm -rf out/pub/d out/pub/k && cp -r site/d out/pub/d && cp -r site/k out/pub/k || return 3
elif [ "$OWN" = d ]; then
  rm -rf out/pub/d && cp -r site/d out/pub/d || return 3
  for f in handbuch.bin befunde.bin; do [ -f "$fresh/d/$f" ] && cp -f "$fresh/d/$f" "out/pub/d/$f"; done      # gehören dem Handbuch- und dem Prüfungs-Lauf
  true
else
  mkdir -p out/pub/k
  for f in "${FILES[@]}"; do [ -f "site/k/$f" ] && cp -f "site/k/$f" "out/pub/k/$f"; done
fi
[ -d extra ] && cp -r extra/. out/pub/          # z. B. verschluesseltes Handbuch (d/handbuch.bin)
# Verzeichnis aller Datendateien: Grundlage fuer das Komplett-Backup in der App (nur Dateinamen, Inhalte bleiben verschluesselt)
( cd out/pub && find d k -type f -name '*.bin' 2>/dev/null | sort | python3 -c 'import sys,json;print(json.dumps({"files":[l.strip() for l in sys.stdin if l.strip()]}))' > files.json ) || true
# Schutz: keine Datendatei darf verschwinden, und der Bestand darf nicht einbrechen
if [ ! -s out/pub/index.html ] || [ ! -s out/pub/app.js ] || [ ! -s out/pub/core.js ] || [ ! -s out/pub/styles.css ] || [ ! -s out/pub/neubau.html ] || [ ! -s out/pub/n/app.js ]; then echo "::error::Abbruch: App-Dateien unvollständig."; return 3; fi
for sub in d k; do
  [ -d "$fresh/$sub" ] || continue
  weg="$(comm -23 <(cd "$fresh/$sub" && ls | sort) <(cd "out/pub/$sub" 2>/dev/null && ls | sort))"
  if [ -n "$weg" ]; then echo "::error::Abbruch: Diese Dateien würden verschwinden: $weg"; return 3; fi
  alt="$(cat "$fresh/$sub"/* | wc -c)"; neu="$(cat "out/pub/$sub"/* | wc -c)"
  if [ "$neu" -lt $(( alt * 85 / 100 )) ]; then echo "::error::Abbruch: $sub/ würde von $alt auf $neu Byte schrumpfen."; return 3; fi
  for f in "$fresh/$sub"/*; do                      # auch einzeln; laufend schwankende Dateien ausgenommen
    n="$(basename "$f")"; case "$n" in current.bin|gaps.bin|state.bin|meta.bin) continue;; esac
    alt="$(wc -c < "$f")"; neu="$(wc -c < "out/pub/$sub/$n")"
    if [ "$alt" -gt 20000 ] && [ "$neu" -lt $(( alt * 85 / 100 )) ]; then echo "::error::Abbruch: $sub/$n würde von $alt auf $neu Byte schrumpfen."; return 3; fi
  done
done
(
  cd out/pub
  git init -q -b gh-pages
  git config user.name "bot"
  git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
  git add -A
  git commit -q -m "Stand $(date -u +%Y-%m-%dT%H:%MZ)"
  git push -q --force-with-lease="gh-pages:$base" "$URL" gh-pages
) || return 1
return 0
}

for wait in ${SITE_WAITS:-5 15 30 60 0}; do
  rc=0; versuch || rc=$?
  [ "$rc" -eq 0 ] && exit 0
  [ "$rc" -eq 3 ] && exit 1
  echo "Veröffentlichen nicht möglich (nicht erreichbar oder zwischenzeitlich geändert), neuer Versuch in ${wait} s."
  sleep "$wait"
done
echo "::error::Veröffentlichen fehlgeschlagen"
exit 1

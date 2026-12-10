#!/usr/bin/env bash
# Veröffentlicht docs/ (App) + Daten als verlaufsloser Branch gh-pages.
#   publish.sh            -> Fundgrube-Lauf: besitzt d/ (k/ wird frisch vom Server übernommen)
#   publish.sh none       -> nur App-Dateien (docs/) erneuern, Daten unverändert vom Server
#   publish.sh k a b ...  -> Katalog-/Sortiment-Lauf: besitzt nur die Dateien a, b ... in k/ (alles andere wird frisch übernommen)
# Langlaufende Jobs überschreiben so nie die Daten, die ein anderer Job inzwischen veröffentlicht hat.
set -euo pipefail
cd "${GITHUB_WORKSPACE:-$(pwd)}"
OWN="${1:-d}"; [ $# -gt 0 ] && shift || true
URL="https://x-access-token:${GH_TOKEN}@github.com/${GITHUB_REPOSITORY}.git"
fresh="$(mktemp -d)"
git clone -q --depth 1 -b gh-pages "$URL" "$fresh" 2>/dev/null || mkdir -p "$fresh/d" "$fresh/k"
rm -rf out/pub && mkdir -p out/pub
cp docs/index.html docs/app.js docs/core.js docs/styles.css docs/alt.html docs/app-alt.js docs/styles-alt.css docs/bookmarklet.src.js out/pub/
cp docs/manifest.webmanifest docs/sw.js docs/map.json out/pub/
cp -r docs/icons out/pub/icons
touch out/pub/.nojekyll
# Jede Veröffentlichung bekommt eine eigene Versionsmarke, damit Browser nie eine alte App aus dem Zwischenspeicher nehmen
V="$(git rev-parse --short HEAD 2>/dev/null || date +%s)"
for f in out/pub/index.html out/pub/alt.html; do
  sed -i -E "s#(src|href)=\"(app|app-alt|core)\.js\"#\1=\"\2.js?v=$V\"#g; s#href=\"(styles|styles-alt)\.css\"#href=\"\1.css?v=$V\"#g" "$f"
  # Icons und Manifest ebenfalls mit Versionsmarke (sonst zeigt der Browser alte Icons)
  sed -i -E "s#href=\"(icons/[^\"?]+|manifest\.webmanifest)\"#href=\"\1?v=$V\"#g" "$f"
done
sed -i -E "s#\"src\": \"(icons/[^\"?]+)\"#\"src\": \"\1?v=$V\"#g" out/pub/manifest.webmanifest
[ -d "$fresh/d" ] && cp -r "$fresh/d" out/pub/d
[ -d "$fresh/k" ] && cp -r "$fresh/k" out/pub/k
if [ "$OWN" = none ]; then
  :   # nur die App-Dateien erneuern, alle Daten bleiben wie auf dem Server
elif [ "$OWN" = d ]; then
  rm -rf out/pub/d && cp -r site/d out/pub/d
else
  mkdir -p out/pub/k
  for f in "$@"; do [ -f "site/k/$f" ] && cp -f "site/k/$f" "out/pub/k/$f"; done
fi
[ -d extra ] && cp -r extra/. out/pub/          # z. B. verschluesseltes Handbuch (d/handbuch.bin)
# Verzeichnis aller Datendateien: Grundlage fuer das Komplett-Backup in der App (nur Dateinamen, Inhalte bleiben verschluesselt)
( cd out/pub && find d k -type f -name '*.bin' 2>/dev/null | sort | python3 -c 'import sys,json;print(json.dumps({"files":[l.strip() for l in sys.stdin if l.strip()]}))' > files.json ) || true
cd out/pub
git init -q -b gh-pages
git config user.name "bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A
git commit -q -m "Stand $(date -u +%Y-%m-%dT%H:%MZ)"
git remote add origin "$URL"
for i in 1 2 3; do git push -q -f origin gh-pages && exit 0; sleep 5; done
echo "Veröffentlichen fehlgeschlagen" >&2
exit 1

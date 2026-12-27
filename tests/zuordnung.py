"""Stichprobe gegen IKEA: ZC_PASSWORD=... KATALOG_DATA=<Ordner k> python3 tests/zuordnung.py [Anzahl]
Alles, was als „nicht in Deutschland“ gelten kann, darf bei ikea.de keine Produktseite haben. Endet mit Fehler, wenn doch."""
import random
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from katalog import api, store  # noqa: E402

n = int(sys.argv[1]) if len(sys.argv) > 1 else 200
m, de = store.read_bin("intl.bin"), store.load_db()
offen = sorted(i for i in m["x"] if i[0] != "s" and i not in m["sd"] and m.get("hi", {}).get(i) != "seite" and de.get(i, {}).get("status") != "active")
probe = random.sample(offen, min(n, len(offen)))
with ThreadPoolExecutor(5) as pool:
    ziele = list(pool.map(lambda i: api.redirect(f"https://www.ikea.com/de/de/p/-{i}/") or "", probe))
doch = [(i, m["x"][i][0]) for i, z in zip(probe, ziele) if "/de/de/p/" in z]
gegen = [i for i in random.sample(sorted(i for i, o in de.items() if o["status"] == "active" and i[0] != "s" and o.get("online")), 20)]
with ThreadPoolExecutor(5) as pool:
    da = sum("/de/de/p/" in (z or "") for z in pool.map(lambda i: api.redirect(f"https://www.ikea.com/de/de/p/-{i}/"), gegen))
print(f"{len(probe)} von {len(offen)} geprüft, {len(doch)} doch bei IKEA Deutschland: {doch[:10]}; Gegenprobe: {da} von {len(gegen)} deutschen Artikeln erkannt")
sys.exit(1 if doch or da < 18 or not all(ziele) else 0)

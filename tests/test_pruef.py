import io
import os
import random
import shutil
import tempfile
import unittest


class TestPruefFotos(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        os.environ["KATALOG_DATA"] = self.tmp
        os.environ.setdefault("ZC_PASSWORD", "demo")
        import importlib
        import katalog.store, katalog.pruef, katalog.fotos, katalog.api
        importlib.reload(katalog.store); importlib.reload(katalog.pruef); importlib.reload(katalog.fotos)
        self.store, self.pruef, self.fotos = katalog.store, katalog.pruef, katalog.fotos
        katalog.api.pause = lambda: None
        self.db = {
            "1": {"id": "1", "no": "1", "status": "active", "missing": 2, "price": 10.0, "img": "a.jpg", "last": 0, "cat": "A"},
            "2": {"id": "2", "no": "2", "status": "active", "missing": 2, "price": 20.0, "img": "b.jpg", "last": 1, "cat": "A"},
            "3": {"id": "3", "no": "3", "status": "active", "missing": 0, "price": 30.0, "img": "c.jpg", "last": 0},
            "4": {"id": "4", "no": "4", "status": "gone", "missing": 3, "price": 5.0, "img": "d.jpg", "last": 0},
        }

    def tearDown(self):
        shutil.rmtree(self.tmp); os.environ.pop("KATALOG_DATA", None)

    def test_gegenprobe_verhindert_falsches_auslisten(self):
        items = [{"id": "3", "price": 30.0, "name": "X"}]
        kept = self.pruef.verify_before_gone(self.db, items, {"3"}, fetch=lambda i: 11.0 if i == "1" else None)
        self.assertEqual(kept, ["1"], "Artikel 1 gibt es noch, Artikel 2 nicht")
        self.assertEqual([i["id"] for i in items], ["3", "1"])

    def test_stichprobe_und_abdruck(self):
        n, bad = self.pruef.sample_check(self.db, fetch=lambda i: {"1": 10.0, "2": 19.0, "3": None}[i], rnd=random.Random(1))
        self.assertEqual(n, 3); self.assertEqual(sorted(b[0] for b in bad), ["2", "3"])
        self.pruef.write_snapshot(self.db, "2026-11-29"); self.db["5"] = {"id": "5", "status": "active", "price": 1.0}
        self.pruef.write_snapshot(self.db, "2026-11-30")
        snap = self.store.read_bin("snap-2026-11.bin")
        self.assertEqual(snap["ids"][:3], ["1", "2", "3"], "nur angehängt")
        self.assertEqual(len(snap["days"]["2026-11-29"]), 3); self.assertEqual(snap["days"]["2026-11-30"][-1], 1.0)

    def test_fotos_nur_noetige_und_nichts_doppelt(self):
        from PIL import Image
        b = io.BytesIO(); Image.new("RGB", (900, 900), "white").save(b, "JPEG"); raw = b.getvalue()
        self.fotos.favorites = lambda: {"3"}
        calls = []
        n = self.fotos.run(self.db, "2026-11-29", fetch=lambda k, s: (calls.append((k, s)), raw)[1])
        self.assertEqual(n, 3, "gemerkt (3), letzte Chance (2), ausgelistet (4); nicht 1")
        self.assertIn(("c.jpg", "xl"), calls, "gemerkte zusaetzlich gross")
        idx = self.store.read_bin("img-index.bin")
        self.assertEqual(set(idx), {"b.jpg", "c.jpg", "d.jpg"}); self.assertEqual(idx["c.jpg"], ["2026-11", 1])
        self.assertEqual(self.fotos.run(self.db, "2026-11-30", fetch=lambda k, s: raw), 0, "schon gesichert")
        pack = self.store.read_bin("img-2026-11.bin")
        self.assertLess(len(pack["b.jpg"]), 20000)


if __name__ == "__main__":
    unittest.main()

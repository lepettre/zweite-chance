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

    def test_weg_nur_wenn_suche_und_seite_ihn_nicht_kennen(self):
        a = self.pruef.api; old = (a.fetch_product_json, a.search_article, a.page_exists)
        def fehlt(i): raise FileNotFoundError(i)
        def kaputt(i): raise RuntimeError("unerwartete Antwort")
        try:
            a.fetch_product_json, a.search_article, a.page_exists = fehlt, lambda i: {"salesPrice": {"numeral": 219.0}}, kaputt
            self.assertEqual(self.pruef.live_price("40639489"), 219.0, "JSON fehlt, Suche kennt ihn (KIVIK-Fall vom 24.12.)")
            a.search_article, a.page_exists = lambda i: None, lambda i: True
            self.assertEqual(self.pruef.live_price("1"), self.pruef.NO_PRICE)
            a.fetch_product_json, a.page_exists = lambda i: {"priceNumeral": 729}, lambda i: False
            self.assertIsNone(self.pruef.live_price("s79401429"), "nur die JSON ist stehen geblieben")
            for quelle in ("search_article", "page_exists"):
                a.search_article, a.page_exists = lambda i: None, lambda i: False
                setattr(a, quelle, kaputt)
                self.assertRaises(RuntimeError, self.pruef.live_price, "1")
                checked = []; self.pruef.verify_before_gone(self.db, [{"id": "3", "price": 1.0}], {"3"}, checked=checked)
                self.assertEqual(checked, [], "Fehler heißt ungeprüft, nicht weg")
        finally:
            a.fetch_product_json, a.search_article, a.page_exists = old

    def test_suche_und_seite_mit_unerwartetem_aufbau(self):
        a = self.pruef.api; old = (a.get_json, a.get)
        try:
            a.get_json = lambda *x, **k: {"anders": 1}
            self.assertRaises(RuntimeError, a.search_article, "40639489")
            a.get_json = lambda *x, **k: {"searchResultPage": {"products": {"main": {"items": [{"product": {"id": "1", "gprDescription": {"variants": [{"id": "s40639489"}]}}}]}}}}
            self.assertEqual(a.search_article("40639489")["id"], "s40639489"); self.assertIsNone(a.search_article("99999999"))
            a.get = lambda *x, **k: b"kurz"
            self.assertRaises(RuntimeError, a.page_exists, "40639489")
            a.get = lambda *x, **k: ("IKEA 406.394.89" + "x" * 6000).encode()
            self.assertTrue(a.page_exists("s40639489")); self.assertFalse(a.page_exists("40639488"))
        finally:
            a.get_json, a.get = old

    def test_wiederherstellen_behaelt_verlauf(self):
        self.db["4"].update(log=[["2026-12-24", "gone"]], ph=[["2026-11-24", 5.0]])
        self.db["6"] = {**self.db["4"], "id": "6", "log": [["2026-12-24", "gone"]], "ph": []}
        n = len(self.db)
        self.assertEqual(self.pruef.revive(self.db, "2026-12-25", fetch=lambda i: 6.0 if i == "4" else None), ["4"])
        o = self.db["4"]
        self.assertEqual((o["status"], o["price"], len(self.db)), ("active", 6.0, n))
        self.assertEqual(o["log"], [["2026-12-24", "gone"], ["2026-12-25", "back"]]); self.assertEqual(o["ph"], [["2026-11-24", 5.0], ["2026-12-25", 6.0]])
        self.assertEqual(self.db["6"]["status"], "gone")

    def test_ohne_kategorie_reihum(self):
        db = {i: {"id": i, "status": "active", "missing": 0, "price": 1.0, "ph": [["2026-11-24", 1.0]], "log": []} for i in "abcd"}
        db["z"] = {**db["a"], "id": "z", "cat": "A"}; seen = []
        def lauf(tag, weg="", **k):
            seen.clear(); return self.pruef.check_rest(db, tag, fetch=lambda i: (seen.append(i), None if i in weg else 1.0)[1], workers=1, **k)
        lauf("2026-12-25", n=9); self.assertEqual(sorted(seen), list("abcd"), "z hat eine Kategorie")
        self.assertEqual(lauf("2026-12-26", "a", n=9)["miss"], ["a"])
        self.assertEqual(lauf("2026-12-26", "a", n=9)["n"], 0, "am selben Tag nicht doppelt gezählt"); self.assertEqual(db["a"]["missing"], 1)
        lauf("2026-12-27", "a", n=2); self.assertEqual((seen[0], len(seen)), ("a", 2), "fehlende zuerst"); self.assertEqual(db["a"]["status"], "active")
        self.assertEqual(lauf("2026-12-28", "a", n=1, limit=0)["stopped"], ["a"], "Bremse"); self.assertEqual(db["a"]["status"], "active")
        self.assertEqual(lauf("2026-12-29", "a", n=1)["gone"], ["a"]); self.assertEqual(db["a"]["log"], [["2026-12-29", "gone"]])
        db["e"] = {**db["b"], "id": "e", "missing": 0, "chk": "2026-12-29"}                          # nicht im Seitenverzeichnis: zuerst, ohne Bremse
        lauf("2026-12-29", n=0); seen.clear()
        for t in ("2026-12-30", "2026-12-31", "2027-01-01"): r = lauf(t, "e", n=1, limit=0, pages={"b", "c", "d"}); self.assertEqual(seen, ["e"])
        self.assertEqual((r["gone"], r["stopped"]), (["e"], [])); del db["e"]
        self.assertNotIn("chk", db["z"]); self.assertEqual(len(db), 5)
        def fehler(i): raise RuntimeError("Netz")
        self.assertEqual(self.pruef.check_rest(db, "2026-12-30", fetch=fehler)["n"], 0); self.assertEqual(db["b"]["missing"], 0)
        self.pruef.check_rest(db, "2026-12-31", fetch=lambda i: 2.5); self.assertEqual(db["b"]["ph"][-1], ["2026-12-31", 2.5])

    def test_bremse_und_meldung(self):
        ids = [str(i) for i in range(150)]
        self.assertEqual(len(self.pruef.suspicious_gone(ids, ids, ids[:20])), 130); self.assertEqual(self.pruef.suspicious_gone(ids, ids, ids[:60]), [])
        self.assertEqual(self.pruef.alarm(100, [1] * 4, [], []), "")
        self.assertIn("7 von 100", self.pruef.alarm(100, [1] * 7, [], [])); self.assertIn("130 Artikel", self.pruef.alarm(100, [], [1] * 130, [])); self.assertIn("nur 10", self.pruef.alarm(10, [], [], []))

    def test_tests_kennen_keine_echten_zugaenge(self):
        import subprocess, sys
        env = {**os.environ, "TELEGRAM_BOT_TOKEN": "x", "TELEGRAM_CHAT_ID": "x", "WORKER_URL": "https://x.invalid"}
        code = "import tests, os; print([k for k in ('TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID', 'WORKER_URL') if k in os.environ])"
        out = subprocess.run([sys.executable, "-c", code], env=env, capture_output=True, text=True, cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        self.assertEqual(out.stdout.strip(), "[]", out.stderr)


if __name__ == "__main__":
    unittest.main()

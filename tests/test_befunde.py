import json, os, tempfile, unittest
from pathlib import Path
from unittest import mock

from tracker import befunde, crypto


class Befunde(unittest.TestCase):
    def test_oeffnen_aendern_beheben_behaelt_alles(self):
        s, g = befunde.zusammen({}, {"pruefung:fundgrube": ["a"], "lauf:Abruf": None}, "t1"); self.assertTrue(g); self.assertEqual(len(s["liste"]), 1)
        s, g = befunde.zusammen(s, {"pruefung:fundgrube": ["a"]}, "t2"); self.assertFalse(g)
        s, g = befunde.zusammen(s, {"pruefung:fundgrube": ["b"]}, "t3"); self.assertEqual(s["liste"][0]["frueher"], [{"bis": "t3", "text": ["a"]}])
        s, g = befunde.zusammen(s, {"pruefung:ansichten": None}, "t4"); self.assertIsNone(s["liste"][0]["bis"], "andere Teile sagen nichts darüber")
        s, g = befunde.zusammen(s, {"pruefung:fundgrube": None}, "t5"); self.assertEqual((s["liste"][0]["bis"], g), ("t5", True))
        s, _ = befunde.zusammen(s, {"pruefung:fundgrube": ["c"]}, "t6"); self.assertEqual(len(s["liste"]), 2)

    def test_laeufe(self):
        self.assertEqual(befunde.laeufe({"Abruf": "success", "Katalog": "failure", "Länder": "cancelled", "Fremd": "failure"}), {"lauf:Abruf": None, "lauf:Katalog": ["Der letzte Lauf für Sortiment Deutschland ist fehlgeschlagen."]})

    def test_ablauf_verschluesselt(self):
        with tempfile.TemporaryDirectory() as t, mock.patch.dict(os.environ, {"ZC_PASSWORD": "probe"}):
            t = Path(t); (t / "e").mkdir(); (t / "log").write_text("390px: kat X: 5 statt 4\nBildschirm: a\n"); (t / "l.json").write_text(json.dumps({"Abruf": "success"}))
            befunde.main(["teil", "seiten-1", str(t / "log"), "befund", str(t / "e/a.bin")]); befunde.main(["teil", "code", str(t / "fehlt"), "ok", str(t / "e/b.bin")])
            self.assertNotIn(b"statt", (t / "e/a.bin").read_bytes())
            z = t / "neu/befunde.bin"; befunde.main(["sammeln", str(t / "e"), str(t / "l.json"), str(t / "gibtsnicht"), str(z)])
            d = crypto.open_(z.read_bytes(), crypto.key_from_env()); self.assertEqual([(e["was"], e["text"]) for e in d["liste"]], [("pruefung:seiten-1", ["390px: kat X: 5 statt 4"])])
            befunde.main(["sammeln", str(t / "e"), str(t / "l.json"), str(z), str(t / "zwei.bin")]); self.assertFalse((t / "zwei.bin").exists(), "unverändert wird nicht veröffentlicht")

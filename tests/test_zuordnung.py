"""Zuordnung: was dasselbe Produkt ist, was es in Deutschland gibt oder gab, wie es auf Deutsch heißt, und dass Nachgeholtes nie neu ist."""
import unittest
from unittest import mock

from katalog import api, arten, hier, laender, nachholen


def o(name, kind, foto="", **k):
    return {"status": "active", "name": name, "kind": kind, "img": f"https://www.ikea.com/x/images/products/a__1_{foto}_s5.jpg" if foto else "",
            "vars": "", "pa": "", "slug": "", "price": 5.0, "first_seen": "2026-11-25", "log": [], "ph": [], **k}


class Zuordnung(unittest.TestCase):
    def test_serie_ist_kein_produkt(self):
        """SYMFONISK: Rahmen, Kabel und Schirm heißen gleich und stehen im selben Bereich, sind aber drei Produkte"""
        sa = {"00000001": o("SYMFONISK", "Picture frame with WiFi speaker", "pe1", pa="Sound"), "00000002": o("SYMFONISK", "Power cord", "pe2", pa="Sound"), "00000003": o("SYMFONISK", "Shade", "pe3", pa="Sound")}
        self.assertEqual(len(set(laender.same_product({"sa": sa}, {}).values())), 3)

    def test_andere_nummer_gleiches_foto(self):
        """YTBERG: in Saudi-Arabien andere Nummer, andere Sprache, dasselbe Foto"""
        de = {"00516819": o("YTBERG", "Schrankbeleuchtung", "pe845082", pa="Integrated lighting")}
        sa = {"10516833": o("YTBERG", "LED cabinet lighting", "pe845082", pa="Integrated lighting")}
        self.assertEqual(laender.siblings_de(laender.same_product({"sa": sa}, de), de, {"10516833": 1}), {"10516833": "00516819"})

    def test_varianten_reichen_als_beleg(self):
        de = {"00516819": o("YTBERG", "Schrankbeleuchtung", "pe1")}
        sa = {"10516833": o("YTBERG", "LED cabinet lighting", "pe2", vars="00516819")}
        self.assertEqual(laender.siblings_de(laender.same_product({"sa": sa}, de), de, {"10516833": 1}), {"10516833": "00516819"})

    def test_foto_allein_reicht_nicht(self):
        """Bezug für Hocker und Bezug für Sofa zeigen bei IKEA dasselbe Bild; Bettwäsche verschiedener Namen auch"""
        de = {"00000001": o("VIMLE", "Bezug für Hocker", "pe9"), "00000002": o("VIMLE", "Bezug 3er-Sofa", "pe9"), "00000003": o("KIVIK", "Bezug für Hocker", "pe9")}
        self.assertEqual(len(set(laender.same_product({}, de).values())), 3)

    def test_gleiche_oertliche_nummer_anderer_name(self):
        de = {"00000001": o("LACK", "Regal")}
        jp = {"00000009": o("BILLY", "本棚", vars="00000001")}
        self.assertEqual(laender.siblings_de(laender.same_product({"jp": jp}, de), de, {"00000009": 1}), {})

    def test_uebersetzung(self):
        self.assertEqual(arten.german("LED bulb B22 806 lumen"), "LED-Leuchtmittel B22 806 lm")
        self.assertEqual(arten.german("Towel, set of 6"), "Handtuch, 6 Stück")
        self.assertEqual(arten.german("12-piece service"), "Service, 12-teilig")
        self.assertEqual(arten.german("換気扇用飾りパイプ"), "Zierrohr für Dunstabzug")
        self.assertEqual(arten.german("Flux capacitor"), "", "Unbekanntes wird nicht geraten")

    def test_kuechenschraenke_und_fruehere(self):
        self.assertEqual([arten.german(x) for x in ("Base cab f hob/2 fronts", "Corner base cab w drawer", "Gabinete alto 2 puertas", "ハイキャビネット 棚板/扉3枚付き", "Hanger for door/wall")],
                         ["Unterschrank", "Eckunterschrank", "Hochschrank", "Hochschrank", ""])

    def test_hier_ausgelistet_ist_nicht_nie_dagewesen(self):
        """KOMPISHÄNG: hier ausgelistet, im Ausland unter anderer Nummer, in Australien früher unter einer dritten"""
        de = {"20628806": o("KOMPISHÄNG", "Aufhänger für Tür", "pe1009455", status="gone", pa="Hooks")}
        at = {"70628804": o("KOMPISHÄNG", "Aufhänger für Tür", "pe1009455", pa="Hooks")}
        g = laender.same_product({"at": at}, de)
        self.assertEqual(laender.siblings_de(g, de, {"70628804": 1}), {})
        self.assertEqual(laender.siblings_de(g, de, {"70628804": 1}, "gone"), {"70628804": "20628806"})

    def test_weltweite_nummer(self):
        """IKEA Deutschland nennt die weltweite Nummer; ohne Angabe zählt die örtliche Nummer eines anderen Landes, nur bei gleichem Namen"""
        eins = {"de": "20628806", "welt": "70628804"}
        mit = lambda name, art, mass, **k: {**o(name, art, "", **k), "measure": mass}
        ort = lambda name, art, mass, nr: {**mit(name, art, mass), "slug": f"https://www.ikea.com/at/de/p/x-{nr}/"}
        de = {eins["de"]: mit("KOMPISHÄNG", "Aufhänger", "55 cm", status="gone"), "30608879": {**mit("ÄNGSLILJA", "Bettwäsche", "140x200/80x80 cm"), "glob": "70608882"},
              "40608888": {**mit("ÄNGSLILJA", "Bettwäsche", "155x220/80x80 cm"), "glob": "70608882"}, "11111111": mit("BILLY", "Regal", "80 cm")}
        dbs = {"at": {eins["welt"]: ort("KOMPISHÄNG", "Haken", "55 cm", eins["de"]), "22222222": ort("KALLAX", "Regal", "80 cm", "11111111")},
               "se": {"70608882": ort("ÄNGSLILJA", "Påslakan", "150x200/50x60 cm", "70608882")}}
        g = laender.german_numbers(dbs, de)
        self.assertEqual(g, {"70628804": ["20628806"], "70608882": ["30608879", "40608888"]})
        gruppe = laender.same_product(dbs, de)
        self.assertEqual(gruppe["70628804"], gruppe["20628806"])
        self.assertEqual(len({gruppe[i] for i in ("70608882", "30608879", "40608888")}), 1)
        self.assertNotEqual(gruppe["22222222"], gruppe["11111111"])
        self.assertEqual(laender.same_article(g, dbs, de), {"70628804": "20628806"})      # Bettwäsche in anderer Landesgröße: kein Preisvergleich

    def test_laeuft_aus(self):
        dbs = {"sg": {"1": o("VALLHORN", "x", last=1)}, "cl": {"1": o("VALLHORN", "x", tag="DISCONTINUED_PRODUCT")}, "se": {"1": o("VALLHORN", "x")}}
        self.assertEqual(laender.running_out(dbs, {"1": 1}), {"1": ["sg", "cl"]})


class Hier(unittest.TestCase):
    LEER = "https://www.ikea.com/de/de/cat/produkte-products/"

    def pruefe(self, ziele, bekannt=None, ids=("00000001", "00000002", "00000003")):
        geschrieben = {}
        with mock.patch.object(hier.store, "read_bin", return_value=dict(bekannt or {})), mock.patch.object(hier.store, "write_bin", side_effect=lambda n, d: geschrieben.update({n: d})):
            got = hier.check(list(ids), "2026-12-27", fetch=lambda u: ziele(u.rstrip("/").split("-")[-1]))
        return got, geschrieben

    def test_befunde(self):
        ziel = {"00000001": "https://www.ikea.com/de/de/p/bagarudden-00000001/", "00000002": "https://www.ikea.com/de/de/cat/symfonisk-serie-60288/"}
        got, _ = self.pruefe(lambda n: ziel.get(n, self.LEER))
        self.assertEqual([got[i][1] for i in ("00000001", "00000002", "00000003")], ["seite", "war", ""])

    def test_belegtes_bleibt_belegt(self):
        got, _ = self.pruefe(lambda n: self.LEER, {"00000001": ["2026-12-20", "seite"]})
        self.assertEqual(got["00000001"], ["2026-12-27", "war"])

    def test_ungewohnte_antwort_ergibt_keinen_befund(self):
        got, geschrieben = self.pruefe(lambda n: "https://www.ikea.com/de/de/p/x/")
        self.assertEqual((got, geschrieben), ({}, {}))

    def test_sperre_haelt_an(self):
        def ziel(n):
            if n in ("00000001", "00000002", "00000003"):
                raise api.Blocked("429")
            return self.LEER
        self.assertEqual(self.pruefe(ziel)[0], {})


class Nachholen(unittest.TestCase):
    def satz(self, i, **k):
        return {"id": i, "no": i, "type": "ART", "name": "ALSTERN", "kind": "Badematte", "measure": "", "slug": f"https://www.ikea.com/de/de/p/alstern-{i}/", "img": "https://www.ikea.com/de/de/images/products/a_pe1_s5.jpg",
                "cat": "Bad", "price": 7.99, "prev": None, "vfrom": "", "vto": "", "tag": "", "last": 0, "online": 1, "col": "blau", "ctx": "", "rating": 0, "rcount": 0, "hfb": "", "pa": "", "nvar": 2, "vars": "", "chk": "", "cur": "EUR", **k}

    def lauf(self, first):
        db = {"00000001": o("ALSTERN", "Badematte", id="00000001", vars="00000002,00000003", missing=0),
              "00000003": o("ALSTERN", "", id="00000003", status="stub", first_seen="2026-12-20", price=0.0, missing=0)}
        with mock.patch.object(api, "pause"):
            r = nachholen.run(db, "2026-12-27", {"00000004": ["2026-12-27", "seite"], "00000005": ["2026-12-27", "war"]}, first, "2026-12-01", fetch=lambda i: [self.satz(i)], price=lambda i: None)
        return db, r

    def test_fehlende_farben_und_seiten(self):
        db, r = self.lauf(True)
        self.assertEqual(r["found"], ["00000002", "00000003", "00000004"])
        self.assertEqual(db["00000002"]["slug"], "alstern-00000002")
        self.assertNotIn("cur", db["00000002"])
        self.assertTrue(laender.caught_up(db["00000002"]), "gab es schon, war nur nicht erfasst")
        self.assertFalse(laender.caught_up(db["00000003"]), "Seite tauchte erst nach dem Startbestand auf")
        self.assertEqual((db["00000003"]["status"], db["00000003"]["first_seen"], db["00000003"]["ph"]), ("active", "2026-12-20", [["2026-12-27", 7.99]]))
        self.assertNotIn("00000005", db)

    def test_spaeter_ist_neues_neu(self):
        self.assertFalse(laender.caught_up(self.lauf(False)[0]["00000002"]))

    def test_nachgeholtes_meldet_nichts(self):
        from tracker import subs
        db, _ = self.lauf(True)
        for i, x in db.items():
            x.setdefault("id", i)
        self.assertEqual([x["id"] for art, x in subs.catalog_events(db, "2026-12-27", "2026-12-01") if art == "neu"], [])


if __name__ == "__main__":
    unittest.main()

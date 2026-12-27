"""Länder: alle Farben und Größen erfassen, nichts Vorhandenes als weg zählen, Nachgeholtes nie als neu melden."""
import json
import unittest
from pathlib import Path
from unittest import mock

from katalog import api, laender, model


def artikel(no, name="KIVIK", preis=10.0, varianten=(), oertlich=None):
    o = oertlich or no
    return {"id": o, "itemNo": o, "itemNoGlobal": no, "itemType": "ART", "name": name, "typeName": "Sofa",
            "pipUrl": f"https://www.ikea.com/fr/fr/p/x-{o}/", "salesPrice": {"numeral": preis, "currencyCode": "EUR"},
            "categoryPath": [{"name": "Sofas", "key": "1"}], "validDesignText": "blau",
            "gprDescription": {"numberOfVariants": len(varianten), "variants": list(varianten)}}


A, B, C, D = "10000001", "10000002", "10000003", "10000004"


class Laender(unittest.TestCase):
    def test_varianten_werden_erfasst(self):
        got = laender.with_variants(artikel(A, varianten=[artikel(B, preis=12.0), artikel(C, oertlich="20000003")]), "fr", "fr")
        self.assertEqual([r["id"] for r in got], [A, B, C])
        self.assertEqual(got[1]["price"], 12.0)
        self.assertEqual(got[1]["cat"], got[0]["cat"])            # Kategorie gilt für das ganze Produkt
        self.assertEqual(set(got[1]["vars"].split(",")), {A, C}, "Geschwister mit weltweiter Nummer")
        self.assertEqual(laender.local_id(got[2]), "20000003")

    def rest(self, db, items, seiten, suche, **k):
        with mock.patch.object(laender, "PAGES_MIN", 0), mock.patch.object(api, "pause"), \
             mock.patch.object(laender, "page_ids", return_value=set(seiten)), mock.patch.object(laender, "fetch_number", side_effect=suche):
            return laender.fill_rest("fr", "fr", db, items, "2026-12-27", workers=1, **k)

    def satz(self, no, status="active", missing=0):
        r = laender.with_variants(artikel(no), "fr", "fr")[0]
        return {**r, "first_seen": "2026-11-26", "last_seen": "2026-12-26", "status": status, "missing": missing, "ph": [["2026-11-26", 10.0]], "log": []}

    def test_seite_schuetzt_vor_falschem_auslisten(self):
        db = {i: self.satz(i) for i in (A, B)}
        items = laender.with_variants(artikel(A), "fr", "fr")
        suche = lambda c, l, i: laender.with_variants(artikel(i), "fr", "fr")
        more, offen = self.rest(db, items, {A, B, C}, suche)
        self.assertEqual(({r["id"] for r in more}, offen), ({B, C}, 0))
        for _ in range(3):
            model.merge(db, items + more, "2026-12-27", True)
        self.assertEqual(db[B]["status"], "active")

    def test_wirklich_weg_wird_ausgelistet(self):
        db = {i: self.satz(i) for i in (A, B, D)}
        items = laender.with_variants(artikel(A), "fr", "fr")
        for _ in range(3):                                          # B: keine Seite; D: Seite bleibt stehen, die Suche kennt es nicht mehr
            more, _o = self.rest(db, items, {A, D}, lambda c, l, i: [])
            model.merge(db, items + more, "2026-12-27", True)
        self.assertEqual((db[B]["status"], db[D]["status"]), ("gone", "gone"))

    def test_fehler_heisst_nie_weg(self):
        db = {A: self.satz(A), B: self.satz(B, missing=2)}
        items = laender.with_variants(artikel(A), "fr", "fr")
        def kaputt(c, l, i): raise RuntimeError("Netz")
        more, _ = self.rest(db, items, {A, B}, kaputt)
        model.merge(db, items + more, "2026-12-27", True)
        self.assertEqual(db[B]["status"], "active")

    def test_geschwister_in_deutschland(self):
        db = {A: {**self.satz(A), "vars": f"{B},20000003"}, C: {**self.satz(C), "slug": "https://www.ikea.com/au/en/p/x-20000003/"}, D: self.satz(D)}
        self.assertEqual(laender.siblings_de(laender.same_product({"au": db}, {B: {"status": "active", "name": "KIVIK"}}), {B: {"status": "active", "name": "KIVIK"}}, {A: 1, C: 1, D: 1}), {A: B, C: B})
        self.assertEqual(laender.siblings_de(laender.same_product({"au": db}, {B: {"status": "gone"}}), {B: {"status": "gone"}}, {A: 1, C: 1, D: 1}), {})

    def test_farbwechsel_in_der_liste_ist_nicht_neu(self):
        alt, tausch, neu = self.satz(A), {**self.satz(B), "first_seen": "2026-12-05", "vars": A, "tag": "NEW_PRODUCT"}, {**self.satz(C), "first_seen": "2026-12-05", "tag": "NEW_PRODUCT"}
        index = {"countries": {"fr": {"lang": "fr", "cur": "EUR", "full": "2026-12-27"}}}
        for spaeter, soll in ((False, {C}), (True, {B, C})):      # nach der vollständigen Erfassung ist auch eine neue Farbe wirklich neu
            if spaeter:
                tausch["first_seen"] = "2026-12-29"
            db = {A: alt, B: tausch, C: neu}
            with mock.patch.object(laender.store, "read_bin", side_effect=lambda n, *a: model.pack(db) if n == "intl-fr.bin" else {"baseline_until": "2026-12-01"}):
                self.assertEqual(set(laender.build_matrix(index, {})["fs"]), soll)

    def neue(self, db, full=""):
        index = {"countries": {"fr": {"lang": "fr", "cur": "EUR", "full": full}}}
        with mock.patch.object(laender.store, "read_bin", side_effect=lambda n, *a: model.pack(db) if n == "intl-fr.bin" else {"baseline_until": "2026-12-01"}):
            return set(laender.build_matrix(index, {})["fs"])

    def test_einzelner_umzug_setzt_den_startbestand_nicht_zurueck(self):
        zog = lambda i, tag: {**self.satz(D, "moved"), "id": i, "no": i, "log": [[tag, "weiter unter " + i]]}
        db = {A: self.satz(A), C: {**self.satz(C), "first_seen": "2026-12-05", "tag": "NEW_PRODUCT"},
              "l1": zog("l1", "2026-12-02"), "l2": zog("l2", "2026-12-02"), "l3": zog("l3", "2026-12-27")}
        self.assertEqual(self.neue(db), {C})                      # die große Umstellung war am 02.12., nicht der einzelne Nachzügler
        db[C]["first_seen"] = "2026-12-02"
        self.assertEqual(self.neue(db), set())

    def test_vor_der_vollstaendigen_erfassung_nur_mit_ikeas_kennzeichnung(self):
        db = {A: self.satz(A), C: {**self.satz(C), "first_seen": "2026-12-05"}}
        self.assertEqual((self.neue(db), self.neue(db, "2026-12-04")), (set(), {C}))

    def test_nachgeholtes_ist_nicht_neu_und_verlauf_beginnt_danach(self):
        alt, nach, neu = self.satz(A), self.satz(B), self.satz(C)
        nach.update(first_seen="2026-12-27", log=[["2026-12-27", "nachgeholt"]])
        neu.update(first_seen="2026-12-29")
        weg = {**self.satz(D, "gone"), "log": [["2026-12-13", "gone"], ["2026-12-15", "back"], ["2026-12-30", "gone"]]}
        db = {A: alt, B: nach, C: neu, D: weg}
        index = {"countries": {"fr": {"lang": "fr", "cur": "EUR", "full": "2026-12-27"}}}
        with mock.patch.object(laender.store, "read_bin", side_effect=lambda n, *a: model.pack(db) if n == "intl-fr.bin" else {"baseline_until": "2026-12-01"}):
            m, h = laender.build_matrix(index, {}), laender.build_history(index, {})
        self.assertEqual(m["fs"], {C: {"fr": "2026-12-29"}})
        self.assertEqual([(h["days"][t], i, art) for t, i, art, *_ in h["ev"]["fr"]], [("2026-12-29", C, 0), ("2026-12-30", D, 1)])
        self.assertEqual((h["fr"]["fr"][D][1], h["x"][D][0]), (10.0, "KIVIK"))


if __name__ == "__main__":
    unittest.main()

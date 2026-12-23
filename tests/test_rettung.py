"""Zusammenführen zweier Stände: Vergangenheit aus dem alten, Gegenwart aus dem neuen, nichts fällt weg."""
import unittest
from katalog import rettung as r


def art(price, day, status="active", ph=None, log=None, cat="x", **k):
    return {"id": "1", "price": price, "first_seen": day, "last_seen": day, "status": status, "missing": 0, "ph": ph or [[day, price]], "log": log or [], "cat": cat, **k}


class TestRettung(unittest.TestCase):
    def test_verlauf_und_erstdatum_bleiben(self):
        m = r.merge_items({"1": art(8, "2026-11-24", ph=[["2026-11-24", 10], ["2026-12-01", 8]])}, {"1": art(7, "2026-12-19", ph=[["2026-12-19", 8], ["2026-12-22", 7]])})["1"]
        self.assertEqual(m["first_seen"], "2026-11-24"); self.assertEqual(m["price"], 7)
        self.assertEqual(m["ph"], [["2026-11-24", 10], ["2026-12-01", 8], ["2026-12-22", 7]], "gleicher Preis ist keine Änderung")

    def test_nur_alt_nur_neu_ausgelistet(self):
        m = r.merge_items({"1": art(1, "2026-11-24"), "2": art(2, "2026-11-24", status="gone", log=[["2026-12-01", "gone"]]), "s3": art(3, "2026-11-24", cat="")},
                          {"2": art(2, "2026-12-19"), "4": art(4, "2026-12-20")})
        self.assertEqual(set(m), {"1", "2", "s3", "4"})
        self.assertEqual(m["1"]["missing"], 2, "nächster Lauf macht die Gegenprobe"); self.assertEqual(m["s3"]["missing"], 0)
        self.assertEqual(m["2"]["status"], "active"); self.assertEqual([e[1] for e in m["2"]["log"]], ["gone", "back"])

    def test_angebote(self):
        def off(status, last, ph, log=(), gone=None, first="2026-11-05T10:00:00+00:00"):
            return {"id": "u", "status": status, "last_seen": last, "gone_at": gone, "price_history": ph, "log": [list(x) for x in log], "first_seen": first, "reappear_count": 0, "price": ph[-1][1]}
        t0, t1, t2 = "2026-11-05T10:00:00+00:00", "2026-12-18T19:06:01+00:00", "2026-12-18T20:06:20+00:00"
        alt = {"a": off("active", t1, [[t0, 5]]), "b": off("active", t1, [[t0, 5], ["2026-12-01T00:00:00+00:00", 4]]), "c": off("gone", "2026-12-02T00:00:00+00:00", [[t0, 9]], [["2026-12-02T01:00:00+00:00", "gone"]], "2026-12-02T00:00:00+00:00")}
        neu = {"b": off("active", "2026-12-23T19:00:00+00:00", [[t2, 4], ["2026-12-20T00:00:00+00:00", 3]], first=t2), "c": off("gone", t0, [[t0, 9]], [["2026-12-18T21:06:00+00:00", "gone"]], t0), "d": off("active", t2, [[t2, 1]], first=t2)}
        m = r.merge_offers(alt, neu)
        self.assertEqual((m["a"]["status"], m["a"]["gone_at"]), ("gone", t1)); self.assertEqual([p for _, p in m["b"]["price_history"]], [5, 4, 3])
        self.assertEqual(m["c"], alt["c"], "nie wieder gesehen: alter Eintrag unverändert"); self.assertIn("d", m)

    def test_verfuegbarkeit(self):
        from katalog.sortiment import from_bits, to_bits
        alt = {"ids": ["a", "b"], "stores": [{"id": "9", "n": 2}], "range": {"9": to_bits([True, True])}, "stock": {"9": to_bits([True, False])}, "snapshots": ["2026-12-05"]}
        neu = {"ids": ["b", "c"], "stores": [{"id": "9", "n": 2}], "range": {"9": to_bits([False, True])}, "stock": {"9": to_bits([False, True])}, "snapshots": ["2026-12-21"]}
        m = r.merge_range(alt, neu)
        self.assertEqual(m["ids"], ["a", "b", "c"]); self.assertEqual(from_bits(m["range"]["9"], 3), [True, False, True]); self.assertEqual(m["snapshots"], ["2026-12-05", "2026-12-21"])


if __name__ == "__main__":
    unittest.main()

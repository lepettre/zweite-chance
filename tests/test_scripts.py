"""Holen und Veröffentlichen: Ein Ausfall von GitHub darf den Bestand nie überschreiben (18.12.2026)."""
import os, shutil, subprocess, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def sh(*cmd, cwd=None, env=None):
    return subprocess.run(cmd, cwd=cwd, env=env, capture_output=True, text=True)


class TestVeroeffentlichen(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp()); self.remote = self.tmp / "remote.git"; self.ws = self.tmp / "ws"
        sh("git", "init", "-q", "--bare", str(self.remote))
        self.ws.mkdir(); shutil.copytree(ROOT / "scripts", self.ws / "scripts"); shutil.copytree(ROOT / "docs", self.ws / "docs")
        self.env = {**os.environ, "GITHUB_WORKSPACE": str(self.ws), "SITE_URL": f"file://{self.remote}", "SITE_WAITS": "0 0",
                    "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1"}
        self.stand({"d/meta.bin": "m" * 50, "d/current.bin": "c" * 500, "d/a-2026-11.bin": "a" * 500, "k/items.bin": "i" * 900, "k/details.bin": "x" * 900})

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def stand(self, files):
        w = Path(tempfile.mkdtemp(dir=self.tmp))
        for n, t in files.items():
            (w / n).parent.mkdir(parents=True, exist_ok=True); (w / n).write_text(t)
        for c in (["init", "-q", "-b", "gh-pages"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x"],
                  ["push", "-qf", f"file://{self.remote}", "gh-pages"]):
            sh("git", *c, cwd=w, env=self.env)

    def run_(self, script, *args, **env):
        return sh("bash", f"scripts/{script}", *args, cwd=self.ws, env={**self.env, **env})

    def inhalt(self, name):
        return sh("git", "show", f"gh-pages:{name}", cwd=self.remote).stdout

    def kopf(self):
        return sh("git", "rev-parse", "gh-pages", cwd=self.remote).stdout

    def test_holen(self):
        self.assertEqual(self.run_("fetch_site.sh").returncode, 0)
        self.assertEqual((self.ws / "site/k/items.bin").read_text(), "i" * 900)

    def test_ausfall_beim_holen_bricht_ab(self):
        r = self.run_("fetch_site.sh", SITE_URL="file:///gibt/es/nicht")
        self.assertNotEqual(r.returncode, 0, "Verbindungsfehler ist kein erster Lauf"); self.assertFalse((self.ws / "site").exists())

    def test_unvollstaendiger_stand_bricht_ab(self):
        self.stand({"d/meta.bin": "m", "d/current.bin": "c"})
        self.assertNotEqual(self.run_("fetch_site.sh").returncode, 0)

    def test_fehlender_branch_nur_mit_ausdruecklichem_wunsch(self):
        sh("git", "update-ref", "-d", "refs/heads/gh-pages", cwd=self.remote)
        self.assertNotEqual(self.run_("fetch_site.sh").returncode, 0)
        self.assertEqual(self.run_("fetch_site.sh", FIRST_RUN="1").returncode, 0)

    def test_app_kommt_nur_aus_dem_app_lauf(self):
        app = {f: "SERVER" for f in ("index.html", "app.js", "core.js", "styles.css", "neubau.html", "n/app.js")}
        self.stand({**app, "d/meta.bin": "m" * 50, "d/current.bin": "c" * 500, "k/items.bin": "i" * 900})
        self.run_("fetch_site.sh")
        for lauf in (("publish.sh",), ("publish.sh", "k", "items.bin"), ("publish.sh", "extra")):
            r = self.run_(*lauf); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
            self.assertEqual((self.inhalt("app.js"), self.inhalt("n/app.js")), ("SERVER", "SERVER"), lauf)
        r = self.run_("publish.sh", "none"); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotEqual(self.inhalt("app.js"), "SERVER")

    def test_veroeffentlichen_uebernimmt_nur_eigene_dateien(self):
        self.run_("fetch_site.sh"); (self.ws / "site/k/items.bin").write_text("I" * 950); (self.ws / "site/k/details.bin").write_text("alt")
        self.stand({"d/meta.bin": "m" * 50, "d/current.bin": "C" * 510, "d/a-2026-11.bin": "a" * 500, "k/items.bin": "i" * 900, "k/details.bin": "x" * 900})
        r = self.run_("publish.sh", "k", "items.bin"); self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.inhalt("k/items.bin"), "I" * 950); self.assertEqual(self.inhalt("k/details.bin"), "x" * 900)
        self.assertEqual(self.inhalt("d/current.bin"), "C" * 510, "fremde Dateien vom Server")

    def test_leerer_stand_wird_nie_veroeffentlicht(self):
        vor = self.kopf()
        (self.ws / "site/d").mkdir(parents=True); (self.ws / "site/d/meta.bin").write_text("m"); (self.ws / "site/d/current.bin").write_text("c")
        self.assertNotEqual(self.run_("publish.sh").returncode, 0, "Archivdatei fehlt"); self.assertEqual(self.kopf(), vor)
        (self.ws / "site/d/a-2026-11.bin").write_text("a")
        self.assertNotEqual(self.run_("publish.sh").returncode, 0, "Bestand bricht ein"); self.assertEqual(self.kopf(), vor)

    def test_ausfall_beim_veroeffentlichen(self):
        self.run_("fetch_site.sh"); vor = self.kopf()
        self.assertNotEqual(self.run_("publish.sh", SITE_URL="file:///gibt/es/nicht").returncode, 0); self.assertEqual(self.kopf(), vor)

    def test_einzelne_datei_darf_nicht_einbrechen(self):
        gross = {"d/meta.bin": "m" * 50, "d/current.bin": "c" * 500, "d/a-2026-11.bin": "a" * 500, "k/items.bin": "i" * 30000, "k/details.bin": "x" * 900000}
        self.stand(gross); self.run_("fetch_site.sh"); vor = self.kopf()
        (self.ws / "site/k/items.bin").write_text("i" * 21000)
        self.assertNotEqual(self.run_("publish.sh", "k", "items.bin").returncode, 0); self.assertEqual(self.kopf(), vor)

    def test_rettung_nur_auf_unveraendertem_server(self):
        self.run_("fetch_site.sh"); (self.ws / "site/k/neu.bin").write_text("n"); (self.ws / "site/d/a-2026-12.bin").write_text("b" * 100)
        self.assertEqual(self.run_("publish.sh", "alles").returncode, 0); self.assertEqual(self.inhalt("k/neu.bin"), "n")
        vor = self.kopf(); (self.ws / "site/k/neu.bin").write_text("nn")
        self.assertNotEqual(self.run_("publish.sh", "alles").returncode, 0, "Server inzwischen geändert"); self.assertEqual(self.kopf(), vor)


if __name__ == "__main__":
    unittest.main()

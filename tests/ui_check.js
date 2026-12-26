// Seitenprüfung vor jeder Veröffentlichung: jede Seite am Handy und am Rechner öffnen.
//   ZC_PASSWORD=... node tests/ui_check.js <Ordner mit veröffentlichtem Stand> [index.html entwurf.html]
// Meldet: breiter als der Bildschirm, JavaScript-Fehler, leere Seiten, "undefined"/"NaN" im Text.
// Die Breite wird gegen die feste Gerätebreite gemessen: innerWidth wächst am Handy mit und verdeckt den Fehler.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium, devices } = require("playwright");
const dir = path.resolve(process.argv[2] || "docs"), files = process.argv.slice(3).length ? process.argv.slice(3) : ["index.html"];
const names = ["SPEGELBLANKT", "KLOLANKE", "STYRSTRECK", "UNDERSEGEL", "LANGER PRODUKTNAME", "NOCH EINER", "UND NOCH EINER"];
const rules = [...names.map((v, i) => ({ id: `rtest0000a${i}`, name: `Alarm: ${v}`, enabled: true, notify: true, keywords: [v], alarm: { v, since: "2026-12-01" } })),
  { id: "rtest0000b1", name: "Regal", enabled: true, notify: true, keywords: ["Ivar"], stores: [] }, { id: "rtest0000b2", name: "KALLAX 802.758.87", enabled: true, article_numbers: ["80275887"] }];
const H = ["start", "merkliste", "fundgrube", "sortiment", "timemachine", "suche", "einstellungen", "daten", "benachrichtigungen", ..."sortiment exklusiv neuwelt preise laender regionen spannen kaufkraft serien kollektionen designer maerkte fundgrube farben".split(" ").map((b) => `analyse?b=${b}`),
  "gruppe?t=serie&n=IVAR", "gruppe?t=des&n=Ola%20Wihlborg", "land?cc=pl", "markt?id=146", "artikel?id=90589340", "ausland?id=10638815", "produkt?art=80515509"];
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" }[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise((ok) => srv.listen(0, ok)); const port = srv.address().port, b = await chromium.launch(), bad = [];
  await Promise.all(files.flatMap((f) => [390, 1330].map(async (w) => {
    const c = await b.newContext({ ...(w === 390 ? devices["iPhone 13"] : { viewport: { width: w, height: 900 } }), deviceScaleFactor: 1, serviceWorkers: "block" }), p = await c.newPage(); let at = "Anmeldung";
    await c.addInitScript(() => localStorage.setItem("zc.mymarkets", JSON.stringify(["146", "324", "325"])));
    const say = (t) => bad.push(`${f} ${w}px ${at}: ${t}`); p.on("pageerror", (e) => say(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text())) say(m.text().slice(0, 200)); });
    await p.route("**/*workers.dev/**", (r) => r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, contentType: "application/json", body: JSON.stringify(r.request().url().includes("history") ? [] : { rules, groups: {} }) }));
    await p.route(/ikea\.com/, (r) => r.abort());
    await p.goto(`http://localhost:${port}/${f}`); await p.fill("#login-pw", process.env.ZC_PASSWORD); await p.click("#login-form button"); await p.waitForSelector("main .sec", { timeout: 40000 });
    for (const h of H) { at = h; await p.evaluate((x) => { location.hash = `#/${x}`; }, h); await p.waitForTimeout(1200);
      const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, t: document.querySelector("main").innerText }));
      if (r.w > w) say(`zu breit (${r.w})`); if (r.t.length < 40 && h !== "suche") say("Seite leer"); if (/\bundefined\b|\bNaN\b|\[object /.test(r.t)) say("undefined/NaN im Text"); if (/Fehler beim Anzeigen/.test(r.t)) say("Anzeigefehler"); }
  })));
  await b.close(); srv.close(); console.log(bad.length ? bad.join("\n") : `Seitenprüfung: ${H.length} Seiten × ${files.length * 2} Ansichten ohne Befund`); process.exit(bad.length ? 1 : 0);
})();

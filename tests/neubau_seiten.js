// Prüfung aller Neubau-Seiten außer der Fundgrube (die prüft neubau_check.js): ZC_PASSWORD=... node tests/neubau_seiten.js <Ordner> [Bildanfang]
// 1. Bauordnung: Seiten nur aus Bausteinen, keine eigenen Farben und Schriftgrößen.  2. Jede Zahl an jeder Auswahl stimmt nach dem Antippen.
// 3. Preis und Name sind richtig sortiert.  4. Merkliste: anlegen, ändern, schalten, entfernen, zurückholen verlieren nichts.  5. Zurück, Breite, Fehler.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium, devices } = require("playwright");
const dir = path.resolve(process.argv[2] || "docs"), bild = process.argv[3], bad = [], info = [];
{ // Bauordnung: wer darf wen benutzen
  const ebene = { basis: 0, daten: 1, filter: 1, waren: 2, auftraege: 3, bausteine: 3, karten: 4, bilder: 4, app: 9 }, n = path.join(dir, "n");
  for (const f of fs.readdirSync(n).filter((x) => x.endsWith(".js"))) { const t = fs.readFileSync(path.join(n, f), "utf8"), ich = f.slice(0, -3), e = ebene[ich] ?? 6;
    for (const [, z] of t.matchAll(/from "\.\/([a-z]+)\.js/g)) if ((ebene[z] ?? 6) >= e && !(e === 3 && z === "filter")) bad.push(`Bauordnung: ${ich} benutzt ${z}`);
    if (e === 6 && /style=|#[0-9a-f]{6}\b|font-size/i.test(t)) bad.push(`Bauordnung: ${ich} hat eigene Farben, Größen oder style=`); if (/\p{Extended_Pictographic}/u.test(t.replace(/[↑↓←→©®™]/g, ""))) bad.push(`Bauordnung: Emoji in ${ich}`); }
  for (const [, v] of fs.readFileSync(path.join(n, "stil.css"), "utf8").matchAll(/font-size:([^;}]+)/g)) if (!/^var\(--s[1-5]\)$|^\.6em$/.test(v)) bad.push(`Bauordnung: Schriftgröße ${v}`);
}
const TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
const SEITEN = ["#/merkliste", "#/merkliste?teil=auftraege", "#/merkliste?teil=nachrichten", "#/sortiment", "#/sortiment?ort=ausland", "#/sortiment?ort=alle&q=lampe", "#/sortiment?ort=jp", "#/sortiment?ort=at&stand=guenstiger", "#/sortiment?tag=neu", "#/sortiment?technik=Licht&stand=gesenkt"];
const REGELN = [{ id: "rmx3aaaaaaaa", name: "KÄRRSÅNGARE 806.224.51", enabled: true, notify: false, article_numbers: ["806.224.51"] }, { id: "rmx3aaaaaaab", name: "VARMBLIXT 304.997.77", enabled: true, notify: true, article_numbers: ["304.997.77"] }, { id: "rmx3aaaaaaac", name: "Vappeby", enabled: true, keywords: ["vappeby"], stores: [] }, { id: "rmx3aaaaaaad", name: "Regal", enabled: true, keywords: ["regal"], stores: ["146"], exclude: ["einsatz"] }, { id: "rmx3aaaaaaae", name: "Alarm: LAMPA", enabled: true, notify: true, keywords: ["LAMPA"], alarm: { v: "LAMPA", since: "2026-12-16" } }, { id: "rmx3aaaaaaaf", name: "Lampen neu", enabled: true, notify: false, keywords: [], ui: { hfb: ["Lighting & Home electronics"], seit: "3" } }];
(async () => {
  await new Promise((ok) => srv.listen(0, ok)); const wo = `http://localhost:${srv.address().port}`, b = await chromium.launch();
  await Promise.all([390, 1330].map(async (w) => {
    const c = await b.newContext({ ...(w === 390 ? devices["iPhone 13"] : { viewport: { width: w, height: 900 } }), deviceScaleFactor: 1, serviceWorkers: "block" }), p = await c.newPage(), say = (t) => bad.push(`${w}px: ${t}`);
    await c.addInitScript(() => localStorage.setItem("zc.mymarkets", JSON.stringify(["146", "324", "325"]))); p.on("pageerror", (e) => say(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text())) say(m.text().slice(0, 200)); });
    let echt = REGELN.slice(), puts = 0; const kopf = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
    await p.route("**/*workers.dev/**", (r) => { const q = r.request(), u = q.url(), ok = (x) => r.fulfill({ status: 200, headers: kopf, contentType: "application/json", body: JSON.stringify(x) });
      if (q.method() === "PUT") { const n = q.postDataJSON().rules; if (n.length < echt.length && q.headers()["x-confirm-delete"] !== "2") return r.fulfill({ status: 409, headers: kopf, body: "{}" }); echt = n; puts++; return ok({ ok: true }); }
      return ok(u.includes("history?id=") ? { rules: REGELN } : u.includes("history") ? [{ id: "v:1", ts: "2026-12-20T10:00:00Z", count: 6 }] : { rules: echt, groups: {} }); });
    await p.route(/ikea\.com/, (r) => r.abort());
    await p.goto(`${wo}/neubau.html#/merkliste`); await p.fill(".zugang input", process.env.ZC_PASSWORD); await p.click(".zugang button"); await p.waitForSelector("[data-teil=liste] *", { timeout: 40000 }); await p.waitForTimeout(1500);
    let n = 0, lang = 0;
    for (const [i, h] of SEITEN.entries()) {
      const r = await p.evaluate(async (h) => {
        const F = [], zahl = (t) => +String(t).split(",")[0].replace(/\D/g, ""), ruhe = (ms) => new Promise((r) => setTimeout(r, ms)), kopf = () => zahl(document.querySelector("[data-teil=summe]").textContent.split(" von ")[0]), auf = async () => { location.hash = "#/fundgrube?q=zzzz"; await ruhe(5); location.hash = h; await ruhe(30); };
        await auf(); let n = 0, lang = 0; const auftraege = h.includes("auftraege"), alle = [...document.querySelectorAll("#seite .reihe [data-tu]:not([data-tu=teil]):not([data-tu=entfernen])")].map((x) => [x.dataset.tu, x.dataset.wert]);
        for (const [tu, wert] of alle) { if (wert === "tage") continue; const k = () => document.querySelector(`[data-tu="${tu}"][data-wert="${CSS.escape(wert)}"]`); let el = k(); if (!el) { F.push(`${tu} ${wert} verschwunden`); continue; }
          const soll = zahl(el.querySelector("small").textContent), an = el.getAttribute("aria-pressed") === "true"; if (an) { if (!auftraege && kopf() !== soll) F.push(`${tu} ${wert} (gewählt): ${soll}, gezeigt ${kopf()}`); continue; }
          const t0 = performance.now(); el.click(); await ruhe(0); lang = Math.max(lang, performance.now() - t0); n++; const ist = auftraege ? document.querySelectorAll(".eintrag").length : kopf(); if (ist !== soll) F.push(`${tu} ${wert}: angekündigt ${soll}, gezeigt ${ist}`);
          if (soll && !document.querySelector("#seite article, #seite .eintrag")) F.push(`${tu} ${wert}: leer`); if (/\bundefined\b|\bNaN\b|\[object /.test(document.body.innerText)) F.push(`${tu} ${wert}: undefined/NaN`); if (document.documentElement.scrollWidth > innerWidth) F.push(`${tu} ${wert}: zu breit ${document.documentElement.scrollWidth}`);
          await auf(); }
        for (const s of ["preis", "teuer", "name"]) { const k = document.querySelector(`[data-tu=sort][data-wert=${s}]`); if (!k) continue; k.click(); await ruhe(0); const v = [...document.querySelectorAll("article")].map((a) => (s === "name" ? a.querySelector(".name").textContent : +(a.querySelector(".preis")?.textContent.replace(/[.€]/g, "").replace(",–", "").replace(",", ".") ?? (s === "preis" ? 1e9 : -1)))); if (v.some((x, i) => i && (s === "name" ? v[i - 1].localeCompare(x, "de") > 0 : s === "preis" ? x < v[i - 1] : x > v[i - 1]))) F.push(`Sortierung ${s}: ${v.slice(0, 6)}`); }
        const ohne = [...document.querySelectorAll("article")].filter((a) => !a.querySelector(".name").textContent.trim() || !a.querySelector(".preis,.kosten")).length; if (ohne) F.push(`${ohne} ohne Name oder Preis`); await auf(); return { F, n, lang, breit: document.documentElement.scrollWidth };
      }, h);
      n += r.n; lang = Math.max(lang, r.lang); for (const f of r.F.slice(0, 8)) say(`${h}: ${f}`); if (r.breit > w) say(`${h}: zu breit ${r.breit}`); if (bild) await p.screenshot({ path: `${bild}-${w}-${i}.png` });
    }
    // Merkliste: schreiben
    const gehe = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(150); }, warte = async (k) => { for (let i = 0; i < 60 && puts < k; i++) await p.waitForTimeout(40); await p.waitForTimeout(60); };
    let fragen = 0, ja = 0; p.on("dialog", (d) => { fragen++; return fragen <= ja ? d.accept() : d.dismiss(); });
    await gehe("#/merkliste?teil=auftraege&art=suche"); await p.click('[data-tu="melden"][data-wert="rmx3aaaaaaad"]'); await warte(1); if (echt.find((r) => r.id === "rmx3aaaaaaad").notify !== false) say("Schalter aus wirkt nicht");
    await p.click('[data-tu="bearbeiten"][data-wert="rmx3aaaaaaad"]'); await p.fill("form[data-form=aendern] [name=wort]", "regalboden"); await p.fill("form[data-form=aendern] [name=name]", "Boden"); await p.check("form[data-form=aendern] [value='324']"); await p.click("form[data-form=aendern] .knoepfe button"); await warte(2);
    { const r = echt.find((x) => x.id === "rmx3aaaaaaad"); if (r.name !== "Boden" || r.keywords[0] !== "regalboden" || r.stores.join() !== "146,324" || r.exclude?.[0] !== "einsatz") say(`Ändern: ${JSON.stringify(r)}`); }
    const n1 = +(await p.locator('.eintrag:has([data-wert="rmx3aaaaaaac"]) .fakten b').textContent()).replace(/\D/g, ""); await p.click('.eintrag:has([data-wert="rmx3aaaaaaac"]) a.name'); await p.waitForTimeout(200); const n2 = +(await p.locator("[data-teil=summe]").textContent()).split(",")[1].replace(/\D/g, ""); if (n1 !== n2) say(`Suchauftrag: ${n1} angekündigt, ${n2} in der Fundgrube`);
    await gehe("#/merkliste?teil=auftraege&art=herz"); await p.click('[data-tu="dringend"][data-wert="rmx3aaaaaaaa|1"]'); await warte(3); if (echt.find((r) => r.id === "rmx3aaaaaaaa").prio !== 1) say("dringend wirkt nicht");
    await gehe("#/merkliste"); await p.fill("form[data-form=alarm] input", "TESTNAMEX"); await p.click("form[data-form=alarm] button"); await warte(4); if (!echt.some((r) => r.alarm?.v === "TESTNAMEX") || echt.length !== 7) say("Alarm nicht angelegt"); if ((await p.locator(".alarme .da").count()) !== 1) say("Alarm mit Treffer nicht rot");
    await p.click(".alarme .da a"); await p.waitForTimeout(250); if (!(await p.locator("article").count()) || !/ort=alle/.test(p.url())) say("Alarmtreffer führt ins Leere"); await gehe("#/merkliste");
    fragen = 0; ja = 1; await p.locator('.alarme span:has-text("TESTNAMEX") button').click(); await p.waitForTimeout(200); if (echt.length !== 7 || fragen !== 2) say("Entfernen ohne zweite Bestätigung"); fragen = 0; ja = 2; await p.locator('.alarme span:has-text("TESTNAMEX") button').click(); await warte(5); if (echt.length !== 6) say(`nach Entfernen ${echt.length}`);
    await gehe("#/merkliste?teil=auftraege"); await p.waitForSelector("[data-tu=zurueck]"); fragen = 0; await p.click("[data-tu=zurueck]"); await warte(6); if (echt.length !== 6 || echt.find((r) => r.id === "rmx3aaaaaaad").name !== "Regal") say("früherer Stand nicht zurückgeholt");
    // Zurück innerhalb des Neubaus
    await gehe("#/sortiment?kat=Decoration"); await p.click('[data-tu="mehr"]'); await p.evaluate(() => scrollTo(0, 1800)); await p.waitForTimeout(80); await gehe("#/merkliste"); await p.goBack(); await p.waitForTimeout(300); if (Math.abs((await p.evaluate(() => scrollY)) - 1800) > 4) say(`Zurück: ${await p.evaluate(() => scrollY)} statt 1800`);
    info.push(`${w}px: ${n} Auswahlen auf ${SEITEN.length} Ansichten geprüft, längste Antwort ${Math.round(lang)} ms`);
  }).map((x) => x.catch((e) => bad.push(`Abbruch: ${e.message.slice(0, 400)}`))));
  await b.close(); srv.close(); console.log(info.join("\n")); console.log(bad.length ? [...new Set(bad)].join("\n") : "Neubau-Seiten: ohne Befund"); process.exit(bad.length ? 1 : 0);
})();

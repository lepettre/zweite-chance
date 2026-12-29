// Prüfung des Neubaus: ZC_PASSWORD=... node tests/neubau_check.js <Ordner mit veröffentlichtem Stand>
// 1. Alle Zahlen gleich wie in der bisherigen App.  2. Jede Zahl an jeder Auswahl stimmt nach dem Antippen.  3. Sortierung.
// 4. Herz, Suche merken und Entfernen verlieren nichts, auch wenn der Hilfsdienst noch die alte Liste liefert.  5. Zurück führt an dieselbe Stelle.
// 6. Breite gegen die feste Gerätebreite, JavaScript-Fehler, undefined/NaN.  Der echte Hilfsdienst wird nie angesprochen.
const http = require("http"), fs = require("fs"), path = require("path"), { chromium, devices } = require("playwright");
const dir = path.resolve(process.argv[2] || "docs"), bild = process.argv[3], TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const srv = http.createServer((q, r) => { const f = path.join(dir, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYP[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
const zahl = (t) => +String(t).replace(/\D/g, "");
(async () => {
  await new Promise((ok) => srv.listen(0, ok)); const wo = `http://localhost:${srv.address().port}`, b = await chromium.launch(), bad = [], info = [];
  await Promise.all([390, 1330].map(async (w) => {
    const c = await b.newContext({ ...(w === 390 ? devices["iPhone 13"] : { viewport: { width: w, height: 900 } }), deviceScaleFactor: 1, serviceWorkers: "block" }), p = await c.newPage(), say = (t) => bad.push(`${w}px: ${t}`);
    await c.addInitScript(() => localStorage.setItem("zc.mymarkets", JSON.stringify(["146", "324", "325"])));
    p.on("pageerror", (e) => say(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text())) say(m.text().slice(0, 200)); });
    // nachgebauter Hilfsdienst: liefert absichtlich eine Weile den alten Stand und weist Kürzungen ohne Bestätigung ab
    const anfang = Array.from({ length: 5 }, (_, i) => ({ id: `rtest${i}`, name: `Suche ${i}`, enabled: true, notify: true, keywords: [`wort${i}`] })); let echt = anfang, sichtbar = anfang, dauer = 1500, puts = 0;
    await p.route("**/*workers.dev/**", (r) => { const q = r.request(), kopf = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
      if (q.method() === "PUT") { const n = q.postDataJSON().rules; if (n.length < echt.length && q.headers()["x-confirm-delete"] !== "2") return r.fulfill({ status: 409, headers: kopf, body: "{}" }); puts++; echt = n; setTimeout(() => { sichtbar = n; }, dauer); return r.fulfill({ status: 200, headers: kopf, contentType: "application/json", body: '{"ok":true}' }); }
      return r.fulfill({ status: 200, headers: kopf, contentType: "application/json", body: JSON.stringify(q.url().includes("history") ? [] : { rules: sichtbar, groups: { Nord: ["146"] } }) }); });
    await p.route(/ikea\.com/, (r) => r.abort());
    await p.goto(`${wo}/neubau.html#/fundgrube`); await p.fill(".zugang input", "falsch"); await p.click(".zugang button"); await p.waitForFunction(() => /stimmt nicht/.test(document.querySelector(".zugang p")?.textContent), null, { timeout: 15000 }).catch(() => say("falsches Passwort nicht gemeldet"));
    await p.fill(".zugang input", process.env.ZC_PASSWORD); await p.click(".zugang button"); await p.waitForSelector("article", { timeout: 40000 });
    const breite = async (wann) => { const r = await p.evaluate(() => [document.documentElement.scrollWidth, document.body.innerText]); if (r[0] > w) say(`zu breit bei ${wann}: ${r[0]}`); if (/\bundefined\b|\bNaN\b|\[object /.test(r[1])) say(`undefined/NaN bei ${wann}`); };
    const summe = () => p.evaluate(() => document.querySelector("[data-teil=summe]").textContent), tippe = (tu, wert) => p.evaluate(async ([t, v]) => { const a = performance.now(); document.querySelector(`[data-tu="${t}"][data-wert="${CSS.escape(v)}"]`).click(); await new Promise((r) => setTimeout(r)); return performance.now() - a; }, [tu, wert]);
    await breite("Start"); if (bild) await p.screenshot({ path: `${bild}-${w}.png` });

    let n = 0, lang = 0;
    for (const markt of ["meine", "alle"]) for (const reihe of ["kat", "merkmal", "markt"]) {
      await tippe("markt", markt);
      for (const wert of await p.locator(`[data-tu="${reihe}"]`).evaluateAll((l) => l.map((x) => x.dataset.wert))) {
        if (wert === "" || wert === markt) continue;
        const soll = zahl(await p.locator(`[data-tu="${reihe}"][data-wert="${wert}"] small`).textContent()); lang = Math.max(lang, await tippe(reihe, wert)); n++;
        const ist = zahl((await summe()).split(",")[0]); if (ist !== soll) say(`${reihe} ${wert}: angekündigt ${soll}, gezeigt ${ist}`);
        if (reihe === "markt") await tippe("markt", markt); else await tippe(reihe, wert);
      }
    }
    await tippe("markt", "alle"); await tippe("merkmal", "merkmal|rabatt"); await tippe("merkmal", "technik|Licht");
    const komb = zahl(await p.locator('[data-tu="kat"][data-wert="Lighting & Home electronics"] small').textContent()); await tippe("kat", "Lighting & Home electronics"); if (zahl((await summe()).split(",")[0]) !== komb) say("Kombination aus drei Filtern stimmt nicht"); await breite("Kombination");
    await tippe("kat", ""); await tippe("merkmal", "merkmal|rabatt"); await tippe("merkmal", "technik|Licht");
    for (const [s, r] of [["preis", 1], ["teuer", -1], ["rabatt", -1]]) { await tippe("sort", s); const v = await p.locator("article .kosten").evaluateAll((l, s) => l.map((x) => (s === "rabatt" ? +(x.querySelector(".gut")?.textContent.replace(/\D/g, "") || 0) : +x.querySelector(".preis").textContent.replace(/[.€]/g, "").replace(",–", "").replace(",", "."))), s); if (v.some((x, i) => i && (x - v[i - 1]) * r < 0) || v.some(Number.isNaN)) say(`Sortierung ${s}: ${v.slice(0, 8)}`); }
    await tippe("sort", "neu"); await tippe("ansicht", "liste"); await breite("Liste"); if (bild) await p.screenshot({ path: `${bild}-${w}-liste.png` }); await tippe("ansicht", "kacheln"); await tippe("markt", "meine");

    // Merken: zwei Herzen schnell hintereinander, dann eine Suche, dann ein Herz doppelt bestätigt entfernen
    const warteAuf = async (k) => { for (let i = 0; i < 60 && puts < k; i++) await p.waitForTimeout(50); }; await p.evaluate(() => { const h = document.querySelectorAll(".herz"); h[0].click(); h[1].click(); }); await warteAuf(2);
    if (echt.length !== 7) say(`zwei Herzen: ${echt.length - 5} gespeichert`);
    { const v = await summe(); await p.fill("[data-suche]", "lampe"); await p.waitForTimeout(300); if (String(await summe()) !== String(v)) say("sucht schon beim Tippen"); await p.press("[data-suche]", "Enter"); await p.waitForTimeout(200); } const treffer = await summe(); await tippe("merken", undefined).catch(() => p.click('[data-tu="merken"]')); await warteAuf(3);
    const r = echt.at(-1); if (echt.length !== 8 || r.keywords?.[0] !== "lampe" || !r.notify || r.stores.length !== 3) say(`Suche merken: ${JSON.stringify(r)}`);
    await tippe("kat", "Lighting & Home electronics"); await p.click('[data-tu="merken"]'); await warteAuf(4); if (echt.at(-1).notify !== false) say("Suche mit Kategorie würde ungefiltert melden"); await tippe("kat", ""); await p.fill("[data-suche]", ""); await p.waitForTimeout(300);
    let fragen = 0, ja = 1; p.on("dialog", (d) => { fragen++; return fragen <= ja ? d.accept() : d.dismiss(); }); await p.locator('.herz[aria-pressed="true"]').first().click(); await p.waitForTimeout(400); if (puts !== 4 || fragen !== 2) say("Entfernen ohne zweite Bestätigung"); fragen = 0; ja = 2; await p.locator('.herz[aria-pressed="true"]').first().click(); await warteAuf(5);
    if (echt.length !== 8 || anfang.some((a) => !echt.some((x) => x.id === a.id))) say(`nach dem Entfernen ${echt.length} statt 8 Einträge`);

    // Zurück aus der bisherigen App
    await tippe("markt", "alle"); await tippe("kat", await p.evaluate(() => [...document.querySelectorAll("[data-tu=kat]")].filter((b) => b.dataset.wert).sort((x, y) => +y.querySelector("small").textContent.replace(/\D/g, "") - +x.querySelector("small").textContent.replace(/\D/g, ""))[0].dataset.wert)); await p.click('[data-tu="mehr"]').catch(() => say("mehr fehlt")); const vor = await p.locator("article").count(); await p.evaluate(() => scrollTo(0, 2500)); await p.waitForTimeout(100); const y = await p.evaluate(() => scrollY);
    for (let mal = 0; mal < 6; mal++) {      // der Fehler tritt nicht jedes Mal auf
    await p.evaluate(() => scrollTo(0, 2500)); await p.waitForTimeout(100);
    await p.evaluate(() => { window.__weg = []; if (window.__spur) return; window.__spur = 1; const t0 = () => Math.round(performance.now()), h = () => document.documentElement.scrollHeight, m = (x) => __weg.push(`${t0() % 100000} ${x} y${Math.round(scrollY)} h${h()}`);
      addEventListener("hashchange", (e) => m(`hash-${e.newURL.split("#")[1].split(/[?&=]/)[0]}`)); addEventListener("scroll", () => m("scroll")); document.addEventListener("nachgeladen", () => m("nachgeladen"));
      const s = window.scrollTo.bind(window); window.scrollTo = (a, b) => { m(`scrollTo-${b}`); s(a, b); }; });
    await p.locator("article a").nth(w === 390 ? 18 : 30).evaluate(async (a) => { a.click(); for (let i = 0; i < 2000 && !document.querySelector(".zurueck"); i++) await new Promise((r) => setTimeout(r, 5)); document.querySelector(".zurueck")?.click(); });      // sofort zurück: auch dann bleibt die Stelle await p.waitForSelector("article", { timeout: 40000 }); await p.waitForTimeout(400);
    const y2 = await p.evaluate(() => scrollY), nach = await p.locator("article").count(); if (Math.abs(y2 - y) > 4 || nach !== vor || !/kat=/.test(p.url())) say(`Zurück: ${y} -> ${y2}, ${vor} -> ${nach}, ${p.url()} [WEG ${await p.evaluate(() => (window.__weg ? window.__weg.slice(-40).join(" | ") : "neu geladen"))}]`);
    }

    // Abgleich mit der bisherigen App: dieselben Angebote, dieselben Produkte
    await p.goto(`${wo}/neubau.html#/fundgrube`); await p.reload(); await p.waitForSelector("article"); const neu = {}; for (const m of ["meine", "alle"]) { await tippe("markt", m); neu[m] = (await summe()).split(",").map(zahl); }
    await p.goto(`${wo}/index.html#/fundgrube`); await p.waitForSelector(".cnt.c2", { timeout: 40000 }); const alt = {}; for (const [m, k] of [["meine", "mine"], ["alle", "all"]]) { await p.click(`[data-mkt="${k}"]`); await p.waitForTimeout(500); alt[m] = (await p.locator(".cnt.c2 span").first().innerText()).split("·").map(zahl).reverse(); }
    if (["meine", "alle"].some((m) => neu[m][1] !== alt[m][1] || neu[m][0] > alt[m][0] || neu[m][0] < 100)) say(`Zahlen weichen ab: neu ${JSON.stringify(neu)}, bisher ${JSON.stringify(alt)}`);
    info.push(`${w}px: ${n} Auswahlen geprüft, längste Antwort ${Math.round(lang)} ms, „lampe“ ${treffer}, ${neu.alle.join(" Produkte / ")} Angebote wie bisher`);
  }).map((x) => x.catch((e) => bad.push(`Abbruch: ${e.message.slice(0, 400)}`))));
  await b.close(); srv.close(); console.log(info.join("\n")); console.log(bad.length ? bad.join("\n") : "Neubau: ohne Befund"); process.exit(bad.length ? 1 : 0);
})();

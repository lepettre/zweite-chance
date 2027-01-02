/* ÖVERBLICK Pro (früher Zweite Chance) – Web-App (ohne Build). Start · Fundgrube · Sortiment · Analyse · Daten · Einstellungen.
   Datenschicht wie bisher (verschlüsselte Dateien unter d/ und k/, Merkliste über den Worker). Die alte Oberfläche liegt unter alt.html. */
(function () {
  "use strict";
  const APP_VERSION = "2.88";       // bei jeder Änderung erhöhen und im Handbuch-Changelog eintragen
  /* ================= Grundlagen ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NF = new Intl.NumberFormat("de-DE"), NF2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf = (v) => (v == null ? "–" : NF.format(v));
  const eur = (v) => (v == null ? "–" : `${NF2.format(v)} €`);
  const eur0 = (v) => (v == null ? "–" : `${NF.format(Math.round(v))} €`);
  const pr = (v) => { if (v == null) return "–"; const [e, c] = Number(v).toFixed(2).split("."); return `<span class="pr">${NF.format(+e)}<sup>,${c === "00" ? "–" : c}</sup><small>€</small></span>`; };
  const day = (ts) => (ts ? String(ts).slice(0, 10) : "");
  const TODAY = new Date().toISOString().slice(0, 10);
  const ms = (d) => Date.parse(day(d) + "T12:00:00Z");
  const dIso = (n) => new Date(ms(TODAY) - n * 864e5).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
  const fD = (d) => (d ? `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}` : "–");
  const fS = (d) => (d ? `${+d.slice(8, 10)}.${+d.slice(5, 7)}.` : "–");
  const fDT = (ts) => (ts ? new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ts)) + " Uhr" : "–");
  const fNo = (n) => ZC.fmtArticle(n);
  const ago = (n) => (n == null ? "–" : n <= 0 ? "heute" : n === 1 ? "gestern" : `vor ${n} Tagen`);
  const rel = (ts) => { if (!ts) return "–"; const s = (Date.now() - new Date(ts)) / 1000; return s < 90 ? "gerade eben" : s < 3600 ? `vor ${Math.round(s / 60)} Min.` : s < 129600 ? `vor ${Math.round(s / 3600)} Std.` : `vor ${Math.round(s / 86400)} Tagen`; };
  const qn = (arr, p) => { const a = arr.filter((x) => x != null && !Number.isNaN(x)).sort((x, y) => x - y); if (!a.length) return null; const i = (a.length - 1) * p, l = Math.floor(i); return a[l] + (a[Math.ceil(i)] - a[l]) * (i - l); };
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privat */ } };
  function toast(msg, t = 4500) { const el = document.createElement("div"); el.className = "toast"; el.innerHTML = msg; $("#toasts").appendChild(el); setTimeout(() => el.remove(), t); }
  const fold = (t) => ZC.fold(String(t || ""));
  const LS = { key: "zc.k", pw: "zc.p", rules: "zc.rules", lastVisit: "zc.lastVisit", mine: "zc.mymarkets", workerUrl: "zc.w", view: "zc.v3.view", intlOff: "zc.intlOff", notes: "zc.notes" };
  const K_IMG = "https://www.ikea.com/de/de/images/products/", K_P = "https://www.ikea.com/de/de/p/";
  const IOS = /ikea of sweden/i;
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C12 20.3 3 14.8 3 9.2 3 6.4 5.1 4.5 7.6 4.5c1.9 0 3.5 1.1 4.4 2.7.9-1.6 2.5-2.7 4.4-2.7 2.5 0 4.6 1.9 4.6 4.7 0 5.6-9 11.1-9 11.1z"/></svg>';
  const COLHEX = { weiß: "#F3F2EE", beige: "#D8C6A8", grau: "#8F9194", schwarz: "#262626", braun: "#7A5A40", grün: "#5E7B5A", blau: "#3E5F8A", rot: "#A8322D", gelb: "#E2B93B", lila: "#7A5C8A", rosa: "#E1B2AE", orange: "#D9822B", türkis: "#3AA39A", silberfarben: "#C0C0C0", goldfarben: "#C9A54A", transparent: "#FFFFFF", mehrfarbig: "linear-gradient(90deg,#d33,#3a3,#33d)", natur: "#D3B58E", anthrazit: "#3A3D40" };
  const sq_ = (c) => `<i class="sq" style="background:${COLHEX[c] || "#ccc"}"></i>`;

  /* ================= Zugang und Daten ================= */
  class AuthError extends Error {}
  const AUTH = { key: null, pw: null };
  async function openFile(path, version) {
    const r = await fetch(`${path}${version ? "?v=" + encodeURIComponent(version) : ""}`, { cache: version ? "force-cache" : "no-cache" });
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    try { return await ZC.openBlob(await r.arrayBuffer(), AUTH.key); } catch { throw new AuthError("Passwort stimmt nicht"); }
  }
  const getBin = (n, v) => openFile(`d/${n}`, v), getK = (n, v) => openFile(`k/${n}`, v);
  const soft = (p) => p.catch((e) => { if (e instanceof AuthError) throw e; return null; });
  // wie soft, aber unterscheidet "Datei gibt es nicht" (404 -> null) von Netzfehlern (-> undefined, später erneut versuchen)
  const tryLoad = (p) => p.catch((e) => { if (e instanceof AuthError) throw e; return /^404 /.test(e.message) ? null : undefined; });

  const S = {
    repo: { meta: null, current: [], archive: null, watch: [], runs: null },
    rules: ZC.dedupeRules(lsGet(LS.rules, [])), server: { ok: false, groups: {} },
    kat: null, rng: undefined, facets: undefined, details: undefined, state: undefined,
    tab: "start", f: { fund: {}, sort: {} }, sort: { fund: "neu", sort: "chg" }, view: lsGet(LS.view, {}), grp: "aus",
    open: null, sq: {}, more: {}, rev: {}, ss: {}, ts: {}, fo: {}, heatSort: "anteil", cmp: null, shown: innerWidth < 700 ? 40 : 150, prevVisit: lsGet(LS.lastVisit, null),
  };
  // Märkte, deren Angebote älter als ein Tag sind (IKEA liefert dort gerade nichts); Angebote bleiben sichtbar, aber mit Datum
  const staleOk = (id) => { const s = (S.repo.meta?.stores || []).find((x) => x.id === id); return s && s.active && s.last_ok && new Date(S.repo.meta.updated) - new Date(s.last_ok) > 864e5 ? s.last_ok : ""; };
  const staleNote = (ids) => { const l = (S.repo.meta?.stores || []).filter((s) => (!ids?.length || ids.includes(s.id)) && staleOk(s.id)); return l.length ? `<p class="stale">${l.map((s) => `<b>${esc(s.name)}</b>: Stand vom ${fDT(s.last_ok)}`).join(", ")}. IKEA liefert dort seitdem keine Angebote, die ${l.length > 1 || l[0].active > 1 ? "angezeigten" : "angezeigte"} können schon weg sein.</p>` : ""; };
  const storeList = () => (S.repo.meta?.stores || []).slice().sort((a, b) => a.name.localeCompare(b.name, "de"));
  const nameOf = (id) => (S.repo.meta?.stores || []).find((s) => s.id === id)?.name || S.rng?.byId?.[id]?.name || id;
  const MINE = () => lsGet(LS.mine, []);
  const isMine = (id) => MINE().includes(id);

  // Startbestand: Angebote, die beim ersten Abruf schon da waren, tragen denselben Zeitstempel – nie als „neu“ zählen.
  const findBase = (list) => { const m = new Map(); for (const o of list) m.set(o.first_seen, (m.get(o.first_seen) || 0) + 1); let best = null; for (const [k, n] of m) if (n >= 1000 && n >= list.length * 0.05 && (!best || k < best)) best = k; return best; };
  const unpackOffers = (d) => ZC.unpackOffers(d, Object.fromEntries((S.repo.meta?.stores || []).map((s) => [s.id, s])), Object.fromEntries((S.repo.meta?.stores || []).map((s) => [s.id, s.last_ok])), S.repo.meta?.updated);
  function adaptOffer(o) {
    if (o._a) return o;
    o.no = ZC.normArticle(o.article_number || (o.article_numbers || [])[0] || "");
    o.base = !!S.baseTs && o.first_seen === S.baseTs;
    o.active = o.status === "active";
    o.mid = o.store_id; o.market = o.store || nameOf(o.store_id);
    o.start = day(o.first_seen); o.end = o.active ? null : day(o.gone_at || o.last_seen);
    o.age = daysBetween(o.start, TODAY);
    o.disc = o.discount_pct != null ? Math.round(o.discount_pct) : null; o.orig = o.original_price;
    o._a = 1;
    return o;
  }
  const linkOffer = (o) => { o.art = S.kat?.byNo.get(o.no) || null; o.top = o.art?.top || "nicht im Sortiment erfasst"; o.thumb = o.image ? `${o.image}?f=xs` : o.art ? o.art.thumb : ""; return o; };
  async function loadRepo() {
    const meta = await soft(getBin("meta.bin"));
    if (!meta) { S.repo.meta = null; return; }
    S.repo.meta = meta;
    const cur = unpackOffers(await soft(getBin("current.bin", meta.current_version)));
    S.baseTs = findBase(cur); S.repo.current = cur.map(adaptOffer); S.repo.archive = null;
    await loadRules();
  }
  async function loadArchive() {
    if (S.repo.archive || !S.repo.meta) return;
    const months = (S.repo.meta.archive_months || []).slice().sort();
    const parts = await Promise.all(months.map((m) => soft(getBin(`a-${m}.bin`, (S.repo.meta.archive_hash || {})[m] || S.repo.meta.updated)).then((d) => (d ? unpackOffers(d) : []))));
    const seen = new Set(S.repo.current.map((o) => o.id));
    S.repo.archive = parts.flat().filter((o) => !seen.has(o.id)).map(adaptOffer);
  }
  const FA = () => S.repo.current.filter((o) => o.active);
  const FALL = () => (S.repo.archive ? [...S.repo.current, ...S.repo.archive] : S.repo.current);

  // Sortiment (k/items.bin) – Gegenstück zu katalog/model.py
  function unpackK(d) {
    if (!d) return [];
    const T = d.s, ix = Object.fromEntries(d.f.map((f, i) => [f, i])), STR = ["id", "no", "type", "name", "kind", "measure", "slug", "img", "cat", "vfrom", "vto", "tag", "first_seen", "last_seen", "status", "ph", "log", "col", "ctx", "hfb", "pa", "vars"], out = [];
    for (const row of d.r) {
      const o = {};
      for (const f of STR) o[f] = ix[f] === undefined ? "" : T[row[ix[f]]];
      for (const f of ["price", "prev", "last", "online", "missing", "rating", "rcount", "nvar"]) o[f] = ix[f] === undefined ? 0 : row[ix[f]];
      const cp = (o.cat || "").split(" › "); o.top = cp[0] || "–"; o.sub = cp[1] || ""; o.sub2 = cp[2] || "";
      // Sets: „STOCKHOLM 2025 / TOSSBERG“ ist ein gemeinsames Angebot aus Teilen mehrerer Serien, keine eigene Serie
      o.parts = (o.name || "").split(/\s*\/\s*/).filter(Boolean); o.isSet = o.parts.length > 1;
      o.colls = [...new Set(o.parts.filter((x) => /\b(19|20)\d\d\b/.test(x)))]; o.coll = o.colls[0] || null;     // Kollektion: Name mit Jahreszahl, z. B. IKEA PS 2026
      o.sers = [...new Set(o.parts.map((x) => x.replace(/\s*\b(19|20)\d\d\b\s*/, " ").trim()))];
      o.ph = o.ph ? JSON.parse(o.ph) : [[o.first_seen, o.price]];
      o.log = o.log ? JSON.parse(o.log) : [];
      o.cols = (o.col || "").split(", ").filter(Boolean);
      o.thumb = o.img ? `${K_IMG}${o.img}?f=xs` : "";
      out.push(o);
    }
    return out;
  }
  // Welche Artikel sind Farben/Größen DESSELBEN Produkts? Maßgeblich ist IKEAs eigene Variantenliste (Feld vars).
  // Artikel, für die sie noch nicht erfasst ist: vorläufig gleicher Name + Art + Maß.
  function groupProducts(items) {
    const byId = new Map(items.map((o) => [o.id, o])), parent = new Map(), find = (x) => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const latest = items.reduce((m, o) => (o.last_seen > m ? o.last_seen : m), "");
    const hasVars = items.some((x) => x.vars);
    for (const o of items) parent.set(o.id, o.id);
    for (const o of items) {
      const vs = (o.vars || "").split(",").filter(Boolean);
      o.varsKnown = vs.length > 0 || (hasVars && o.last_seen === latest);
      for (const v of vs) { const other = byId.get(v) || byId.get("s" + v) || byId.get(v.replace(/^s/, "")); if (other) parent.set(find(other.id), find(o.id)); }
    }
    for (const o of items) o.pk = o.varsKnown ? "v:" + find(o.id) : `f:${o.name}|${o.kind}|${o.measure}`;
  }
  // Kollektionen laut IKEAs Übersicht (k/coll.bin): Artikel ergänzen um ihre Kollektion(en)
  async function loadColl() {
    if (S.coll !== undefined) return S.coll;
    const d = await tryLoad(getK("coll.bin"));
    if (d === undefined) return null;
    S.coll = d || null;
    if (!d || !S.kat?.items) return S.coll;
    const base = (n) => n.replace(/\s+Kollektion$/i, "").trim(), names = Object.values(d.colls).map((c) => base(c.name));
    const main = (n) => names.filter((x) => x !== n && n.startsWith(x + " ")).sort((x, y) => x.length - y.length)[0] || n;   // „STOCKHOLM Dekoration“ gehört zu STOCKHOLM
    S.collInfo = new Map();
    for (const c of Object.values(d.colls)) {
      const n = main(base(c.name)), info = S.collInfo.get(n) || { first: c.first, last: c.last, url: c.url };
      if (c.first < info.first) info.first = c.first; if (c.last > info.last) info.last = c.last; S.collInfo.set(n, info);
      for (const [id, [, last]] of Object.entries(c.items || {})) { const a = S.kat.byId.get(id); if (!a || last !== c.last) continue; if (!a.colls.some((x) => x === n || x.startsWith(n + " "))) a.colls = [...a.colls, n]; if (!a.coll) a.coll = a.colls[0]; }
    }
    memo.clear();
    return S.coll;
  }
  async function loadKatalog() {
    if (S.kat && !S.kat.failed) return S.kat;
    const meta = await tryLoad(getK("meta.bin")), raw = meta ? await tryLoad(getK("items.bin", meta.items_version)) : null;
    if (meta === undefined || (meta && raw === undefined)) { S.katErr = true; return { meta: null, items: [], byId: new Map(), byNo: new Map(), failed: true }; }
    S.katErr = false;
    const items = unpackK(raw);
    const first = items.reduce((m, o) => (o.first_seen && o.first_seen < m ? o.first_seen : m), "9999");
    const firstN = items.filter((o) => o.first_seen === first).length;
    // Startbestand: alles bis zum letzten Tag, an dem massenhaft nachgeholt wurde (≥ 500 Artikel an einem Tag) – danach erstmals
    // erfasste Artikel sind echte Neuheiten (vorher: großer Nachhol-Lauf bis 01.12.2026).
    { const byDay = new Map(); for (const o of items) byDay.set(o.first_seen, (byDay.get(o.first_seen) || 0) + 1);
      S.stableDay = [...byDay].filter(([, n]) => n >= 500).map(([d2]) => d2).sort().pop() || first; }
    for (const o of items) {
      // Anlernphase: alles, was bis zum Schließen der Sitemap-Lücken erfasst wurde, ist Startbestand (nie "neu")
      o.base = !meta?.baseline_until || o.first_seen <= S.stableDay;
      o.first = o.base ? null : o.first_seen;
      o.gone = o.status === "gone" ? (!o.cat && (o.log || []).filter((l) => l[1] === "gone").pop()?.[0]) || o.last_seen : null;   // ohne Kategorie nur reihum geprüft: Tag der Feststellung
      o.stub = o.status === "stub";
    }
    S.kat = { meta, items, first, byId: new Map(items.map((o) => [o.id, o])), byNo: new Map(items.filter((o) => !o.stub).map((o) => [o.no, o])) };
    groupProducts(items);
    // Artikel ohne Kategorie (nur über die Sitemap nachgeladen): Bereich über IKEAs weltweite Kategorie ableiten
    const hb = new Map(); for (const a of items) if (a.cat && a.hfb) { const m = hb.get(a.hfb) || new Map(); m.set(a.top, (m.get(a.top) || 0) + 1); hb.set(a.hfb, m); }
    const top1 = new Map([...hb].map(([h, m]) => [h, [...m].sort((x, y) => y[1] - x[1])[0][0]]));
    for (const a of items) if (!a.cat) a.top = top1.get(a.hfb) || "ohne Kategorie";
    S.t0 = [first, day(S.baseTs)].filter((x) => x && x !== "9999").sort()[0] || dIso(180);
    for (const o of FALL()) linkOffer(o);
    return S.kat;
  }
  const b64bits = (s) => (s ? Uint8Array.from(atob(s), (c) => c.charCodeAt(0)) : new Uint8Array(0));
  const bitAt = (arr, i) => (arr[i >> 3] >> (i & 7)) & 1;
  async function loadRange() {
    if (S.rng !== undefined) return S.rng;
    const d = await tryLoad(getK("range.bin"));
    if (d === undefined) return null;
    if (!d) return (S.rng = null);
    const N = d.ids.length, st = d.stores.filter((s) => d.range[s.id]).map((s) => ({ ...s, r: b64bits(d.range[s.id]), k: b64bits((d.stock || {})[s.id]), n: Math.min(s.n || 0, N) }));
    const cnt = new Uint16Array(N), known = new Uint16Array(N);
    for (const s of st) for (let i = 0; i < s.n; i++) { known[i]++; if (bitAt(s.r, i)) cnt[i]++; }
    S.rng = { ids: d.ids, N, st, cnt, known, idx: new Map(d.ids.map((x, i) => [x, i])), updated: d.updated, byId: Object.fromEntries(st.map((s) => [s.id, s])) };
    const sc = new Uint16Array(N); for (const s of st) if (s.k.length) for (let i = 0; i < s.n; i++) if (bitAt(s.k, i)) sc[i]++;
    S.rng.hasStock = st.some((s) => s.k.length);
    for (const o of S.kat?.items || []) { const i = S.rng.idx.get(o.id); o.ri = i; o.nMk = i != null && known[i] ? cnt[i] : null; o.nKn = i != null ? known[i] : 0; o.nSt = i != null && known[i] ? sc[i] : null; }
    return S.rng;
  }
  // in wie vielen deutschen Märkten im Sortiment (auch Artikel, die IKEA online nicht führt); null = noch nicht gemessen
  const deMk = (id) => { const R = S.rng, i = R?.idx.get(id); return i == null || !R.known[i] ? null : R.cnt[i]; };
  const inStock = (o, sid) => { const s = S.rng?.byId[sid]; if (!s || !s.k.length || o.ri == null || o.ri >= s.n) return null; return bitAt(s.k, o.ri) === 1; };
  // Stand je Markt: "vorrätig" | "nicht vorrätig" (im Sortiment, aber nicht auf Lager) | "nicht im Sortiment" | null (nicht gemessen)
  const mkState = (o, sid) => { const c = carries(o, sid); if (c === null) return null; if (!c) return "nicht im Sortiment"; const k = inStock(o, sid); return k === null ? "im Sortiment" : k ? "vorrätig" : "nicht vorrätig"; };
  // Artikelseite: Markt wählen und Stand sehen (wie bei IKEA), meine Märkte direkt darunter
  function avPick(a) {
    const R = S.rng, mine = MINE().filter((m) => R.byId[m]), sel = S.avMk && (S.avMk === "__mine" || R.byId[S.avMk]) ? S.avMk : mine.length ? "__mine" : R.st[0].id;
    const cls = (st) => (st === "vorrätig" ? "dn" : st === "nicht im Sortiment" ? "up" : "kd"), line = (sid) => { const st = mkState(a, sid); return `<div class="avl"><span>${esc(nameOf(sid))}</span><span class="${cls(st)}">${esc(st || "nicht gemessen")}</span></div>`; };
    const opts = (mine.length ? `<option value="__mine" ${sel === "__mine" ? "selected" : ""}>Meine Märkte (s. Einstellungen)</option>` : "") + R.st.slice().sort((x, y) => x.name.localeCompare(y.name, "de")).map((s2) => `<option value="${esc(s2.id)}" ${s2.id === sel ? "selected" : ""}>${esc(s2.name)}</option>`).join("");
    return `<div class="avp"><select data-avsel aria-label="Markt wählen">${opts}</select>${(sel === "__mine" ? mine : [sel]).map(line).join("")}<p class="kd" style="margin:6px 0 0">${esc(mkTxt(a))} · gemessen am ${fD(day(R.updated))}</p></div>`;
  }
  const carries = (o, sid) => { const R = S.rng, s = R?.byId[sid]; if (!s || o.ri == null || o.ri >= s.n) return null; return bitAt(s.r, o.ri) === 1; };
  async function loadFacets() {
    if (S.facets !== undefined) return S.facets;
    const d = await tryLoad(getK("facets.bin"));
    if (d === undefined) return null;
    if (!d) return (S.facets = null);
    const by = new Map(), matBy = new Map(), ppl = new Map(), pc = new Map(), pr_ = new Map(), praw = new Map();
    for (const [n, ids] of Object.entries(d.designer || {})) for (const id of ids) by.set(id, n);
    for (const [n, ids] of Object.entries(d.material || {})) for (const id of ids) matBy.set(id, n);
    const pm = ZC.designerPeople(Object.keys(d.designer || {}).filter((r) => !IOS.test(r)), Object.fromEntries(Object.entries(d.designer || {}).map(([r, ids]) => [r, ids.length])));
    for (const [raw, ids] of Object.entries(d.designer || {})) { const ps = pm.get(raw); if (!ps) continue; const names = [...new Set(ps.map((x) => x.name))]; for (const x of ps) pr_.set(x.name, x.resolved); for (const id of ids) ppl.set(id, names); for (const n of names) { pc.set(n, (pc.get(n) || 0) + ids.length); praw.set(n, [...(praw.get(n) || []), raw]); } }
    const persons = [...pc].map(([name, n]) => ({ name, n, resolved: pr_.get(name) })).sort((a, b) => ZC.sortByLast(a.name, b.name));
    for (const [id, c] of Object.entries(d.cat || {})) { const a = S.kat?.byId.get(id); if (a && !a.cat) { a.cat = c; const cp = c.split(" › "); a.top = cp[0] || "–"; a.sub = cp[1] || ""; a.sub2 = cp[2] || ""; a._h = null; } }
    for (const [id, c] of Object.entries(d.col || {})) { const a = S.kat?.byId.get(id); if (a && !a.col) { a.col = c; a.cols = c.split(/,\s*/).filter(Boolean); } }
    return (S.facets = { by, matBy, ppl, praw, persons, materials: Object.keys(d.material || {}).sort((a, b) => a.localeCompare(b, "de")), n: d.n, raw: Object.keys(d.designer || {}) });
  }
  // Ländervergleich (k/intl.bin): Preis je Land für jeden Artikel, Wechselkurse der EZB
  async function loadIntl() {
    if (S.intl !== undefined) return S.intl;
    const d = await tryLoad(getK("intl.bin"));
    if (d === undefined) return null;
    if (!d || !d.ids?.length) return (S.intl = null);
    const g = await tryLoad(getK("gaps.bin"));
    S.gapIds = new Set(Object.keys(g?.map || {}));        // in Deutschland bei IKEA vorhanden, hier noch nicht nachgeladen
    return (S.intl = { ...d, pos: new Map(d.ids.map((x, i) => [x, i])) });
  }
  const CN = (() => { try { const dn = new Intl.DisplayNames(["de"], { type: "region" }); return (cc) => dn.of(cc.toUpperCase()); } catch { return (cc) => cc.toUpperCase(); } })();
  const toEur = (c, v) => { if (v == null) return null; if (c.cur === "EUR") return v; const r = S.intl?.rates?.[c.cur]; return r ? v / r : null; };
  const local = (c, v) => { try { return new Intl.NumberFormat("de-DE", { style: "currency", currency: c.cur || "EUR", maximumFractionDigits: v >= 1000 ? 0 : 2 }).format(v); } catch { return `${nf(v)} ${c.cur}`; } };
  // Preisvergleich nur, wenn plausibel: unter 0,05 € (Platzhalter) oder mehr als doppelt bzw. weniger als halb so teuer wie in Deutschland
  // sind fast immer Fehler der Quelle (Stück- statt Packungspreis, Teilpreis) und werden nicht verglichen
  const cmpOk = (e, p) => e != null && e >= 0.05 && p > 0 && e / p >= 0.5 && e / p <= 2;
  function abroad(a) {      // [{c, v, eur}] je Land, in dem es den Artikel gibt; eur = null, wenn der Vergleich unplausibel ist (odd)
    const I = S.intl, i = I?.pos.get(a.id); if (i == null) return [];
    const off = new Set(lsGet(LS.intlOff, []));
    return I.countries.filter((c) => !off.has(c.cc)).map((c) => ({ c, v: I.p[c.cc]?.[i] })).filter((x) => x.v != null).map((x) => { const e = toEur(x.c, x.v); return cmpOk(e, a.price) ? { ...x, eur: e } : { ...x, eur: null, odd: e != null }; });
  }
  /* ================= Schematische Karte: ein Kästchen je Land, grob nach Lage angeordnet ================= */
  const TILE = { ca: [1, 1], us: [1, 2], mx: [1, 3], co: [2, 4], cl: [2, 5], no: [6, 0], se: [7, 0], fi: [8, 0], ie: [4, 1], gb: [5, 1], dk: [6, 1], ee: [8, 1], nl: [5, 2], de: [6, 2], pl: [7, 2], lv: [8, 2],
    be: [5, 3], cz: [6, 3], sk: [7, 3], lt: [8, 3], fr: [5, 4], ch: [6, 4], at: [7, 4], hu: [8, 4], pt: [4, 5], es: [5, 5], it: [6, 5], si: [7, 5], hr: [8, 5], ro: [9, 5], rs: [8, 6],
    il: [9, 7], sa: [10, 8], ae: [11, 8], in: [12, 8], kr: [15, 5], jp: [16, 5], th: [13, 9], ph: [15, 9], my: [13, 10], sg: [13, 11], au: [15, 11], nz: [16, 12] };
  // cs = {Land: {cls, title, attr}}
  function mapSvg(cs, { note = "" } = {}) {
    const s = 20, g = 2, u = s + g;
    const cells = Object.entries(TILE).map(([cc, [x, y]]) => { const q = cs[cc] || {}; return `<g class="ms ${q.cls || "m-none"}" ${q.attr || ""}><title>${esc(q.title || cnD(cc))}</title><rect x="${x * u}" y="${y * u}" width="${s}" height="${s}" rx="3"/><text x="${x * u + s / 2}" y="${y * u + s / 2 + 3}">${cc.toUpperCase()}</text></g>`; }).join("");
    return `<div class="tmap"><svg viewBox="-1 -1 ${17 * u + 1} ${13 * u + 1}" role="img" aria-label="Länder, schematisch nach Lage">${cells}</svg></div>${note ? `<p class="kd mnote">${note}</p>` : ""}`;
  }
  // Artikelseite: wo es genau diese Artikelnummer gibt, mit Preisabstand zu Deutschland
  function worldMap(a) {
    if (!S.intl) return "";
    const ab = abroad(a), cs = { de: { cls: a.gone ? "m-none" : "m-de", title: `Deutschland: ${eur(a.price)}` } };
    for (const c of S.intl.countries) { const x = ab.find((y) => y.c.cc === c.cc);
      if (!x) cs[c.cc] = { cls: "m-off", title: `${CN(c.cc)}: nicht gelistet` };
      else if (x.odd || x.eur == null) cs[c.cc] = { cls: "m-odd", title: `${CN(c.cc)}: ${local(c, x.v)} – Preis nicht vergleichbar` };
      else { const d = Math.round((x.eur / a.price - 1) * 100); cs[c.cc] = { cls: d <= -5 ? "m-dn" : d >= 5 ? "m-up" : "m-eq", title: `${CN(c.cc)}: ${local(c, x.v)}${c.cur !== "EUR" ? ` (${eur(x.eur)})` : ""} · ${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d)} %` }; } }
    for (const k in cs) { cs[k].attr = `data-set="mapSel|${k === S.mapSel ? "" : k}"`; if (k === S.mapSel) cs[k].cls += " m-sel"; }
    const n = ab.length + (a.gone ? 0 : 1), pick = S.mapSel && cs[S.mapSel] ? `<p class="mpick"><b>${esc(cs[S.mapSel].title)}</b></p>` : "";
    return `<div class="sec"><div class="h"><h2>Wo es diesen Artikel gibt</h2><span class="kd">gleiche Artikelnummer in ${n} von ${S.intl.countries.length + 1} Ländern</span></div>${mapSvg(cs, { note: `<span><i class="msw m-dn"></i>mind. 5 % günstiger</span> <span><i class="msw m-eq"></i>etwa gleich</span> <span><i class="msw m-up"></i>mind. 5 % teurer</span> <span><i class="msw m-de"></i>Deutschland</span> <span><i class="msw m-odd"></i>Preis nicht vergleichbar</span> <span><i class="msw m-off"></i>nicht gelistet</span> · Land antippen zeigt den Preis` })}${pick}</div>`;
  }
  async function loadDetails() {
    if (S.details !== undefined) return S.details;
    const d = await tryLoad(getK("details.bin"));
    if (d === undefined) return null;
    if (!d) return (S.details = null);
    const T = d.s, ix = Object.fromEntries(d.f.map((f, i) => [f, i])), m = new Map();
    for (const row of d.r) m.set(row[0], Object.fromEntries(d.f.slice(1).map((f) => [f, T[row[ix[f]]]])));
    return (S.details = m);
  }

  /* ================= Merkliste (gemerkte Artikel und gespeicherte Suchen) ================= */
  const worker = {
    get url() { const u = (S.repo.meta?.worker || lsGet(LS.workerUrl, "") || "").trim().replace(/\/+$/, ""); return u ? (/^https?:\/\//i.test(u) ? u : "https://" + u) : null; },
    async call(method, body, { path = "/api/watchlist", confirmDelete = false } = {}) {
      const r = await fetch(`${this.url}${path}`, { method, headers: { "x-key": AUTH.pw, "content-type": "application/json", ...(confirmDelete ? { "x-confirm-delete": "2" } : {}) }, body: body ? JSON.stringify(body) : undefined });
      if (!r.ok) throw new Error(`Worker ${r.status}`);
      return r.json();
    },
  };
  const workerErrText = (m) => (/401/.test(m) ? "Merkliste und gespeicherte Suchen sind gerade nicht erreichbar: Der Hilfsdienst lehnt das Passwort ab (Fehler 401). Lösung: im Cloudflare-Worker das Secret ACCESS_PASSWORD auf das App-Passwort setzen. Telegram meldet das Problem einmal am Tag." : `Merkliste und gespeicherte Suchen sind gerade nicht erreichbar: Der Hilfsdienst antwortet nicht (${esc(m)}).`);
  const hashStr = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  const withId = (r) => (r.id ? r : { ...r, id: "r" + hashStr(ZC.ruleKey(r)) });
  const newId = () => "r" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  async function loadRules() {
    S.server = { ok: false, groups: {} };
    if (worker.url && AUTH.pw) {
      try {
        const w = await worker.call("GET");
        S.server = { ok: true, groups: w.groups || {}, dupFix: ZC.dedupeRules(w.rules || []).length < (w.rules || []).length };
        const old = lsGet(LS.rules, []);
        let base = w.rules || [], seed = false;
        if (!base.length) { const saved = await soft(getBin("watchlist.bin")); base = saved?.rules || []; seed = base.length > 0; }
        S.rules = ZC.dedupeRules([...base, ...old]).map(withId); S.repo.watch = [];
        if ((old.length || seed) && (await persistRules()) && old.length) lsSet(LS.rules, []);
        return;
      } catch (e) { console.warn("Merkliste vom Server nicht lesbar", e); S.server.err = String(e.message || e); }
    }
    const saved = await soft(getBin("watchlist.bin"));
    S.repo.watch = ZC.dedupeRules((saved?.rules || []).map((r, i) => ({ ...r, name: r.name || `Suche ${i + 1}`, _repo: true }))).map(withId);
    S.rules = S.rules.map(withId);
  }
  const confirmTwice = (what) => confirm(`${what}\n\nBestätigung 1 von 2.`) && confirm(`Wirklich? ${what}\n\nBestätigung 2 von 2. Der frühere Stand bleibt wiederherstellbar.`);
  async function persistRules(confirmDelete = false) {
    S.rules = ZC.dedupeRules(S.rules); memo.clear();
    if (S.server?.ok) {
      try { await worker.call("PUT", { rules: S.rules.map(withId).map(({ _repo, ...r }) => r), groups: S.server.groups }, { confirmDelete: confirmDelete || S.server.dupFix }); S.server.dupFix = false; return true; }
      catch (e) { toast(`<b>Merkliste nicht gespeichert:</b> ${esc(e.message)}`, 7000); return false; }
    }
    lsSet(LS.rules, S.rules); return true;
  }
  const allRules = () => { const own = new Set(S.rules.map((r) => r.id)); return ZC.dedupeRules([...S.repo.watch.filter((r) => !own.has(r.id)), ...S.rules]); };
  const isFavRule = (r) => (r.article_numbers || []).length === 1 && !(r.keywords || []).length && !(r.stores || []).length && !r.ui;
  const isSubRule = (r) => !!r.sub;
  const favRules = () => allRules().filter(isFavRule), searchRules = () => allRules().filter((r) => !isFavRule(r) && !isSubRule(r)), subRules = () => allRules().filter(isSubRule);
  /* ================= Alarme für Produktnamen (experimentell) ================= */
  const isAlarm = (r) => !!r.alarm, alarmRules = () => allRules().filter(isAlarm);
  function alarmFind(name) {      // was es zu diesem Namen gibt: im deutschen Sortiment und (nur) im Ausland
    const terms = fold(name).split(/\s+/).filter(Boolean); if (!terms.length) return { de: [], ab: [] };
    const de = S.kat.items.filter((a) => !a.stub && !a.gone && a.type !== "SPR" && qok(a, name)), ab = [], seen = new Set();
    for (const [id, x] of Object.entries(S.intl?.x || {})) { if (id[0] === "s") continue; const h = fold(`${latin(x[0])} ${x[8] || latin(x[1])}`); if (!terms.every((t) => h.includes(t))) continue; const k = nameKey(x[0]) + "|" + (x[7] || x[1]); if (seen.has(k)) continue; seen.add(k); ab.push({ id, x }); }
    return { de: [...new Map(de.map((a) => [a.pk, a])).values()], ab };
  }
  async function addAlarm(name) {
    name = String(name || "").trim().replace(/\s+/g, " "); if (name.length < 3) { toast("Bitte einen Produktnamen mit mindestens 3 Zeichen eingeben."); return; }
    if (alarmRules().some((r) => fold(r.alarm.v) === fold(name))) { toast(`Für „${esc(name)}“ gibt es schon einen Alarm.`); return; }
    S.rules.push({ id: newId(), name: `Alarm: ${name}`, enabled: true, notify: true, keywords: [name], alarm: { v: name, since: TODAY } });
    if (await persistRules()) toast(`Alarm für „${esc(name)}“ angelegt. Er meldet sich auf der Startseite, sobald es dazu irgendwo ein Produkt gibt.`);
    memo.clear(); rerender();
  }
  // eine schmale Reihe zum Durchscrollen, überall gleich: Start, Merkliste, Einstellungen
  function alarmBar() {
    const als = alarmRules().map((r) => ({ r, name: r.alarm.v, f: alarmFind(r.alarm.v), fg: FA().filter((o) => qok(o, r.alarm.v)).length, since: r.alarm.since })).sort((x, y) => (y.f.de.length + y.f.ab.length + y.fg > 0) - (x.f.de.length + x.f.ab.length + x.fg > 0));
    const alHit = (x) => x.f.de.length + x.f.ab.length + x.fg > 0;
    const alTxt = (x) => (alHit(x) ? `gefunden: ${[x.f.de.length && `${nf(x.f.de.length)} im deutschen Sortiment`, x.f.ab.length && `${nf(x.f.ab.length)} im Ausland`, x.fg && `${nf(x.fg)} in der Fundgrube`].filter(Boolean).join(", ")}` : `noch nicht vorhanden, wartet seit ${fD(x.since || TODAY)}`);
    // eine schmale Reihe zum Durchscrollen: roter Punkt = gefunden und anklickbar, schwarzer Punkt = gibt es noch nicht
    const alChip = (x) => `<span class="al1 ${alHit(x) ? "hit" : ""}" title="${esc(alTxt(x))}">${alHit(x) ? `<button class="aln" data-go="#/suche" data-set2="gq|${esc(x.name)}" aria-label="${esc(`${x.name}, ${alTxt(x)}`)}"><i></i>${esc(x.name)}</button>` : `<span class="aln"><i></i>${esc(x.name)}<span class="sronly"> ${esc(alTxt(x))}</span></span>`}<button class="alx2" data-delrule="${esc(x.r.id)}" aria-label="Alarm ${esc(x.name)} entfernen" title="Alarm entfernen">×</button></span>`;
    return `<div class="chips1 al1r" role="group" aria-label="Alarme"><form class="al1 aln2" data-alarmform><input type="text" name="n" placeholder="Neuer Alarm" title="Produktname, den es noch nicht gibt" autocomplete="off" enterkeyhint="done" aria-label="Produktname für einen neuen Alarm"><button type="submit" aria-label="Alarm anlegen">+</button></form>${als.map(alChip).join("")}</div>`;
  }
  const SUBL = { des: "Designer", serie: "Serie", koll: "Kollektion" };
  const subLabel = (sub) => `${SUBL[sub.k] || ""} ${sub.v}`;
  const subItem = (sub, a) => (sub.k === "des" ? (S.facets?.ppl.get(a.id) || []).includes(sub.v) : a.name === sub.v);
  // Als Serie zählt nur ein Name mit mindestens zwei Artikelnummern (Einzelartikel, auch ausgelistete); Einzelstücke sind keine Serie
  const serN = () => { if (!memo.has("sern")) { const m = new Map(); for (const a of S.kat.items) if (!a.stub && a.type !== "SPR") m.set(a.name, (m.get(a.name) || 0) + 1); memo.set("sern", m); } return memo.get("sern"); };
  const isSer = (n) => (serN().get(n) || 0) > 1, nSer = (l) => new Set(l.map((a) => a.name).filter(isSer)).size;
  const seriesOf = (a) => a.sers[0] || a.name;   // STOCKHOLM 2025 -> Serie STOCKHOLM; bei Sets die erste genannte Serie
  const IKTAG = { TIME_RESTRICTED_OFFER: "befristetes Angebot", NEW_LOWER_PRICE: "neuer niedrigerer Preis", FAMILY_PRICE: "Family-Preis", LOWER_CURRENT_REGULAR_PRICE_IN_STORE: "im Markt günstiger" };
  // IKEA setzt bei dauerhaften Preissenkungen „gilt bis“ auf das Ende des Geschäftsjahres (31.08.) – das ist keine echte Befristung
  const isTemp = (a) => a.tag === "TIME_RESTRICTED_OFFER" || (!!a.vto && a.vto <= dIso(-90));
  const ikTags = (a) => [IKTAG[a.tag], a.vto ? (isTemp(a) ? `befristet bis ${fD(a.vto)}` : "dauerhaft gesenkt") : ""].filter((x, i, l) => x && l.indexOf(x) === i);
  const followBtn = () => "";   // „Folgen“ entfernt (2.30); gespeicherte Regeln bleiben unangetastet
  const FAVS = () => { if (!memo.has("favs")) memo.set("favs", new Set(favRules().map((r) => ZC.normArticle(r.article_numbers[0])))); return memo.get("favs"); };
  const memo = new Map();
  async function toggleFav(no, label) {
    const key = ZC.normArticle(no), mine = S.rules.filter((r) => isFavRule(r) && ZC.normArticle(r.article_numbers[0]) === key);
    if (FAVS().has(key)) {
      if (!mine.length) { toast("Dieser Eintrag stammt aus der Sicherung. Entfernen geht erst, wenn der Hilfsdienst verbunden ist."); return; }
      if (!confirmTwice(`„${label}“ nicht mehr merken?`)) return;
      S.rules = S.rules.filter((r) => !mine.includes(r)); await persistRules(true); toast("Entfernt. Früherer Stand unter Einstellungen wiederherstellbar.");
    } else {
      S.rules.push({ id: newId(), name: `${label} ${fNo(key)}`, enabled: true, notify: false, article_numbers: [fNo(key)] });
      await persistRules(); toast(`„${esc(label)}“ gemerkt. Mit der Glocke auf der Artikelseite bekommst du zusätzlich eine Nachricht, sobald er in einer Fundgrube auftaucht.`);
    }
    memo.clear(); rerender();       // an Ort und Stelle bleiben
  }
  const ruleFields = (f0) => { const f = JSON.parse(JSON.stringify(f0)); return { name: sentence("fund", f).replace(/^Zeige aktuelle /, "").slice(0, 120), ui: f, keywords: f.q ? [f.q] : [], stores: f.markt || [], conditions: f.zust || [], min_price: f.preis?.min ? +f.preis.min : null, max_price: f.preis?.max ? +f.preis.max : null, min_discount_pct: f.rabatt ? +f.rabatt : null }; };
  async function saveRule(form) {
    const r = S.rules.find((x) => x.id === form.dataset.ruleform), d = new FormData(form), name = String(d.get("name") || "").trim(), word = d.get("word"); if (!r || !name || (word !== null && !String(word).trim())) return;
    r.name = name; if (word !== null) r.keywords = [String(word).trim(), ...r.keywords.slice(1)]; r.stores = d.getAll("st"); S.re = "";
    if (await persistRules()) toast("Geändert. Der frühere Stand bleibt wiederherstellbar."); memo.clear(); rerender();
  }
  // Glocke: Nachricht per Telegram, sobald der Artikel in einer Fundgrube auftaucht (Herz = nur merken)
  const BELLON = (no) => favRules().some((r) => ZC.normArticle(r.article_numbers[0]) === ZC.normArticle(no) && r.notify !== false && r.enabled !== false);
  const bellBtn = (no, label) => `<button class="bell ${BELLON(no) ? "on" : ""}" data-bell="${esc(no)}" data-label="${esc(label)}" aria-pressed="${BELLON(no)}" title="${BELLON(no) ? "Benachrichtigung an" : "benachrichtigen, wenn in der Fundgrube"}" aria-label="Benachrichtigung"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M12 6.5a3.6 3.6 0 0 0-3.6 3.6v2.6L7.2 15h9.6l-1.2-2.3v-2.6A3.6 3.6 0 0 0 12 6.5zM10.6 16.3a1.4 1.4 0 0 0 2.8 0" fill="${BELLON(no) ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg></button>`;
  async function toggleBell(no, label) {
    const key = ZC.normArticle(no), mine = S.rules.filter((r) => isFavRule(r) && ZC.normArticle(r.article_numbers[0]) === key);
    if (!mine.length) { S.rules.push({ id: newId(), name: `${label} ${fNo(key)}`, enabled: true, notify: true, article_numbers: [fNo(key)] }); await persistRules(); toast(`Gemerkt mit Benachrichtigung: Telegram meldet, sobald „${esc(label)}“ in einer Fundgrube auftaucht.`); }
    else { const on1 = mine.some((r) => r.notify !== false && r.enabled !== false); for (const r of mine) { r.notify = !on1; r.enabled = true; } await persistRules(); toast(on1 ? "Benachrichtigung aus. Der Artikel bleibt gemerkt." : "Benachrichtigung an."); }
    memo.clear(); rerender();       // an Ort und Stelle bleiben
  }
  function ruleMatcher(r) {
    const k = "rm" + r.id + (r.ui ? JSON.stringify(r.ui) : ZC.ruleKey(r));
    if (!memo.has(k)) memo.set(k, r.ui ? (o) => passAll(o, "fund", r.ui) : ZC.compileRule({ ...r, enabled: true }));
    return memo.get(k);
  }
  const ruleHits = (r, list = FA()) => { const f = ruleMatcher(r); return list.filter((o) => (r.ui ? o.active || r.ui.zeit : true) && f(o)); };
  const ruleText = (r) => (r.sub ? `Folgen: ${subLabel(r.sub)}` : r.ui ? sentence("fund", r.ui).replace(/^Zeige aktuelle /, "").replace(/^./, (c) => c.toUpperCase()) : r.name || "Suche");
  function goodPrice(f, r) {
    const list = FALL(), fx = r ? (r.ui ? { ...r.ui, zeit: "alle" } : null) : { ...f, zeit: "alle" };
    const all = fx ? list.filter((o) => passAll(o, "fund", fx)) : list.filter(ZC.compileRule({ ...r, enabled: true }));
    if (all.length < 3) return null;
    const past = all.filter((o) => !o.active && !o.base);
    return { n: all.length, q1: qn(all.map((o) => o.price), 0.25), lo: Math.min(...all.map((o) => o.price)), dw: past.length >= 3 ? Math.round(qn(past.map((o) => daysBetween(o.start, o.end)), 0.5)) : null, full: !!S.repo.archive };
  }

  /* ================= Filter: Sätze, innerhalb einer Angabe ODER, zwischen Angaben UND ================= */
  const sameSet = (a, b) => Array.isArray(a) && a.length === b.length && b.every((x) => a.includes(x));
  const lastChg = (a) => (a.ph.length > 1 ? { d: day(a.ph[a.ph.length - 1][0]), from: a.ph[a.ph.length - 2][1], to: a.ph[a.ph.length - 1][1] } : null);
  const DEF = {
    fund: [
      { k: "hfb", hide: 1, l: "Kategorie", t: "multi", get: (o) => [hfbO(o)], lab: (h) => hfbLbl(h) },
      { k: "zeit", l: "Angebote", base: 1, top: 1, pre: "Zeige", any: "aktuelle", all: "aktuelle", t: "single", opts: [["weg", "vergangene"]], test: (o, v) => (v === "weg" ? !o.active : true), post: "Fundgrube-Angebote", arch: 1 },
      { k: "markt", l: "Markt", base: 1, mob: 1, pre: "in", any: "allen Märkten", t: "multi", get: (o) => [o.mid], lab: nameOf, ord: (a, b) => (isMine(b) - isMine(a)) || nameOf(a).localeCompare(nameOf(b), "de"), search: true, mine: true },
      { k: "bereich", l: "Kategorie", base: 1, mob: 1, pre: "aus", any: "allen Bereichen", t: "multi", get: (o) => [o.top] },
      { k: "tech", l: "Technik", base: 1, pre: "mit", t: "multi", get: (o) => techOfOffer(o), ord: (a, b) => ["Elektro", "USB", "Bluetooth", "Matter", "LED/Licht", "Smart"].indexOf(a) - ["Elektro", "USB", "Bluetooth", "Matter", "LED/Licht", "Smart"].indexOf(b) },
      { k: "preis", l: "Preis", base: 1, mob: 1, pre: "für", any: "jeden Preis", t: "range", get: (o) => o.price },
      { k: "zust", mob: 1, g: "Was", l: "Zustand", pre: "im Zustand", t: "multi", get: (o) => [o.condition || "ohne Angabe"] },
      { k: "grund", g: "Was", l: "Grund", pre: "mit Grund", t: "multi", get: (o) => [o.reason_discount || "ohne Angabe"], search: true },
      { k: "regulaer", g: "Was", l: "Im Sortiment", all: "alle", t: "single", opts: [["ja", "im Sortiment"], ["weg", "ausgelistet"], ["unbekannt", "nicht im Sortiment erfasst"]], test: (o, v) => (v === "ja" ? !!(o.art && !o.art.gone) : v === "weg" ? !!o.art?.gone : !o.art) },
      { k: "gemerkt", hide: 1, g: "Was", l: "Nur gemerkte Artikel", t: "toggle", txt: "nur gemerkte Artikel", test: (o) => FAVS().has(o.no) },
      { k: "rabatt", g: "Preis", l: "Rabatt", all: "alle", pre: "mit", t: "single", opts: [["30", "mind. 30 % Rabatt"], ["40", "mind. 40 % Rabatt"], ["50", "mind. 50 % Rabatt"]], test: (o, v) => (o.disc ?? 0) >= +v },
      { k: "seit", g: "Zeit", l: "Eingestellt", all: "jederzeit", pre: "eingestellt", t: "single", opts: [["1", "heute"], ["3", "in den letzten 3 Tagen"], ["7", "in den letzten 7 Tagen"], ["30", "in den letzten 30 Tagen"]], test: (o, v) => !o.base && o.age < +v },
      { k: "des", g: "Was", l: "Designer", pre: "von", need: "F", t: "multi", get: (o) => (o.art ? S.facets.ppl.get(o.art.id) || (S.facets.by.has(o.art.id) ? ["ohne Namen (IKEA of Sweden)"] : ["noch unbekannt"]) : ["noch unbekannt"]), ord: (a, b) => ((a.startsWith("ohne") || a.startsWith("noch")) - (b.startsWith("ohne") || b.startsWith("noch"))) || ZC.sortByLast(a, b), search: true },
      { k: "besuch", g: "Zeit", l: "Neu seit letztem Besuch", t: "toggle", txt: "neu seit meinem letzten Besuch", test: (o) => isNewV(o) },
    ],
    sort: [
      { k: "hfb", hide: 1, l: "Kategorie", t: "multi", get: (o) => [hfbO(o)], lab: (h) => hfbLbl(h) },
      { k: "stand", l: "Status", base: 1, mob: 1, pre: "", any: "im Sortiment", all: "im Sortiment", t: "single", opts: [["neu", "neu (30 Tage)"], ["letzte", "letzte Chance"], ["weg", "ausgelistet"], ["auch", "alle, auch ausgelistete"]],
        test: (o, v) => (v === "weg" ? !!o.gone : v === "neu" ? !o.gone && !!o.first && day(o.first) >= dIso(30) : v === "letzte" ? !!o.last && !o.gone : true), dflt: (o) => !o.gone },
      { k: "bereich", l: "Kategorie", base: 1, mob: 1, pre: "aus", any: "allen Bereichen", t: "multi", get: (o) => [o.top] },
      { k: "sub", l: "Unterkategorie", base: 1, show: (f) => on(f.bereich), pre: "in", t: "multi", get: (o) => (o.sub ? [o.sub] : []), search: true },
      { k: "sub2", l: "Rubrik", base: 1, show: (f) => on(f.sub), pre: "in", t: "multi", get: (o) => (o.sub2 ? [o.sub2] : []), search: true },
      { k: "farbe", g: "Was", l: "Farbe", pre: "in", t: "multi", get: (o) => (o.cols.length ? o.cols : ["ohne Angabe"]) },
      { k: "tech", l: "Technik", base: 1, pre: "mit", t: "multi", get: (o) => techOf(o.id), ord: (a, b) => ["Elektro", "USB", "Bluetooth", "Matter", "LED/Licht", "Smart"].indexOf(a) - ["Elektro", "USB", "Bluetooth", "Matter", "LED/Licht", "Smart"].indexOf(b) },
      { k: "preis", l: "Preis", base: 1, mob: 1, pre: "für", any: "jeden Preis", t: "range", get: (o) => o.price },
      { k: "chg", l: "Preis geändert", base: 1, pre: "deren Preis", all: "alle", t: "single", opts: [["d30", "gesenkt (30 Tage)"], ["u30", "erhöht (30 Tage)"], ["red", "reduziert mit Vorher-Preis"], ["any", "seit Beginn geändert"]], test: (o, v) => { if (v === "red") return !!o.prev; const c = lastChg(o); if (!c) return false; if (v === "any") return true; return c.d >= dIso(30) && (v[0] === "d" ? c.to < c.from : c.to > c.from); } },
      { k: "wo", l: "Märkte", base: 1, mob: 1, need: "R", pre: "", any: "in allen Märkten", all: "alle", t: "single", opts: [["mine", "in meinen Märkten erhältlich"], ["notmine", "in keinem meiner Märkte erhältlich"]],
        test: (o, v) => { if (o.nMk == null) return false; if (v === "selten") return o.nMk >= 1 && o.nMk <= 5; if (v === "fast") return o.nKn >= 10 && o.nMk / o.nKn >= 0.9; const c = MINE().map((m) => carries(o, m)).filter((x) => x !== null); if (!c.length) return false; return v === "mine" ? c.some(Boolean) : !c.some(Boolean); } },
      { k: "coll", g: "Was", l: "Kollektion", pre: "aus der Kollektion", t: "multi", get: (o) => o.colls, ord: (a, b) => b.localeCompare(a, "de") },
      { k: "des", g: "Was", l: "Designer", pre: "von", need: "F", t: "multi", get: (o) => S.facets.ppl.get(o.id) || (S.facets.by.has(o.id) ? ["ohne Namen (IKEA of Sweden)"] : ["noch unbekannt"]), ord: (a, b) => ((a.startsWith("ohne") || a.startsWith("noch")) - (b.startsWith("ohne") || b.startsWith("noch"))) || ZC.sortByLast(a, b), search: true },
      { k: "mat", g: "Was", l: "Material", pre: "aus", need: "F", t: "multi", get: (o) => [S.facets.matBy.get(o.id) || "noch unbekannt"], search: true },
      { k: "typ", g: "Was", l: "Art", all: "Einzelartikel", t: "single", opts: [["SPR", "nur Sets"], ["beide", "Einzelartikel und Sets"]], dflt: (o) => o.type !== "SPR", test: (o, v) => (v === "beide" ? true : o.type === v) },
      { k: "bew", g: "Was", l: "Bewertung", all: "alle", t: "single", opts: [["4", "mit mind. 4 Sternen"], ["4.5", "mit mind. 4,5 Sternen"]], test: (o, v) => o.rcount >= 5 && o.rating >= +v },
      { k: "gemerkt", hide: 1, g: "Was", l: "Nur gemerkte Artikel", t: "toggle", txt: "nur gemerkte", test: (o) => FAVS().has(o.no) },
      { k: "rabattk", hide: 1, g: "Preis", l: "Reduziert", t: "toggle", txt: "mit durchgestrichenem Vorher-Preis", test: (o) => !!o.prev },
      { k: "neu", hide: 1, g: "Zeit", l: "Neu im Sortiment", pre: "neu seit", t: "single", opts: [["7", "7 Tagen"], ["30", "30 Tagen"], ["90", "90 Tagen"]], test: (o, v) => !!o.first && day(o.first) >= dIso(+v) },
      { k: "ikt", g: "Preis", l: "IKEA-Markierung", pre: "mit", t: "multi", get: (o) => [IKTAG[o.tag], o.vto ? (isTemp(o) ? "befristet (höchstens 90 Tage)" : "dauerhaft gesenkt") : ""].filter((x, i, l) => x && l.indexOf(x) === i) },
      { k: "letzte", hide: 1, g: "Zeit", l: "Letzte Chance", t: "toggle", txt: "nur Artikel mit „letzte Chance“", test: (o) => !!o.last && !o.gone },
      { k: "fehlt", g: "Wo", l: "Fehlt in", pre: "die fehlen in", need: "R", t: "multi", get: (o) => (S.rng ? S.rng.st.filter((s) => carries(o, s.id) === false).map((s) => s.id) : []), lab: nameOf, ord: (a, b) => (isMine(b) - isMine(a)) || nameOf(a).localeCompare(nameOf(b), "de"), search: true },
      { k: "ausland", hide: 1, g: "Wo", l: "Andere Länder", need: "I", t: "single", opts: [["10", "im Ausland mind. 10 % günstiger"], ["25", "im Ausland mind. 25 % günstiger"], ["teurer", "in Deutschland am günstigsten"], ["nurde", "in keinem gemessenen Land außer Deutschland"]],
        test: (o, v) => { const ab = abroad(o); if (v === "nurde") return S.intl?.pos && !ab.length; const e = ab.map((x) => x.eur).filter((x) => x != null); if (!e.length || !o.price) return false; const min = Math.min(...e); return v === "teurer" ? min >= o.price : min <= o.price * (1 - +v / 100); } },
      { k: "fund", hide: 1, g: "Wo", l: "Gerade in der Fundgrube", t: "toggle", txt: "gerade auch in der Fundgrube", test: (o) => fundNow().has(o.no) },
    ],
  };
  const defsOf = (tab) => DEF[tab].filter((d) => !d.need || (d.need === "R" ? !!S.rng : d.need === "I" ? !!S.intl : !!S.facets));
  const on = (v) => !(v == null || v === "" || v === false || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !v.min && !v.max));
  const ok1 = (d, o, v) => { if (!on(v)) return d.dflt ? d.dflt(o) : true; if (d.t === "multi") return d.get(o).some((x) => v.includes(x)); if (d.t === "range") { const x = d.get(o); return x != null && (!v.min || x >= +v.min) && (!v.max || x <= +v.max); } return d.test(o, v); };
  const hay = (o) => o._h || (o._h = fold(`${o.name || o.title} ${o.kind || o.product_description} ${o.offer_description || ""} ${o.no} ${fNo(o.no)} ${o.col || ""} ${o.market || ""} ${o.cat || ""}`));
  const qok = (o, q) => { if (!q) return true; const terms = fold(q).split(/\s+/).filter(Boolean); const h = hay(o); return terms.every((t) => h.includes(t)); };
  function passAll(o, tab, f, ex) {
    if (tab === "fund" && !f.zeit && !o.active && !S.asof) return false;
    if (!qok(o, f.q)) return false;
    for (const d of defsOf(tab)) if (d.k !== ex && !ok1(d, o, f[d.k])) return false;
    return true;
  }
  // Zeitmaschine: Stand an einem früheren Tag aus Preisverlauf, Erscheinen/Auslisten und Fundgrube-Zeiträumen rekonstruieren
  const priceAt = (a, D) => { let v = a.ph[0]?.[1]; for (const [t, p] of a.ph) if (day(t) <= D && p != null) v = p; return v; };
  function itemsAt(D) { return S.kat.items.filter((a) => !a.stub && day(a.first || a.first_seen) <= D && (!a.gone || day(a.gone) > D)).map((a) => { const c = Object.create(a); c.price = priceAt(a, D); c.prev = null; c.gone = null; c.ph = a.ph.filter((p) => day(p[0]) <= D); return c; }); }
  function offersAt(D) { return FALL().filter((o) => (o.base ? day(S.baseTs) <= D : o.start <= D) && (!o.end || o.end >= D)).map((o) => { const c = Object.create(o); c.active = true; c.age = o.base ? 999 : daysBetween(o.start, D); return c; }); }
  const srcOf = (tab, f) => {
    const at = S.asof, k = at ? `s-at-${tab}-${at}-${S.repo.archive ? 1 : 0}` : tab === "fund" ? (f.zeit ? "s-fall" + (S.repo.archive ? 1 : 0) : "s-fa") : "s-kat";
    if (!memo.has(k)) memo.set(k, at ? (tab === "fund" ? offersAt(at) : itemsAt(at)) : tab === "fund" ? (f.zeit ? FALL() : FA()) : S.kat.items.filter((o) => !o.stub));
    return memo.get(k);
  };
  const apply = (tab, f, ex) => srcOf(tab, f).filter((o) => passAll(o, tab, f, ex));
  function optsOf(d, tab, f) {
    const k = `o|${tab}|${d.k}|${JSON.stringify(f)}`;
    if (memo.has(k)) return memo.get(k);
    let out;
    if (d.t === "single") out = d.opts.map(([v, l]) => ({ v, l, n: apply(tab, { ...f, [d.k]: v }).length }));
    else { const b = apply(tab, f, d.k), m = new Map(); for (const o of srcOf(tab, f)) for (const x of d.get(o)) if (!m.has(x)) m.set(x, 0); for (const o of b) for (const x of d.get(o)) m.set(x, (m.get(x) || 0) + 1); out = [...m].sort(d.ord ? (a, c) => d.ord(a[0], c[0]) : (a, c) => c[1] - a[1] || String(a[0]).localeCompare(String(c[0]), "de")).map(([v, n]) => ({ v, l: d.lab ? d.lab(v) : v, n })); }
    memo.set(k, out); return out;
  }
  const valTxt = (d, v) => { if (d.t === "multi") { if (d.mine && MINE().length && sameSet(v, MINE())) return "meinen Märkten"; const ls = v.map((x) => (d.lab ? d.lab(x) : x)); return ls.length > 3 ? `${ls.slice(0, 2).join(", ")} und ${ls.length - 2} weiteren` : ls.join(" oder "); } if (d.t === "range") return v.min && v.max ? `${eur0(+v.min)} bis ${eur0(+v.max)}` : v.max ? `höchstens ${eur0(+v.max)}` : `mindestens ${eur0(+v.min)}`; if (d.t === "toggle") return d.txt; return d.opts.find((x) => x[0] === v)?.[1] || v; };
  const sentence = (tab, f) => defsOf(tab).filter((d) => d.base || on(f[d.k])).map((d) => `${d.pre ? d.pre + " " : ""}${on(f[d.k]) ? valTxt(d, f[d.k]) : d.any}${d.post ? " " + d.post : ""}`).join(" ").replace(/ +/g, " ") + (f.q ? ` mit „${f.q}“` : "");
  const isNewV = (o) => !!S.prevVisit && !o.base && o.first_seen > S.prevVisit;
  const nv = (o) => (o.active && isNewV(o) ? `<i class="nv" title="neu seit deinem letzten Besuch"></i>` : "");
  const fundNow = () => { if (!memo.has("fn")) memo.set("fn", FA().reduce((m, o) => m.set(o.no, [...(m.get(o.no) || []), o]), new Map())); return memo.get("fn"); };
  const fundAll = () => { const k = "fa" + (S.repo.archive ? 1 : 0); if (!memo.has(k)) memo.set(k, FALL().reduce((m, o) => m.set(o.no, [...(m.get(o.no) || []), o]), new Map())); return memo.get(k); };

  function optList(d, tab, f, where = "pop", lim = 0) {
    const v = f[d.k];
    if (d.t === "range") return `<div class="range"><input type="number" min="0" inputmode="decimal" placeholder="ab €" id="r-${where}-${d.k}-min" data-range="${d.k}" data-side="min" value="${esc(v?.min || "")}" aria-label="ab Euro"><span>bis</span><input type="number" min="0" inputmode="decimal" placeholder="€" id="r-${where}-${d.k}-max" data-range="${d.k}" data-side="max" value="${esc(v?.max || "")}" aria-label="bis Euro"></div>`;
    if (d.t === "toggle") return `<label class="opt"><input type="checkbox" data-tg="${d.k}" ${v ? "checked" : ""}><span>${esc(d.txt)}</span><small>${nf(apply(tab, { ...f, [d.k]: true }).length)}</small></label>`;
    let os = optsOf(d, tab, f); const sq = S.sq[d.k] || "";
    if (d.search && sq) os = os.filter((o) => fold(o.l).includes(fold(sq)));
    const allN = os.length; if (lim && !S.more[d.k] && !sq && os.length > lim) { const sel = os.filter((o) => (v || []).includes?.(o.v)); os = [...new Set([...os.slice(0, lim), ...sel])]; }
    const mineOpt = d.mine && MINE().length ? `<label class="opt sep"><input type="checkbox" data-mine="${d.k}" ${sameSet(v, MINE()) ? "checked" : ""}><span>Meine Märkte <span class="kd">(s. Einstellungen)</span></span></label>` : "";
    const allOpt = d.t === "single" ? `<label class="opt"><input type="radio" name="${where}${tab}${d.k}" data-k="${d.k}" data-v="" ${on(v) ? "" : "checked"}><span>${esc(d.all || "alle")}</span></label>` : "";
    return `${allOpt}${d.search && (allN > 8 || sq) ? `<input type="search" id="sq-${where}-${d.k}" data-sq="${d.k}" placeholder="suchen" value="${esc(sq)}" aria-label="${esc(d.l)} suchen">` : ""}${mineOpt}${os.map((o) => { const c = d.t === "multi" ? (v || []).includes(o.v) : v === o.v; const mine = d.mine || d.k === "fehlt" ? isMine(o.v) : false; return `<label class="opt ${o.n || c ? "" : "zero"}"><input type="${d.t === "multi" ? "checkbox" : "radio"}" name="${where}${tab}${d.k}" data-k="${d.k}" data-v="${esc(o.v)}" ${c ? "checked" : ""}><span>${d.k === "farbe" ? sq_(o.v) : ""}${esc(o.l)}</span><small>${nf(o.n)}</small></label>`; }).join("")}${lim && allN > lim && !sq ? `<button class="lnk more" data-more="${d.k}">${S.more[d.k] ? "weniger" : `alle ${allN} zeigen`}</button>` : ""}${d.t === "single" && v && where === "pop" ? `<button class="lnk" data-reset="${d.k}" style="margin-top:6px;display:block">zurücksetzen</button>` : ""}`;
  }
  const GRP = ["Was", "Preis", "Zeit", "Wo"];
  // weitere Filter (nicht in der Leiste): je Gruppe, jeder Filter einklappbar; aktive sind aufgeklappt
  function moreFilters(tab, f, where) {
    const defs = defsOf(tab).filter((d) => !d.base);
    return GRP.map((g) => [g, defs.filter((d) => d.g === g)]).filter(([, l]) => l.length).map(([g, l]) => `<div class="grp">${g}</div>${l.map((d) => `<details class="fd" ${on(f[d.k]) || S.fo[d.k] ? "open" : ""} data-fd="${d.k}"><summary>${esc(d.l)}${on(f[d.k]) ? ` <b>· ${esc(String(shortOf(d, f)).slice(0, 24))}</b>` : ""}</summary>${on(f[d.k]) ? `<button class="lnk on" data-reset="${d.k}">zurücksetzen</button>` : ""}${optList(d, tab, f, where, 7)}</details>`).join("")}`).join("");
  }
  const shortOf = (d, f) => { const v = f[d.k]; if (!on(v)) return ""; if (d.t === "multi") return v.length === 1 ? (d.lab ? d.lab(v[0]) : v[0]) : `${v.length}`; if (d.t === "range") return valTxt(d, v); if (d.t === "toggle") return "ja"; return d.opts.find((x) => x[0] === v)?.[1] || ""; };
  function sideFilters(tab, f) {
    const close = tab === "sort" && parseHash().name === "sortiment" ? `<button class="lnk sideclose" data-sidetg>‹ Filter ausblenden</button>` : "";
    const defs = defsOf(tab).filter((d) => !d.hide && !d.top && (!d.show || d.show(f))), box = (d) => `<div class="fg"><h4>${esc(d.l)}${on(f[d.k]) ? `<button class="on" data-reset="${d.k}">zurücksetzen</button>` : ""}</h4>${optList(d, tab, f, "side", 5)}</div>`;
    const nMore = defs.filter((d) => !d.base && on(f[d.k])).length;
    return `<aside class="side" aria-label="Filter">${close}${defs.filter((d) => d.base).map(box).join("")}${GRP.map((g) => [g, defs.filter((d) => !d.base && d.g === g)]).filter(([, l]) => l.length).map(([g, l]) => `<div class="grp">${g}</div>${l.map(box).join("")}`).join("")}</aside>`;
  }
  // Handy: je Filter eine wischbare Zeile mit direkt anklickbaren Werten
  function chipFilters(tab, f) {
    const defs = defsOf(tab).filter((d) => d.mob || (d.show && d.show(f) && d.base && !d.hide)), row = (d) => `<div class="cr${on(f[d.k]) ? " set" : ""}"><span class="cl">${esc(d.l)}${on(f[d.k]) ? ` <button class="lnk" data-reset="${d.k}" aria-label="${esc(d.l)} zurücksetzen">×</button>` : ""}</span><div class="co">${optList(d, tab, f, "chip", 10)}</div></div>`;
    return `<div class="chips" aria-label="Filter">${defs.filter((d) => d.base).map(row).join("")}${defs.filter((d) => !d.base).map(row).join("")}</div>`;
  }
  // Filterleiste: ein Knopf je Angabe; Tippen öffnet die Auswahl, jede Auswahl wirkt sofort. Aktive Angaben darunter als Marken.
  function filterBar(tab, f, extra = {}) {
    const defs = defsOf(tab), short = (d) => { const v = f[d.k]; if (!on(v)) return ""; if (d.t === "multi") return v.length === 1 ? (d.lab ? d.lab(v[0]) : v[0]) : `${v.length}`; if (d.t === "range") return valTxt(d, v); if (d.t === "toggle") return "ja"; return d.opts.find((x) => x[0] === v)?.[1] || ""; };
    const nMore = defs.filter((d) => !d.base && on(f[d.k])).length;
    const moreB = `<span class="fb"><button class="${nMore ? "set" : ""}" data-pop="__more" aria-expanded="${S.open === "__more"}">Mehr Filter${nMore ? `: <b>${nMore}</b>` : ""}</button></span>`;
    const btn = (d) => `<span class="fb"><button class="${on(f[d.k]) ? "set" : ""}" data-pop="${d.k}" aria-expanded="${S.open === d.k}">${esc(d.l)}${on(f[d.k]) ? `: <b>${esc(String(short(d)).slice(0, 24))}</b>` : ""}</button></span>`;
    const toks = [];
    for (const d of defs) { const v = f[d.k]; if (!on(v)) continue; if (d.t === "multi") v.forEach((x) => toks.push([d.k, x, `${d.l}: ${d.lab ? d.lab(x) : x}`])); else toks.push([d.k, "", `${d.l}: ${valTxt(d, v)}`]); }
    if (f.q) toks.unshift(["q", "", `Suche: „${f.q}“`]);
    const opt = (attr, val, cur, l) => `<label class="opt"><input type="radio" ${attr}="${val}" ${cur ? "checked" : ""}><span>${esc(l)}</span></label>`;
    const sortB = `<span class="fb"><button data-pop="__sort" aria-expanded="${S.open === "__sort"}">${esc((SORT_L[tab].find(([k]) => k === S.sort[tab]) || SORT_L[tab][0])[1])}${S.rev[tab] ? " (umgekehrt)" : ""}</button></span>`;
    const viewL = tab === "sort" ? `${{ serie: "Serien", koll: "Kollektionen" }[S.grp] || "einzeln"} · ${VK("sort") ? "Kacheln" : "Liste"}` : VK("fund") ? "Kacheln" : "Liste";
    const viewB = `<span class="fb"><button data-pop="__view" aria-expanded="${S.open === "__view"}">Ansicht: ${esc(viewL)}</button></span>`;
    // Aufgeklappte Auswahl: direkt unter der Leiste, über dem Inhalt (verschiebt nichts); jede Auswahl wirkt sofort
    const od = defs.find((d) => d.k === S.open);
    const panel = (title, body) => `<div class="pop drop"><div class="poph"><b>${esc(title)}</b><button class="x" data-shut aria-label="schließen">×</button></div>${body}</div>`;
    const popH = S.open === "__more" ? panel("Weitere Filter", moreFilters(tab, f, "pop"))
      : S.open === "__sort" ? panel("Sortierung", `${SORT_L[tab].map(([k, l]) => opt("data-srtpick", k, S.sort[tab] === k, l)).join("")}<h4>Reihenfolge</h4>${opt("data-srtdir", "0", !S.rev[tab], "wie genannt")}${opt("data-srtdir", "1", !!S.rev[tab], "umgekehrt")}`)
      : S.open === "__view" ? panel("Ansicht", `${tab === "sort" ? `<h4>Zeilen</h4>${opt("data-grppick", "aus", S.grp !== "serie" && S.grp !== "koll", "einzeln")}${opt("data-grppick", "serie", S.grp === "serie", "Serien")}${opt("data-grppick", "koll", S.grp === "koll", "Kollektionen")}<h4>Darstellung</h4>` : ""}${opt("data-viewpick", "liste", !VK(tab), "Liste")}${opt("data-viewpick", "kacheln", VK(tab), "Kacheln")}`)
      : od ? panel(od.l, optList(od, tab, f)) : "";
    const search = `<span class="fb srch"><input type="search" id="${extra.qid || "q-" + tab}" data-q="${tab}" placeholder="Suchen" value="${esc(f.q || "")}" aria-label="Name oder Artikelnummer suchen"></span>`;
    if (tab === "fund" && toks.length && !extra.noSave) toks.push(["__save", "", ""]);
    const zd = defs.find((d) => d.top), seg = zd ? `<span class="seg zt" role="group" aria-label="${esc(zd.l)}"><button data-zt="" aria-pressed="${!on(f[zd.k]) || f[zd.k] === "alle"}">${esc(zd.all)}</button>${zd.opts.map(([v2, l2]) => `<button data-zt="${v2}" aria-pressed="${f[zd.k] === v2}">${esc(l2)}</button>`).join("")}</span>` : "";
    return `<div class="fbw"><div class="fbar">${search}${seg}${sortB}${viewB}</div>${popH}</div>${innerWidth < 1000 ? chipFilters(tab, f) : ""}${toks.length ? `<div class="toks">${toks.map(([k, v, l]) => (k === "__save" ? "" : `<button data-untok="${k}" data-v="${esc(v)}" title="entfernen">${esc(l)} <span aria-hidden="true">×</span></button>`)).join("")}<button class="lnk" data-clear>alle entfernen</button>${toks.some((t) => t[0] === "__save") ? `<button class="lnk" data-savesearch>als Suche merken</button>` : ""}</div>` : ""}`;
  }

  /* ================= Diagramme ================= */
  const X0 = () => ms(S.t0 || dIso(180)), X1 = () => ms(TODAY);
  const NARROW = () => innerWidth < 700, VW = () => (NARROW() ? 400 : 760);
  function axisMonths(x, h) { const out = [], t0 = new Date(X0()); for (let d = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + 1, 1)); +d <= X1(); d.setUTCMonth(d.getUTCMonth() + 1)) { const xx = x(d.toISOString().slice(0, 10)); out.push(`<line x1="${xx}" x2="${xx}" y1="0" y2="${h}" stroke="var(--rule)"/><text x="${xx + 4}" y="${h - 4}">${["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"][d.getUTCMonth()]}</text>`); } return out.join(""); }
  function timeline(a, offs) {
    const W = VW(), pl = NARROW() ? 44 : 58, pr_ = NARROW() ? 44 : 16, h1 = 150, gap = 18, h2 = 46, H = h1 + gap + h2 + 22;
    const x = (d) => pl + (Math.min(Math.max(ms(d), X0()), X1()) - X0()) / Math.max(1, X1() - X0()) * (W - pl - pr_);
    const ph = a ? a.ph.map(([t, v]) => [day(t), v]).filter((p) => p[1] != null) : [];
    let line = "";
    if (ph.length) {
      const vs = ph.map((p) => p[1]), lo = Math.min(...vs), hi = Math.max(...vs), pad = Math.max((hi - lo) * 0.35, hi * 0.08), y = (v) => 10 + (1 - (v - (lo - pad)) / ((hi + pad) - (lo - pad))) * (h1 - 20);
      let d = ""; ph.forEach(([t, v], i) => { d += i ? `H${x(t).toFixed(1)}V${y(v).toFixed(1)}` : `M${x(t).toFixed(1)} ${y(v).toFixed(1)}`; }); d += `H${x(a.gone || TODAY).toFixed(1)}`;
      line = `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2"/>${ph.map(([t, v]) => `<circle cx="${x(t)}" cy="${y(v)}" r="3.5" fill="var(--ink)"/><text class="lab" x="${x(t) + 6}" y="${y(v) - 7}">${eur(v)}</text>`).join("")}`
        + (a.first ? `<line x1="${x(a.first)}" x2="${x(a.first)}" y1="0" y2="${h1}" stroke="var(--ink)" stroke-dasharray="2 3"/><text x="${x(a.first) + 4}" y="10">neu</text>` : `<text x="${pl}" y="${h1 + 4}">← schon vor Beginn der Erfassung im Sortiment</text>`)
        + (a.gone ? `<line x1="${x(a.gone)}" x2="${x(a.gone)}" y1="0" y2="${h1}" stroke="var(--red)" stroke-dasharray="2 3"/><text x="${x(a.gone) - 4}" y="10" text-anchor="end" style="fill:var(--red)">ausgelistet</text>` : "");
    } else line = `<text x="${pl}" y="${h1 / 2}">kein regulärer Preis bekannt</text>`;
    const fy = h1 + gap;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Preis und Fundgrube über die Zeit">${axisMonths(x, H)}${line}
      <text x="${pl - 8}" y="${fy + 14}" text-anchor="end">Fund-</text><text x="${pl - 8}" y="${fy + 27}" text-anchor="end">grube</text><line x1="${pl}" x2="${W - pr_}" y1="${fy + h2}" y2="${fy + h2}" stroke="var(--rule)"/>
      ${offs.map((o) => { const x1 = x(o.base ? S.t0 : o.start), x2 = x(o.end || TODAY), yy = fy + 6 + ((o.disc ?? 0) / 75) * (h2 - 12); return `<line x1="${x1}" x2="${Math.max(x2, x1 + 3)}" y1="${yy}" y2="${yy}" stroke="${isMine(o.mid) ? "var(--blue)" : "var(--blue2)"}" stroke-width="${isMine(o.mid) ? 5 : 3}" stroke-linecap="round"><title>${esc(o.market)}: ${eur(o.price)} (−${o.disc ?? "?"} %), ${o.base ? "seit Beginn" : fD(o.start)}${o.end ? " bis " + fD(o.end) : " bis heute"}</title></line>`; }).join("")}
    </svg><div class="legend"><span><i style="background:var(--ink)"></i>regulärer Preis</span><span><i style="background:var(--blue)"></i>Fundgrube in meinen Märkten</span><span><i style="background:var(--blue2)"></i>Fundgrube anderswo</span><span>Fundgrube-Striche: je höher, desto größer der Rabatt</span></div>`;
  }
  function lanes(list, cur, label) {      // HTML statt SVG: am Handy Name über der Bahn, immer lesbar
    const pc = (d) => ((Math.min(Math.max(ms(d), X0()), X1()) - X0()) / Math.max(1, X1() - X0()) * 100).toFixed(2);
    const months = []; const t0 = new Date(X0()); for (let d = new Date(Date.UTC(t0.getUTCFullYear(), t0.getUTCMonth() + 1, 1)); +d <= X1(); d.setUTCMonth(d.getUTCMonth() + 1)) months.push([pc(d.toISOString().slice(0, 10)), ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"][d.getUTCMonth()]]);
    const axis = `<div class="lt ax">${months.map(([x, l]) => `<span style="left:${x}%">${l}</span>`).join("")}</div>`;
    return `<div class="lanes"><div class="ln"><div class="ll"></div>${axis}</div>${list.map((a) => { const s0 = a.first || S.t0, e = a.gone || TODAY; return `<div class="ln" data-go="#/artikel?id=${encodeURIComponent(a.id)}"><div class="ll" style="font-weight:${a.id === cur ? 700 : 500}">${esc(label(a))}</div><div class="lt">${months.map(([x]) => `<s style="left:${x}%"></s>`).join("")}<i class="${a.gone ? "g" : ""} ${a.first ? "" : "pre"}" style="left:${pc(s0)}%;width:${Math.max(0.8, pc(e) - pc(s0))}%"></i>${a.first ? `<b style="left:${pc(a.first)}%"></b>` : ""}${a.gone ? `<em>ausgelistet ${fS(a.gone)}</em>` : ""}</div></div>`; }).join("")}</div>
      <div class="legend"><span><i style="background:var(--ink)"></i>im Sortiment</span><span><i style="background:var(--mark);border:1px solid var(--ink);border-radius:50%"></i>neu erschienen</span><span><i style="background:var(--mut)"></i>ausgelistet</span><span>verblasst links: schon vor Beginn der Erfassung</span></div>`;
  }
  function bars(rows, { fmt = nf, hl = () => false, max, pre = () => "", go } = {}) { const mx = max || Math.max(...rows.map((r) => r[1]), 1); return `<table style="width:100%"><tbody>${rows.map(([l, v, extra]) => `<tr ${go ? `data-go="${esc(go(l))}" style="cursor:pointer"` : ""}><td style="width:38%;padding:4px 12px 4px 0;font-size:13px;border:0;${hl(l) ? "font-weight:700" : ""}">${pre(l)}${esc(l)}</td><td style="padding:4px 12px 4px 0;border:0"><div class="trk"><i class="${hl(l) ? "hl" : ""}" style="width:${Math.max(0, v / mx * 100).toFixed(1)}%"></i></div></td><td class="r tn" style="padding:4px 0;font-size:13px;width:90px;border:0">${fmt(v)}${extra ? ` <span class="kd">${extra}</span>` : ""}</td></tr>`).join("")}</tbody></table>`; }
  function thumbs(rows, fmt = nf) { const mx = Math.max(...rows.map((r) => r.v), 1); return rows.map((r) => `<div class="tb" data-go="${esc(r.go)}"><img src="${esc(r.img)}" alt="" loading="lazy"><span><b>${esc(r.l)}</b><br><span class="kd">${esc(r.s || "")}</span></span><div class="trk"><i style="width:${(r.v / mx * 100).toFixed(1)}%"></i></div><span class="r tn">${fmt(r.v)}</span></div>`).join(""); }
  function strip(groups) {
    const W = VW(), nar = NARROW(), pl = nar ? 96 : 190, pr_ = nar ? 92 : 150, rh = 32, top = 22, H = groups.length * rh + top + 22, ticks = nar ? [10, 100, 1000] : [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000], lo = Math.log10(2), hi = Math.log10(6000), x = (v) => pl + (Math.log10(Math.max(v, 2)) - lo) / (hi - lo) * (W - pl - pr_);
    const tk = (y) => ticks.map((t) => `<text x="${x(t)}" y="${y}" text-anchor="middle">${nf(t)} €</text>`).join("");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Preise je Bereich">${ticks.map((t) => `<line x1="${x(t)}" x2="${x(t)}" y1="${top - 6}" y2="${H - 18}" stroke="var(--rule)"/>`).join("")}${tk(10)}${tk(H - 4)}
      <text x="${W}" y="10" text-anchor="end">Median · Spanne</text>
      ${groups.map((g, i) => { const y = top + i * rh + 12, ps = g.items.map((a) => a.price).filter((p) => p != null), med = qn(ps, 0.5), sample = g.items.length > 400 ? g.items.filter((_, j) => j % Math.ceil(g.items.length / 400) === 0) : g.items; return `<text x="0" y="${y + 4}" class="lab">${esc(nar ? g.l.slice(0, 13) : g.l.slice(0, 26))}</text>${sample.map((a, j) => `<circle cx="${x(a.price)}" cy="${y + ((j % 3) - 1) * 4}" r="2.4" fill="var(--mut)" fill-opacity=".35"/>`).join("")}${med != null ? `<line x1="${x(med)}" x2="${x(med)}" y1="${y - 10}" y2="${y + 10}" stroke="var(--ink)" stroke-width="2"/><text x="${W}" y="${y}" text-anchor="end" class="lab">${eur0(med)}</text><text x="${W}" y="${y + 12}" text-anchor="end">${eur0(Math.min(...ps))}–${eur0(Math.max(...ps))}</text>` : ""}`; }).join("")}</svg><div class="legend"><span><i style="background:var(--mut);opacity:.5;border-radius:50%"></i>ein Artikel</span><span><i style="background:var(--ink);width:2px"></i>Median (rechts als Zahl, darunter günstigster bis teuerster)</span><span>Achse logarithmisch</span></div>`;
  }
  function weekBars(up, down, labels, { a = "neu", b = "ausgelistet" } = {}) {
    const W = VW(), pl = 34, pr_ = 6, H = 190, mid = 90, n = up.length, bw = (W - pl - pr_) / n, mx = Math.max(...up, ...down, 1), sc = 78 / mx;
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${a} und ${b}"><line x1="${pl}" x2="${W}" y1="${mid}" y2="${mid}" stroke="var(--ink)"/>
      ${up.map((v, i) => `<rect x="${pl + i * bw + 1}" y="${mid - v * sc}" width="${Math.max(1, bw - 2)}" height="${v * sc}" fill="var(--ink)"><title>${labels[i]}: ${v} ${a}</title></rect>${v && n <= (NARROW() ? 13 : 30) ? `<text x="${pl + i * bw + bw / 2}" y="${mid - v * sc - 4}" text-anchor="middle">${v}</text>` : ""}`).join("")}
      ${down.map((v, i) => `<rect x="${pl + i * bw + 1}" y="${mid + 1}" width="${Math.max(1, bw - 2)}" height="${v * sc}" fill="var(--red)"><title>${labels[i]}: ${v} ${b}</title></rect>${v && n <= (NARROW() ? 13 : 30) ? `<text x="${pl + i * bw + bw / 2}" y="${mid + v * sc + 12}" text-anchor="middle">${v}</text>` : ""}`).join("")}
      ${labels.map((l, i) => (i % Math.ceil(n / (NARROW() ? 5 : 9)) ? "" : `<text x="${pl + i * bw + 2}" y="${H - 2}">${l}</text>`)).join("")}<text x="${pl - 6}" y="${mid - 70}" text-anchor="end">${a}</text><text x="${pl - 6}" y="${mid + 78}" text-anchor="end">${b}</text></svg>`;
  }
  function areaDays(vals, labels) {
    const W = VW(), H = 170, pl = 40, mx = Math.max(...vals, 1), n = vals.length, x = (i) => pl + i / Math.max(1, n - 1) * (W - pl - 8), y = (v) => 10 + (1 - v / mx) * (H - 34), pts = vals.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Verlauf">${[0.5, 1].map((k) => `<line x1="${pl}" x2="${W}" y1="${y(mx * k)}" y2="${y(mx * k)}" stroke="var(--rule)"/><text x="${pl - 6}" y="${y(mx * k) + 4}" text-anchor="end">${nf(Math.round(mx * k))}</text>`).join("")}<path d="M${pts}L${x(n - 1)} ${H - 24}L${pl} ${H - 24}Z" fill="var(--blue)" fill-opacity=".08"/><path d="M${pts}" fill="none" stroke="var(--blue)" stroke-width="2"/>${labels.map((l, i) => (i % Math.ceil(n / (NARROW() ? 4 : 7)) ? "" : `<text x="${x(i)}" y="${H - 4}">${l}</text>`)).join("")}</svg>`;
  }
  const spark = (a) => { const W = 70, H = 18, t0 = X0(), t1 = X1(), xs = (d) => (Math.min(Math.max(ms(d), t0), t1) - t0) / Math.max(1, t1 - t0) * W, ph = a.ph.filter((p) => p[1] != null), vs = ph.map((p) => p[1]); if (!vs.length) return ""; const lo = Math.min(...vs), hi = Math.max(...vs), y = (v) => (hi === lo ? H / 2 : 2 + (1 - (v - lo) / (hi - lo)) * (H - 4)); let d = ""; ph.forEach(([t, v], i) => { d += i ? `H${xs(t).toFixed(1)}V${y(v).toFixed(1)}` : `M${xs(t).toFixed(1)} ${y(v).toFixed(1)}`; }); d += `H${xs(a.gone || TODAY).toFixed(1)}`; const c = lastChg(a); return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="${c ? (c.to < c.from ? "var(--green)" : "var(--red)") : "var(--mut)"}" stroke-width="1.5"/></svg>`; };

  /* ================= Bausteine ================= */
  const favBtn = (no, label) => (no ? `<button class="fav ${FAVS().has(no) ? "on" : ""}" data-fav="${esc(no)}" data-label="${esc(label)}" aria-pressed="${FAVS().has(no)}" aria-label="${FAVS().has(no) ? "gemerkt" : "merken"}">${HEART}</button>` : "");
  const ausOf = (a) => [a.col, a.measure].filter(Boolean).join(" · ");
  const colOf = (a) => (a && a.col) || "";            // in Listen und Kacheln nur die Farbe, keine Maße
  const VK = (k) => (S.view[k] ? S.view[k] === "kacheln" : true);   // Standard überall: Bildkacheln
  const vsw = (k) => `<span class="vsw" role="group" aria-label="Darstellung"><button data-vk="${k}" data-vv="liste" aria-pressed="${!VK(k)}">Liste</button><button data-vk="${k}" data-vv="kacheln" aria-pressed="${VK(k)}">Kacheln</button></span>`;
  const artList = (list, k) => (VK(k) ? tiles(list, false) : rowsSort(list, "aus", false));
  const offList = (list, k, bund = true) => (VK(k) ? tiles(list, true, bund) : rowsFund(list, false, bund));
  // gleiche Artikel bündeln: Gruppen in der Reihenfolge des ersten Auftretens
  const bk = (o) => (o.art && o.art.pk) || o.no || o.id;     // gleiches Produkt (alle Farben/Größen) = eine Gruppe
  const groupsOf = (list) => { const g = new Map(), out = []; for (const o of list) { const k = bk(o); if (!g.has(k)) { g.set(k, []); out.push(g.get(k)); } g.get(k).push(o); } return out; };
  const mkList = (l) => { const ids = [...new Set(l.map((o) => o.mid))].sort((x, y) => isMine(y) - isMine(x)), nm = (m) => esc(nameOf(m)); return ids.slice(0, 3).map(nm).join(", ") + (ids.length > 3 ? ` +${ids.length - 3}` : ""); };
  function bundled(list, row, sum) { return groupsOf(list).map((l) => (l.length === 1 ? row(l[0]) : sum(l) + (S.more["b" + bk(l[0])] ? l.map((o) => row(o).replace("<tr ", '<tr class="bsub" ')).join("") : ""))).join(""); }
  function intlHint(a) {          // praktischer Hinweis auf Artikelseiten: klein, mobil eingeklappt
    if (!a || !S.intl) return "";
    const ab = abroad(a).filter((x) => x.eur != null).sort((x, y) => x.eur - y.eur); if (!ab.length) return "";
    const pc = (x) => (a.price ? Math.round((x.eur / a.price - 1) * 100) : null), cheap = ab.filter((x) => x.eur < a.price * 0.995), best = ab[0], d = pc(best);
    const sum = cheap.length ? `ab <b>${eur(best.eur)}</b> in ${esc(CN(best.c.cc))} <span class="dn">−${Math.abs(d)} %</span> · ${cheap.length} von ${ab.length} Ländern günstiger` : `in keinem von ${ab.length} Ländern günstiger`;
    return `<details class="ih"><summary><span class="kd">Andere Länder</span> ${sum}</summary><div class="ihl">${ab.map((x) => { const p = pc(x); return `<span title="${esc(CN(x.c.cc))}${x.c.cur !== "EUR" ? `: ${esc(local(x.c, x.v))}` : ""}"><b>${esc(x.c.cc.toUpperCase())}</b> ${eur0(x.eur)} <i class="${p < 0 ? "dn" : p > 0 ? "up" : ""}">${p === 0 ? "gleich" : `${p > 0 ? "+" : "−"}${Math.abs(p)} %`}</i></span>`; }).join("")}<span class="kd">Preis in Euro (EZB-Kurs) · Abweichung zum Preis in Deutschland</span></div></details>`;
  }
  const img = (src, alt = "") => (src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : `<span class="noimg" aria-hidden="true"></span>`);
  const fundHint = (a) => { const n = fundNow().get(a.no); return n ? `<span class="fh"><b>${n.length} ${n.length === 1 ? "Angebot" : "Angebote"}</b> ab ${eur(Math.min(...n.map((o) => o.price)))}</span>` : ""; };
  const mineB = (o) => esc(o.market);
  const shortKind = (o) => (o.art ? o.art.kind : String(o.product_description || "").split(",")[0].slice(0, 48));
  const offerName = (o) => `${nv(o)}${esc(o.art ? o.art.name : o.title)} <span style="font-weight:400">${esc(shortKind(o))}</span>`;
  function rowsFund(list, sortable = true, bund = false) {
    const th = (k, l, c = "") => (sortable ? `<th class="${c}" data-sortby="${k}" ${S.sort.fund === k ? `aria-sort="${S.rev.fund ? "ascending" : "descending"}"` : ""}>${l}</th>` : `<th class="${c}">${l}</th>`);
    const sum = (l) => { const o = l[0], ps = l.map((x) => x.price), ds = l.map((x) => x.disc).filter((x) => x != null), op = S.more["b" + bk(o)];
      return `<tr class="bsum" data-bund="${esc(bk(o))}"><td class="im">${img(o.thumb)}</td><td><div class="nm">${offerName(o)}</div><div class="loc"><b>${l.length} Angebote</b>${new Set(l.map((x) => x.no)).size > 1 ? ` in ${new Set(l.map((x) => x.no)).size} Farben/Größen` : ""} · ${mkList(l)}</div><div class="kd vh">${o.art ? esc(colOf(o.art)) + " · " : ""}<span class="lnk">${op ? "zuklappen" : "alle zeigen"}</span></div></td><td class="hide kd">${esc([...new Set(l.map((x) => x.condition).filter(Boolean))].join(", "))}</td><td class="hide tn">${l.some((x) => x.active && !x.base) ? ago(Math.min(...l.filter((x) => x.active && !x.base).map((x) => x.age))) : ""}</td><td class="r">${Math.min(...ps) === Math.max(...ps) ? pr(ps[0]) : `<span class="kd">ab</span> ${pr(Math.min(...ps))}`}<div class="kd"><s>${eur(o.orig)}</s></div></td><td class="r tn dn">${ds.length ? `${Math.min(...ds) === Math.max(...ds) ? "" : "bis "}−${Math.max(...ds)} %` : ""}</td><td>${favBtn(o.no, o.art ? o.art.name : o.title)}</td></tr>`; };
    const row = (o) => `<tr data-go="#/angebot?id=${encodeURIComponent(o.id)}"><td class="im">${img(o.thumb)}</td><td><div class="nm">${offerName(o)}</div><div class="loc">${mineB(o)}<span class="only-m"> · ${esc(o.condition || "")}</span></div>${o.art ? `<div class="kd vh">${esc(colOf(o.art))}${o.art.gone ? " · <span class='up'>ausgelistet</span>" : ""}</div>` : ""}</td><td class="hide">${esc(o.condition || "–")}<div class="kd">${esc(o.reason_discount || "")}</div></td><td class="hide tn">${o.base ? "seit Beginn" : o.active ? ago(o.age) : `${fS(o.start)}–${fS(o.end)}<div class="kd">${daysBetween(o.start, o.end)} Tage da</div>`}</td><td class="r">${pr(o.price)}<div class="kd"><s>${eur(o.orig)}</s></div></td><td class="r tn dn">${o.disc != null ? `−${o.disc} %` : ""}</td><td>${favBtn(o.no, o.art ? o.art.name : o.title)}</td></tr>`;
    return `<div class="tw"><table><thead><tr><th></th>${th("markt", "Artikel und Markt")}<th class="hide">Zustand</th>${th("neu", "eingestellt", "hide")}${th("preis", "Preis", "r")}${th("rabatt", "Rabatt", "r")}<th></th></tr></thead><tbody>${bund ? bundled(list, row, sum) : list.map(row).join("")}</tbody></table></div>`;
  }
  function rowsSort(list, grp = "aus", sortable = true) {
    const th = (k, l, c = "") => (sortable ? `<th class="${c}" data-sortby="${k}" ${S.sort.sort === k ? `aria-sort="${S.rev.sort ? "ascending" : "descending"}"` : ""}>${l}</th>` : `<th class="${c}">${l}</th>`);
    const head = `<thead><tr><th></th>${th("name", "Artikel")}<th class="hide">Bereich</th>${th("preis", "Preis", "r")}${th("chg", "Verlauf", "hide")}${S.rng ? th("verb", "Märkte", "hide") : ""}<th class="hide">Fundgrube</th><th></th></tr></thead>`;
    const r = (a) => { const c = lastChg(a); return `<tr data-go="#/artikel?id=${encodeURIComponent(a.id)}"><td class="im">${img(a.thumb)}</td><td><div class="nm">${esc(a.name)} <span style="font-weight:400">${esc(a.kind)}</span>${a.first && day(a.first) >= dIso(30) ? ` <span class="chip">neu</span>` : ""}${a.gone ? ` <span class="chip up">ausgelistet</span>` : ""}${a.last && !a.gone ? ` <span class="chip">letzte Chance</span>` : ""}</div><div class="kd vh">${esc(colOf(a))}</div></td><td class="hide kd">${esc(a.sub || a.top)}</td><td class="r">${pr(a.price)}${a.prev ? `<div class="kd"><s>${eur(a.prev)}</s></div>` : c ? `<div class="kd tn ${c.to < c.from ? "dn" : "up"}" title="am ${fD(c.d)}" style="white-space:nowrap">${c.to < c.from ? "−" : "+"}${Math.abs(Math.round((c.to / c.from - 1) * 100))} % <span class="hide">am ${fS(c.d)}</span></div>` : ""}</td><td class="hide">${spark(a)}</td>${S.rng ? `<td class="hide tn">${a.nMk != null ? `<span class="bar5"><i style="width:${a.nMk / Math.max(1, a.nKn) * 100}%"></i></span>${a.nMk}` : "–"}</td>` : ""}<td class="hide">${fundHint(a)}</td><td>${favBtn(a.no, a.name)}</td></tr>`; };
    const cols = S.rng ? 8 : 7;
    if (grp === "aus") return `<div class="tw"><table>${head}<tbody>${list.map(r).join("")}</tbody></table></div>`;
    if (grp === "koll") list = list.filter((a) => a.coll);
    if (!list.length) return `<div class="empty">Keine Kollektion in dieser Auswahl. Kollektionen erkennt die App am Jahr im Namen, z. B. IKEA PS 2026.</div>`;
    const byProd = (l) => { const m = new Map(); for (const a of l) { const k = a.pk; m.set(k, [...(m.get(k) || []), a]); } return [...m.values()]; };
    const prodRow = (vs) => {
      const a = vs.find((x) => !x.gone) || vs[0], ps = vs.map((x) => x.price), cols = [...new Set(vs.flatMap((x) => x.cols.slice(0, 1)))], sizes = new Set(vs.map((x) => x.measure).filter(Boolean)).size;
      const total = Math.max(vs.length, ...vs.map((x) => x.nvar || 0)), offers = vs.reduce((n, x) => n + (fundNow().get(x.no)?.length || 0), 0), mk = Math.max(...vs.map((x) => x.nMk ?? -1));
      return `<tr data-go="#/artikel?id=${encodeURIComponent(a.id)}"><td class="im">${img(a.thumb)}</td><td><div class="nm">${esc(a.name)} <span style="font-weight:400">${esc(a.kind)}</span>${vs.every((x) => x.gone) ? ` <span class="chip up">ausgelistet</span>` : ""}</div>
        <div class="kd vh">${cols.length ? `${cols.length} ${cols.length === 1 ? "Farbe" : "Farben"}` : ""}${sizes > 1 ? `${cols.length ? ", " : ""}${sizes} Größen` : ""}${total > vs.length ? ` · ${total - vs.length} weitere bei IKEA, hier noch nicht erfasst` : ""}</div></td>
        <td class="hide kd">${esc(a.sub || a.top)}</td><td class="r">${Math.min(...ps) === Math.max(...ps) ? pr(ps[0]) : `<span class="kd">ab</span> ${pr(Math.min(...ps))}<div class="kd">bis ${eur(Math.max(...ps))}</div>`}</td><td class="hide">${spark(a)}</td>${S.rng ? `<td class="hide tn">${mk >= 0 ? mk : "–"}</td>` : ""}<td class="hide">${offers ? `<span class="fh"><b>${offers} ${offers === 1 ? "Angebot" : "Angebote"}</b></span>` : ""}</td><td>${favBtn(a.no, a.name)}</td></tr>`;
    };
    if (grp === "prod") return `<div class="tw"><table>${head}<tbody>${byProd(list).map(prodRow).join("")}</tbody></table></div>`;
    const gk = (a) => (grp === "koll" ? a.coll : seriesOf(a)), g = new Map(); for (const a of list) g.set(gk(a), [...(g.get(gk(a)) || []), a]);
    return `<div class="tw"><table>${head}<tbody>${[...g.values()].map((l) => { const ps = l.map((a) => a.price), prods = byProd(l); return `<tr class="grp"><td colspan="${cols}">${esc(grp === "koll" ? `Kollektion ${l[0].coll}` : `Serie ${seriesOf(l[0])}`)} · ${prods.length} ${prods.length === 1 ? "Produkt" : "Produkte"}, ${l.length} Artikel · ${Math.min(...ps) === Math.max(...ps) ? eur(ps[0]) : `${eur(Math.min(...ps))} bis ${eur(Math.max(...ps))}`}</td></tr>${prods.map(prodRow).join("")}`; }).join("")}</tbody></table></div>`;
  }
  const mini = (list) => `<div class="tw"><table><tbody>${list.map((a) => `<tr data-go="#/artikel?id=${encodeURIComponent(a.id)}"><td class="im">${img(a.thumb)}</td><td><div class="nm">${esc(a.name)} <span style="font-weight:400">${esc(a.kind)}</span></div><div class="kd">${esc(colOf(a))}${mkTxt(a) ? `${a.col ? " · " : ""}${mkTxt(a)}` : ""}</div></td><td class="r">${pr(a.price)}</td></tr>`).join("")}</tbody></table></div>`;
  // Verfügbarkeit als Satz; ohne Messung nichts
  const mkTxt = (a) => { if (a.nMk == null || !a.nKn) return ""; const mine = MINE().map((m) => mkState(a, m)).filter(Boolean);
    if (mine.length) return mine.includes("vorrätig") ? "in deinen Märkten vorrätig" : mine.some((x) => x !== "nicht im Sortiment") ? "in deinen Märkten gerade nicht vorrätig" : "in deinen Märkten nicht im Sortiment";
    if (S.rng?.hasStock && a.nSt != null) return a.nSt ? `in ${a.nSt} von ${a.nKn} Märkten vorrätig` : "in keinem Markt vorrätig";
    return a.nMk ? `in ${a.nMk} von ${a.nKn} Märkten erhältlich` : "in keinem Markt erhältlich"; };
  const bigT = (src) => (src || "").replace("?f=xs", "?f=s");
  function tiles(list, fund, bund = false) {
    const sumT = (l) => { const o = l[0], a = o.art, ps = l.map((x) => x.price), ds = l.map((x) => x.disc).filter((x) => x != null); return `<div data-go="${new Set(l.map((x) => x.no)).size > 1 && a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/produkt?art=${encodeURIComponent(o.no)}`}">${favBtn(o.no, a ? a.name : o.title)}${img(bigT(o.thumb))}<div class="n">${nv(o)}${esc(a ? a.name : o.title)}</div><div class="k">${esc(shortKind(o))}</div>
      <div class="p"><span class="kd">ab</span> ${pr(Math.min(...ps))}<s class="kd">${eur(o.orig)}</s>${ds.length ? `<span class="dn tn">bis −${Math.max(...ds)} %</span>` : ""}</div><div class="f"><b>${l.length} Angebote</b>${new Set(l.map((x) => x.no)).size > 1 ? ` in ${new Set(l.map((x) => x.no)).size} Farben/Größen` : ""} · <span class="loc">${mkList(l)}</span></div></div>`; };
    if (fund && bund) return `<div class="imgs">${groupsOf(list).map((l) => (l.length > 1 ? sumT(l) : tiles([l[0]], true).slice(18, -6))).join("")}</div>`;
    return `<div class="imgs">${list.map((o) => { const a = fund ? o.art : o, c = a ? lastChg(a) : null; return `<div data-go="${fund ? `#/angebot?id=${encodeURIComponent(o.id)}` : `#/artikel?id=${encodeURIComponent(o.id)}`}">${favBtn(o.no, a ? a.name : o.title)}${img(bigT(o.thumb))}<div class="n">${fund ? nv(o) : ""}${esc(a ? a.name : o.title)}</div><div class="k">${esc(fund ? shortKind(o) : a.kind)}</div>
      <div class="p">${pr(o.price)}${fund ? `<s class="kd">${eur(o.orig)}</s>${o.disc != null ? `<span class="dn tn">−${o.disc} %</span>` : ""}` : a.prev ? `<s class="kd">${eur(a.prev)}</s>` : c && c.d >= dIso(30) ? `<span class="tn ${c.to < c.from ? "dn" : "up"}">${c.to < c.from ? "−" : "+"}${Math.abs(Math.round((c.to / c.from - 1) * 100))} %</span>` : ""}</div>
      ${!fund && ikTags(a).length ? `<div class="ikt">${ikTags(a).map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}<div class="f">${fund ? `<span class="loc">${mineB(o)}</span>` : fundNow().has(o.no) ? `<b>${fundNow().get(o.no).length} in der Fundgrube</b>` : mkTxt(o)}</div></div>`; }).join("")}</div>`;
  }
  // Kacheln mit Gruppierung: eine Kachel je Produkt (alle Farben und Größen zusammen), bei Serie/Kollektion mit Zwischenüberschrift
  function tilesGrouped(list, grp) {
    const prods = new Map(); for (const a of list) { const k = a.pk; prods.set(k, [...(prods.get(k) || []), a]); }
    let last = null, out = "";
    for (const vs of prods.values()) {
      const a = vs.find((x) => !x.gone) || vs[0], ps = vs.map((x) => x.price), cols = [...new Set(vs.flatMap((x) => x.cols.slice(0, 1)))], total = Math.max(vs.length, ...vs.map((x) => x.nvar || 0)), offers = vs.reduce((n, x) => n + (fundNow().get(x.no)?.length || 0), 0);
      const gn = grp === "koll" ? a.coll : seriesOf(a); if (grp !== "prod" && gn !== last) { last = gn; out += `<div class="tg">${esc(grp === "koll" ? "Kollektion " : "Serie ")}${esc(gn)}</div>`; }
      out += `<div data-go="#/artikel?id=${encodeURIComponent(a.id)}">${favBtn(a.no, a.name)}${img(bigT(a.thumb))}<div class="n">${esc(a.name)}</div><div class="k">${esc(a.kind)}</div>
        <div class="p">${Math.min(...ps) === Math.max(...ps) ? pr(ps[0]) : `<span class="kd">ab</span> ${pr(Math.min(...ps))}`}</div>
        <div class="f vh">${[vs.length > 1 ? `${vs.length} Farben/Größen${total > vs.length ? `, ${total - vs.length} weitere bei IKEA` : ""}` : total > 1 ? `${total} Farben/Größen bei IKEA` : "", offers ? `<b>${offers} in der Fundgrube</b>` : ""].filter(Boolean).join(" · ")}</div></div>`;
    }
    return `<div class="imgs">${out}</div>`;
  }
  const gTiles = (rows) => `<div class="imgs">${rows.map((r) => `<div data-go="${esc(r.go)}">${r.img ? img(r.img) : "<span></span>"}<div class="n">${esc(r.l)}</div><div class="k">${esc(r.s || "")}</div>${r.p ? `<div class="p">${r.p}</div>` : ""}</div>`).join("")}</div>`;
  const hV = (t, k = "ana") => `<div class="h"><h2>${t}</h2>${vsw(k)}</div>`;
  // Abschnitts-Sortierung: Auswahl + Richtung; kind "sort" (Artikel) oder "fund" (Angebote)
  const SS_L = { sort: [["chg", "letzte Änderung"], ["neu", "neueste"], ["preis", "Preis aufsteigend"], ["teuer", "Preis absteigend"], ["senk", "größte Preissenkung"], ["verb", "seltenste (Märkte)"], ["bew", "Bewertung"], ["name", "Name"]], fund: [["neu", "neueste"], ["preis", "Preis aufsteigend"], ["teuer", "Preis absteigend"], ["rabatt", "Rabatt"], ["spar", "Ersparnis in €"], ["zust", "Zustand"], ["markt", "Markt, meine zuerst"]] };
  const ssort = (list, key, kind, def) => { const c = S.ss[key] || {}, k = c.k || def; if (!k) return list; const out = list.slice().sort(SORTS[kind][k]); return c.rev ? out.reverse() : out; };
  const sortCtl = (key, kind, def) => { const c = S.ss[key] || {}, k = c.k || def || ""; return `<span class="ssel"><select data-ssel="${key}" aria-label="Sortierung">${k ? "" : `<option value="" selected>Sortierung …</option>`}${SS_L[kind].map(([v, l]) => `<option value="${v}" ${v === k ? "selected" : ""}>${l}</option>`).join("")}</select><button data-srev="${key}" title="Reihenfolge umkehren" aria-label="Reihenfolge umkehren">${c.rev ? "↑" : "↓"}</button></span>`; };
  // sortierbare Tabelle: cols [{k, l, num, fmt, cls, bar, v}], rows = Objekte; Kopf antippen sortiert, nochmal antippen kehrt um
  function stab(id, cols, rows, { def, go, lim = 0, hl, ra } = {}) {
    lim = innerWidth < 700 ? Math.min(lim || 10, 10) : lim || 30;   // kompakt: Handy 10, Computer höchstens 30 Zeilen, Rest über „alle zeigen“
    cols = cols.filter((x) => !x.num || rows.some((r) => { const v = x.v ? x.v(r) : r[x.k]; return v != null && v !== 0; }));   // Spalten nur mit 0 weglassen
    const c = S.ts[id] || { k: def || cols[1]?.k || cols[0].k, rev: false }, col = cols.find((x) => x.k === c.k) || cols[0], val = (r, x) => (x.v ? x.v(r) : r[x.k]);
    const sorted = rows.slice().sort((a, b) => { const va = val(a, col), vb = val(b, col); const r = col.num ? (vb ?? -Infinity) - (va ?? -Infinity) : String(va ?? "").localeCompare(String(vb ?? ""), "de"); return c.rev ? -r : r; });
    const mx = {}; cols.filter((x) => x.bar).forEach((x) => { mx[x.k] = Math.max(1, ...rows.map((r) => Math.abs(val(r, x)) || 0)); });
    const shown = lim && !S.more["t" + id] ? sorted.slice(0, lim) : sorted;
    return `<div class="tw"><table class="st"><thead><tr>${cols.map((x) => `<th class="${x.num ? "r" : ""} ${x.cls || ""}" data-ts="${id}|${x.k}" ${x.k === col.k ? `aria-sort="${(col.num ? !c.rev : c.rev) ? "descending" : "ascending"}"` : ""}>${x.l}</th>`).join("")}</tr></thead><tbody>${shown.map((r) => `<tr ${go ? `data-go="${esc(go(r))}"` : ""} ${ra ? ra(r) : ""} class="${hl && hl(r) ? "me" : ""}">${cols.map((x) => { const v = val(r, x); return `<td class="${x.num ? "r tn" : ""} ${x.cls || ""}">${x.bar && v ? `<span class="ib"><i style="width:${(Math.abs(v) / mx[x.k] * 100).toFixed(1)}%"></i></span>` : ""}${x.fmt ? x.fmt(v, r) : esc(v ?? "–")}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>${lim && sorted.length > lim ? `<button class="lnk" data-more="t${id}">${S.more["t" + id] ? "weniger" : `alle ${nf(sorted.length)} zeigen`}</button>` : ""}`;
  }
  /* ================= Bausteine der Revision (B1–B9) ================= */
  // B5 Kachelband: eine Reihe, seitlich wischbar, höchstens 12, dahinter „alle“
  const band = (title, kd, cells, all) => `<section class="sec bandsec"><div class="sh"><h2>${title}</h2>${kd ? `<span class="kd">${kd}</span>` : ""}${all ? `<button class="lnk alle" ${all}>alle →</button>` : ""}</div><div class="band">${cells.slice(0, 12).join("")}</div></section>`;
  // B1 Artikelkachel und B2 Angebotskachel als einzelne Zellen
  const cellA = (a, extra = "") => `<div class="t" data-go="#/artikel?id=${encodeURIComponent(a.id)}">${favBtn(a.no, a.name)}${img(bigT(a.thumb))}<div class="n">${esc(a.name)}</div><div class="k">${esc(a.kind)}</div><div class="p">${pr(a.price)}${a.prev ? `<s>${eur(a.prev)}</s>` : ""}</div>${ikTags(a).length ? `<div class="ikt">${ikTags(a).map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}${extra ? `<div class="f">${extra}</div>` : ""}</div>`;
  const cellO = (l) => { const o = l[0], ps = l.map((x) => x.price), ds = l.map((x) => x.disc).filter((x) => x != null); return `<div class="t" data-go="${l.length > 1 && o.art ? `#/artikel?id=${encodeURIComponent(o.art.id)}` : `#/angebot?id=${encodeURIComponent(o.id)}`}">${favBtn(o.no, o.art ? o.art.name : o.title)}${img(bigT(o.thumb))}<div class="n">${esc(o.art ? o.art.name : o.title)}</div><div class="k">${esc(shortKind(o))}</div><div class="p">${l.length > 1 ? `<span class="ab">ab</span> ` : ""}${pr(Math.min(...ps))}${o.orig ? `<s>${eur(o.orig)}</s>` : ""}${ds.length ? `<em>−${Math.max(...ds)} %</em>` : ""}</div><div class="f">${l.length > 1 ? `<b>${l.length} Angebote</b> · ` : ""}${esc(o.market || "")}</div></div>`; };
  // B3 Gruppenkarte
  const gcard = (name, sub, im, go) => `<div class="g" data-go="${esc(go)}">${im ? img(im) : "<span></span>"}<div><b>${esc(name)}</b><span>${esc(sub)}</span></div></div>`;
  // B9 Hinweiszeile
  const hintRow = (label, text, link, go) => `<div class="hr"><span class="l">${label}</span><span class="v">${text}</span>${link ? `<button class="lnk" data-go="${esc(go)}">${link}</button>` : ""}</div>`;
  // Übersicht aller Bausteine mit echten Daten (zur Durchsicht, nicht in der Navigation)
  function pageBausteine() {
    const items = S.kat.items.filter((a) => !a.stub && !a.gone), fa = FA();
    const chg = items.filter((a) => lastChg(a)).sort((x, y) => lastChg(y).d.localeCompare(lastChg(x).d)).slice(0, 12);
    const og = groupsOf(fa.slice().sort(SORTS.fund.neu)).slice(0, 12);
    const a = chg[0] || items[0], F = S.facets, top = F?.persons?.slice().sort((x, y) => y.n - x.n).slice(0, 6) || [];
    const chgTxt = (x) => { const c = lastChg(x); return `<span class="${c.to < c.from ? "dn" : "up"}">${c.to < c.from ? "−" : "+"}${Math.abs(Math.round((c.to / c.from - 1) * 100))} %</span> am ${fS(c.d)}`; };
    return `<h2 style="margin:18px 0 0;font-size:22px">Bausteine</h2><p class="kd">Alle Bausteine der Revision mit echten Daten. Diese Seite ist nur zur Durchsicht.</p>
      <p class="kd" style="margin-top:20px">B5 Kachelband mit B1 Artikelkacheln</p>${band("Preisänderungen", "letzte Änderungen", chg.map((x) => cellA(x, chgTxt(x))), `data-go="#/sortiment"`)}
      <p class="kd" style="margin-top:20px">B5 Kachelband mit B2 Angebotskacheln (gleiche Artikel gebündelt)</p>${band("Neu in der Fundgrube", "neueste zuerst", og.map(cellO), `data-go="#/fundgrube"`)}
      <p class="kd" style="margin-top:20px">B3 Gruppenkarten</p><div class="band gb">${top.map((p) => gcard(p.name, `${nf(p.n)} Artikel`, items.find((x) => (F.ppl.get(x.id) || []).includes(p.name) && x.thumb)?.thumb, `#/gruppe?t=des&n=${encodeURIComponent(p.name)}`)).join("")}</div>
      <p class="kd" style="margin-top:20px">B9 Hinweiszeilen</p><div style="max-width:560px">${hintRow("Fundgrube", `<b>${nf(fa.length)} Angebote</b> in ${storeList().length} Märkten`, "ansehen", "#/fundgrube")}${hintRow("Sortiment", `${nf(items.length)} Artikel`, "ansehen", "#/sortiment")}</div>
      <p class="kd" style="margin-top:20px">B4 Kennzahlen</p><div class="nums"><div><b class="tn">${nf(items.length)}</b><span>Artikel im Sortiment</span></div><div><b class="tn">${nf(fa.length)}</b><span>Angebote in der Fundgrube</span></div><div><b class="tn">${nf(F?.persons?.length || 0)}</b><span>Designer</span></div><div><b class="tn">${nf(storeList().length)}</b><span>Märkte</span></div></div>`;
  }
  // Gruppenseite (Muster: Designer): Kopf mit Kennzahlen, Fundgrube-Link, Bänder, alle Artikel als Kacheln oder Liste
  function pageGroup(t, n) {
    const F = S.facets, has = (a) => t === "des" ? (F.ppl.get(a.id) || []).includes(n) : t === "serie" ? a.sers.includes(n) : a.colls.includes(n);
    const all = S.kat.items.filter((a) => !a.stub && has(a)), act = all.filter((a) => !a.gone), gone = all.length - act.length;
    if (!all.length) return `<button class="back" data-back>← zurück</button><div class="empty">Zu ${esc(n)} ist kein Artikel erfasst.</div>`;
    const offs = FA().filter((o) => o.art && has(o.art)), ps = act.map((a) => a.price), firsts = all.map((a) => day(a.first)).filter(Boolean).sort();
    const prodGroups = (l) => { const m = new Map(); for (const a of l) m.set(a.pk, [...(m.get(a.pk) || []), a]); return [...m.values()]; };
    const newL = act.filter((a) => a.first).sort((x, y) => day(y.first).localeCompare(day(x.first)));
    const chgL = act.filter((a) => lastChg(a)).sort((x, y) => lastChg(y).d.localeCompare(lastChg(x).d));
    const chgTxt = (x) => { const c = lastChg(x); return `<span class="${c.to < c.from ? "dn" : "up"}">${c.to < c.from ? "−" : "+"}${Math.abs(Math.round((c.to / c.from - 1) * 100))} %</span> am ${fS(c.d)}`; };
    const one = (l) => prodGroups(l).map((vs) => vs[0]);
    const showGone = S.more["grp-gone"], list = ssort(showGone ? all : act, "grp-all", "sort", "name"), lim = S.more["grp-all"] ? list.length : 48;
    const fundGo = `data-go="#/fundgrube" data-pre="${t === "des" ? "des" : "q"}:${esc(n)}"`;
    const label = t === "des" ? "Designer" : t === "serie" ? "Serie" : "Kollektion";
    return `<button class="back" data-back>← zurück</button><div class="crumb">${label}</div><h1 style="margin:2px 0 14px">${esc(n)}</h1>
      <div class="nums"><div><b class="tn">${nf(act.length)}</b><span>Artikel im Sortiment</span></div><div><b class="tn">${nf(t === "serie" ? new Set(act.map((a) => a.kind)).size : nSer(act))}</b><span>${t === "serie" ? "Produkte" : "Serien"}</span></div><div><b class="tn">${!ps.length ? "–" : Math.min(...ps) === Math.max(...ps) ? eur0(ps[0]) : `${eur0(Math.min(...ps))} – ${eur0(Math.max(...ps))}`}</b><span>Preise im Sortiment</span></div><div><b class="tn">${nf(gone)}</b><span>ausgelistet seit Beginn</span></div></div>
      <div style="max-width:640px;margin-top:6px">${hintRow("Fundgrube", offs.length ? `<b>${nf(offs.length)} Angebote</b> in ${new Set(offs.map((o) => o.mid)).size} Märkten` : "gerade kein Angebot", offs.length ? "ansehen" : "", "#/fundgrube").replace(`data-go="#/fundgrube"`, fundGo)}${firsts.length ? hintRow("Neu im Sortiment", `${firsts.length} ${firsts.length === 1 ? "Artikel" : "Artikel"} seit Ende des Startbestands, zuletzt am ${fD(firsts[firsts.length - 1])}`) : ""}</div>
      ${newL.length ? band("Neu im Sortiment", "neueste zuerst", one(newL).map((x) => cellA(x, `neu am ${fS(day(x.first))}`))) : ""}
      ${chgL.length ? band("Preisänderungen", "letzte zuerst", one(chgL).map((x) => cellA(x, chgTxt(x)))) : ""}
      ${(() => { const ch = all.filter((x) => x.first || x.gone).sort((p2, q) => (day(q.first || q.gone) || "").localeCompare(day(p2.first || p2.gone) || "")); return ch.length ? `<section class="sec"><div class="h"><h2>Neu oder ausgelistet</h2><span class="kd">${nf(ch.length)} Artikel seit Beginn${ch.length > 30 ? " · die letzten 30" : ""}</span></div>${lanes(ch.slice(0, 30), null, (x) => [x.name, x.kind, ausOf(x)].filter(Boolean).join(", "))}</section>` : ""; })()}
      <section class="sec"><div class="h"><h2>Alle Artikel</h2><span class="kd">${nf(list.length)} Artikel${showGone ? " mit ausgelisteten" : ""}</span>${sortCtl("grp-all", "sort", "name")}${gone ? `<button class="lnk" data-more="grp-gone">${showGone ? "ohne ausgelistete" : `auch ${nf(gone)} ausgelistete`}</button>` : ""}${vsw("grp")}</div>
        ${VK("grp") ? tilesGrouped(list.slice(0, lim), "prod") : rowsSort(list.slice(0, lim), "aus", false)}
        ${list.length > 48 ? `<button class="lnk" data-more="grp-all">${S.more["grp-all"] ? "weniger" : `alle ${nf(list.length)} zeigen`}</button>` : ""}</section>`;
  }
  // Land: gleicher Aufbau wie die Gruppenseiten
  function pageLand(cc) {
    if (!S.view.land) S.view.land = "liste";   // Standard hier: kompakte Liste
    const I = S.intl, c = I?.countries.find((x) => x.cc === cc);
    if (!c) return `<button class="back" data-back>← zurück</button><div class="empty">Für dieses Land gibt es noch keine Daten.</div>`;
    const col = I.p[cc] || [], both = [], H = S.ldH || "", T = S.ldT || "", only0 = onlyRows(cc), only = only0.filter((r) => (!H || hfbAt(r.i) === H) && flagOk(r.id, T));
    let commonN = 0; const cats = new Map();
    I.ids.forEach((id, i) => { const v = col[i]; if (v == null || id[0] === "s") return; const h = hfbAt(i); if (h) cats.set(h, (cats.get(h) || 0) + 1); if (H && h !== H) return; const a = S.kat.byId.get(id); if (a && !a.stub && !a.gone) { commonN++; const e = toEur(c, v); if (cmpOk(e, a.price)) both.push({ a, v, e, r: e / a.price }); } });
    const nm = (r) => (r.a ? r.a.name : latin(r.o?.name)), sub = (r) => (r.a ? `${r.a.kind} · in Deutschland ausgelistet am ${fD(day(r.a.gone))}` : HFB_DE[r.o?.hfb] || ""), pic = (r) => (r.a ? r.a.thumb : r.o?.img ? `${r.o.img}?f=xs` : ""), href = (r) => (r.a ? "" : r.id), pri = (r) => `${local(c, r.v)}${c.cur !== "EUR" && toEur(c, r.v) != null ? ` · ${eur(toEur(c, r.v))}` : ""}`;
    const onlyLine = (r) => `<tr ${r.a ? `data-go="#/artikel?id=${encodeURIComponent(r.a.id)}"` : ausGo(r.id)}><td class="im">${img(pic(r))}</td><td><div class="nm">${esc(nm(r))}</div><div class="kd">${esc(sub(r))}</div></td><td class="r tn">${pri(r)}</td></tr>`;
    const onlyTile = (r) => `<div ${r.a ? `data-go="#/artikel?id=${encodeURIComponent(r.a.id)}"` : ausGo(r.id)}>${favBtn(r.id.replace(/^s/, ""), nm(r))}${img(pic(r))}<div class="n">${esc(nm(r))}</div><div class="k">${esc(sub(r))}</div><div class="p">${pri(r)}</div></div>`;
    const idx = qn(both.map((x) => x.r), 0.5), cheap = both.filter((x) => x.r < 0.95).sort((x, y) => x.r - y.r), dear = both.filter((x) => x.r > 1.05).sort((x, y) => y.r - x.r);
    const ex = (x) => `dort ${eur(x.e)} <span class="${x.r < 1 ? "dn" : "up"}">${x.r < 1 ? "−" : "+"}${Math.abs(Math.round((x.r - 1) * 100))} %</span>`;
    const loso = S.loSo || "", onlyS = loso ? sortBy(only, loso, (r) => toEur(c, r.v), (r) => (r.a ? r.a.name : latin(r.o?.name))) : only;
    const lim = S.more["land-only"] ? only.length : 48, part = onlyS.slice(0, lim);
    return `<button class="back" data-back>← zurück</button><div class="crumb">Land</div><h1 style="margin:2px 0 14px">${esc(CN(cc))} <small>${esc(c.cur)}</small></h1>
      <div class="nums"><div><b class="tn">${nf(commonN + only.length)}</b><span>Einzelartikel erfasst${H ? ` · ${esc(hfbLbl(H))}` : ""}</span></div><div><b class="tn">${nf(commonN)}</b><span>auch in Deutschland</span></div><div><b class="tn">${nf(only.length)}</b><span>nur dort</span></div><div><b class="tn ${idx < 1 ? "dn" : "up"}">${idx == null ? "–" : `${Math.round(idx * 100)} %`}</b><span>Preisniveau (Deutschland = 100 %)</span></div></div>
      <div style="max-width:640px;margin-top:6px">${hintRow("Stand", `erfasst am ${fD(day(c.updated))}, Preise in Euro nach EZB-Kurs`)}</div>
      ${flagChips("ldT", T, only0.map((r) => r.id))}${catChips("ldH", H, [...cats].sort((x, y) => y[1] - x[1]))}
      ${cheap.length ? band("Günstiger als in Deutschland", `${nf(cheap.length)} Artikel · größter Abstand zuerst`, cheap.map((x) => cellA(x.a, ex(x)))) : ""}
      ${dear.length ? band("Teurer als in Deutschland", `${nf(dear.length)} Artikel · größter Abstand zuerst`, dear.map((x) => cellA(x.a, ex(x)))) : ""}
      <section class="sec"><div class="h"><h2>Nur dort, nicht in Deutschland</h2><span class="kd">${nf(only.length)} Artikel</span>${segB("data-loso", loso, [["", "wie erfasst"], ...SORT3])}${vsw("land")}</div>
        ${VK("land") ? `<div class="imgs">${part.map(onlyTile).join("")}</div>` : `<div class="tw ltab"><table><tbody>${part.map(onlyLine).join("")}</tbody></table></div>`}
        ${only.length > 48 ? `<button class="lnk" data-more="land-only">${S.more["land-only"] ? "weniger" : `alle ${nf(only.length)} zeigen`}</button>` : ""}</section>`;
  }
  // Länderseite: Artikel, die es nur dort gibt, mit Angaben aus dem Land selbst; Beschriftung deutsch
  const HFB_DE = { "Bedroom furniture": "Schlafzimmermöbel", "Kitchen & appliances": "Küche & Elektrogeräte", "Living room seating": "Wohnzimmer-Sitzmöbel", "Decoration": "Dekoration", "Living room storage": "Wohnzimmer-Aufbewahrung", "Children's IKEA": "Kinder-IKEA", "Home organisation": "Ordnung & Aufbewahrung", "Lighting & Home electronics": "Beleuchtung & Heimelektronik", "Eating": "Essen", "Cooking": "Kochen", "Workspaces": "Arbeitsplätze", "Outdoor": "Outdoor", "Bed and bath textiles": "Bett- und Badtextilien", "Dining": "Esszimmer", "Bathroom": "Bad", "Home textiles": "Heimtextilien", "Beds & Mattresses": "Betten & Matratzen", "Rugs": "Teppiche", "Consumer packaged food goods": "Lebensmittel", "Other business opportunities": "Sonstiges" };
  const latin = (n) => (n || "").replace(/[^\u0000-\u024F\u1E00-\u1EFF]+/g, " ").replace(/\s{2,}/g, " ").trim();
  async function loadCountry(cc) {
    if (!cc || S.cty?.[cc]) return; S.cty = S.cty || {};
    const d = await tryLoad(getK(`intl-${cc}.bin`)); S.cty[cc] = new Map(d ? unpackK(d).map((o) => [o.id, o]) : []);
  }
  function onlyRows(cc) {
    const I = S.intl, col = I.p[cc] || [], C = S.cty?.[cc], out = [];
    I.ids.forEach((id, i) => { const v = col[i]; if (v == null || id[0] === "s" || S.gapIds?.has(id) || deMk(id)) return; const a = S.kat.byId.get(id); if (a && !a.stub && !a.gone) return; out.push({ id, i, v, a: a && a.gone ? a : null, o: C?.get(id) }); });
    return out;
  }
  // Analyse „Neu weltweit“: wann und wo Artikel zuerst erscheinen, Abstand zwischen Ländern, Jahreszeiten
  function neuWelt() {
    const I = S.intl; if (!I) return `<p class="kd">Noch keine Länderdaten.</p>`;
    if (!I.fs) return `<div class="exk"><p class="kd">Erscheint nach dem nächsten Länder-Lauf. Ab dann wird jedes Land etwa täglich gemessen; als neu zählt ein Artikel, der nach dem Startbestand des Landes zum ersten Mal auftaucht.</p></div>`;
    const daysB = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
    const base = S.kat.meta?.baseline_until;
    const rows = Object.entries(I.fs).filter(([id]) => id[0] !== "s").map(([id, m]) => {
      const a = S.kat.byId.get(id), deDay = a && !a.stub && a.first && base && day(a.first) > base ? day(a.first) : null;
      const all = { ...m, ...(deDay ? { de: deDay } : {}) }, ent = Object.entries(all).sort((x, y) => x[1].localeCompare(y[1]));
      const x = I.x[id] || [], name = a && !a.stub ? `${a.name} ${a.kind}` : latin(x[0]) || id;
      return { id, a, name, hfb: hfbAt(I.pos.get(id) ?? -1) || x[6] || a?.hfb || "", ent, first: ent[0], deDay, inDe: !!(a && !a.stub && !a.gone), cls: a && !a.stub && !a.gone ? "de" : deMk(id) ? "de" : clsOf(id), pre: (I.pre?.[id] || []), img: a?.thumb || (x[2] ? `${x[2]}?f=xs` : ""), href: x[4] || "" };
    });
    const minE = (r) => { const i = I.pos.get(r.id); const e = I.countries.map((c) => toEur(c, (I.p[c.cc] || [])[i])).filter((x) => x != null && x >= 0.05); return r.a && !r.a.stub ? r.a.price : e.length ? Math.min(...e) : null; };
    const so = S.nwSo || "neu", v = S.nwV || "alle", NH = S.nwH || "", NF = S.nwF || "", NK = S.nwK || "", l2 = rows.filter((r) => !NK || r.cls === NK).filter((r) => (v === "mehr" ? r.ent.length > 1 : v === "nichtde" ? !r.inDe && NICHT.has(r.cls) : v === "pre" ? r.pre.length : true)), l1 = NF ? l2.filter((r) => flagOk(r.id, NF)) : l2, l0 = NH ? l1.filter((r) => r.hfb === NH) : l1;
    const l = so === "neu" ? l0.sort((x, y) => y.first[1].localeCompare(x.first[1]) || y.ent.length - x.ent.length) : so === "laender" ? l0.sort((x, y) => y.ent.length - x.ent.length) : sortBy(l0, so, minE, (r) => r.name);
    const multi = rows.filter((r) => r.ent.length > 1), firstCnt = new Map(), lags = [];
    for (const r of multi) { const d0 = r.first[1]; for (const [cc, d] of r.ent) { if (d === d0) firstCnt.set(cc, (firstCnt.get(cc) || 0) + 1); else lags.push(daysB(d0, d)); } }
    const cn = (cc) => (cc === "de" ? "Deutschland" : CN(cc));
    const line = (r) => `<tr ${r.inDe ? `data-go="#/artikel?id=${encodeURIComponent(r.a.id)}"` : ausGo(r.id)}><td class="im">${img(r.img)}</td><td><div class="nm">${esc(r.name)}</div><div class="kd">${esc([HFB_DE[r.hfb] || "", `zuerst ${fD(r.first[1])} in ${cn(r.first[0])}`, r.ent.length > 1 ? `danach ${r.ent.slice(1).map(([cc, d]) => `${cc.toUpperCase()} +${daysB(r.first[1], d)} T.`).join(", ")}` : "", r.inDe ? (r.deDay ? "" : "in Deutschland schon vorher") : r.cls === "var" ? "in Deutschland als andere Variante" : "noch nicht in Deutschland", r.pre.length ? `online noch nicht bestellbar in ${r.pre.map((c) => c.toUpperCase()).join(" ")}` : ""].filter(Boolean).join(" · "))}</div>${flagTags(r.id, !r.inDe && !deMk(r.id) && !twinDe(r.id))}</td></tr>`;
    const months = [...new Set(rows.map((r) => r.first[1].slice(0, 7)))].sort(), hfbs = [...rows.reduce((m, r) => m.set(r.hfb, (m.get(r.hfb) || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]).slice(0, 8).map((x) => x[0]);
    const season = months.map((mo) => { const rr = rows.filter((r) => r.first[1].startsWith(mo)); return { mo, n: rr.length, ...Object.fromEntries(hfbs.map((h) => [h, rr.filter((r) => r.hfb === h).length])) }; });
    const lim = S.more.nw ? 400 : 50;
    return `<div class="exk"><p class="sub" style="font-size:14px;color:var(--ink2);max-width:78ch">Als neu zählt eine Artikelnummer, die in einem Land nach dessen Startbestand zum ersten Mal in IKEAs Listen auftaucht – auch wenn sie dort noch nicht bestellbar ist. Jedes Land wird etwa täglich gemessen; das Datum ist der Tag der Messung, nicht IKEAs Verkaufsstart. Muster über Länder und Jahreszeiten werden erst nach Monaten sichtbar. Was IKEA selbst als neu markiert, steht unter <button class="lnk" data-go="#/analyse?b=exklusiv" data-set2="exV|neu">Nur dort, nur hier › neu angekündigt</button>.</p>
      <div class="nums"><div><b class="tn">${nf(rows.length)}</b><span>neu erschienene Artikelnummern</span></div><div><b class="tn">${nf(multi.length)}</b><span>davon in mehreren Ländern</span></div><div><b class="tn">${nf(rows.filter((r) => !r.inDe && NICHT.has(r.cls)).length)}</b><span>noch nicht in Deutschland (ohne Varianten deutscher Produkte)</span></div><div><b class="tn">${lags.length ? (Math.round(qn(lags, 0.5)) === 1 ? "1 Tag" : `${Math.round(qn(lags, 0.5))} Tage`) : "–"}</b><span>typischer Abstand bis zum nächsten Land</span></div></div>
      <div class="cols2"><div class="sec"><div class="h"><h2>Zuerst erschienen in</h2><span class="kd">Artikel, die in mehreren Ländern neu sind</span></div>${multi.length ? stab("nwfirst", [{ k: "l", l: "Land" }, { k: "n", l: "zuerst", num: 1, bar: 1, fmt: nf }], [...firstCnt].map(([cc, n]) => ({ l: cn(cc), n })), { def: "n" }) : `<p class="kd">Noch kein Artikel ist in mehreren Ländern neu erschienen.</p>`}</div>
      <div class="sec"><div class="h"><h2>Nach Monat und Kategorie</h2><span class="kd">neu erschienene Artikelnummern</span></div>${stab("nwmon", [{ k: "mo", l: "Monat" }, { k: "n", l: "gesamt", num: 1, bar: 1, fmt: nf }, ...hfbs.map((h) => ({ k: h, l: HFB_DE[h] || h || "ohne", num: 1, fmt: nf, cls: "hide" }))], season, { def: "mo" })}</div></div>
      <div class="bar2">${segB("data-nwv", v, [["alle", "alle"], ["mehr", "in mehreren Ländern"], ["nichtde", "noch nicht in Deutschland"], ["pre", "online noch nicht bestellbar"]])}${segB("data-nwso", so, [["neu", "neueste"], ["laender", "meiste Länder"], ...SORT3])}</div>
      <div class="bar2">${segB("data-set", `nwK|${NK}`, [["nwK|", "alle"], ["nwK|de", `auch in Deutschland ${nf(rows.filter((r) => r.cls === "de").length)}`], ...CLS.map(([k, t]) => [`nwK|${k}`, `${t} ${nf(rows.filter((r) => r.cls === k).length)}`])])}</div>
      ${flagChips("nwF", NF, l2.map((r) => r.id))}${catChips("nwH", NH, countBy(l1, (r) => r.hfb))}<p class="cnt c2"><span>${nf(l.length)} Artikelnummern</span>${vsw("nw")}</p>${VK("nw") ? `<div class="imgs">${l.slice(0, lim).map((r) => `<div ${r.inDe ? `data-go="#/artikel?id=${encodeURIComponent(r.a.id)}"` : ausGo(r.id)}>${img(r.img)}<div class="n">${esc(r.name)}</div><div class="k">${esc(`zuerst ${fD(r.first[1])} in ${cn(r.first[0])}`)}</div><div class="f">${esc(r.ent.length > 1 ? `in ${r.ent.length} Ländern` : r.inDe ? "auch in Deutschland" : r.cls === "var" ? "in Deutschland als andere Variante" : "noch nicht in Deutschland")}</div>${flagTags(r.id, !r.inDe && !deMk(r.id) && !twinDe(r.id))}</div>`).join("")}</div>` : `<div class="tw ltab"><table><tbody>${l.slice(0, lim).map(line).join("")}</tbody></table></div>`}${l.length > 50 ? `<button class="lnk" data-more="nw">${S.more.nw ? "weniger" : `mehr zeigen (${nf(l.length)} insgesamt)`}</button>` : ""}</div>`;
  }
  // Analyse „Farben“: Anteile im Sortiment, bei neuen und bei ausgelisteten Artikeln; je Bereich wählbar
  function farben(items, learning) {
    const bt = S.faB || "", base = items.filter((a) => a.type !== "SPR" && (!bt || a.top === bt));
    const act = base.filter((a) => !a.gone), neu = act.filter((a) => a.first && day(a.first) >= dIso(90)), weg = base.filter((a) => a.gone);
    const c1 = (a) => a.cols[0] || "ohne Angabe", share = (l) => { const m = new Map(); for (const a of l) m.set(c1(a), (m.get(c1(a)) || 0) + 1); return m; };
    const mA = share(act), mN = share(neu), mW = share(weg), pct = (m, k, n) => (n ? (m.get(k) || 0) / n * 100 : null);
    const rows = [...mA.keys()].map((k) => ({ k, n: mA.get(k), a: pct(mA, k, act.length), nu: neu.length >= 30 ? pct(mN, k, neu.length) : null, w: pct(mW, k, weg.length), ex: act.find((a) => c1(a) === k && a.thumb) })).map((r) => ({ ...r, d: r.nu != null && neu.length >= 30 ? r.nu - r.a : null }));
    const tops = [...new Set(items.filter((a) => a.type !== "SPR" && !a.gone).map((a) => a.top))].sort((x, y) => x.localeCompare(y, "de"));
    const f1 = (v) => (v == null ? "–" : `${v.toFixed(1).replace(".", ",")} %`), fd = (v) => (v == null ? "–" : `<span class="${v > 0 ? "dn" : v < 0 ? "up" : ""}">${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")} Pkt.</span>`);
    return `<div class="exk"><p class="sub" style="font-size:14px;color:var(--ink2);max-width:76ch">Erste Farbe je Einzelartikel laut IKEA. „Neu“ sind Artikel der letzten 90 Tage nach der Anlernphase${learning ? " (läuft noch, deshalb noch keine)" : ""}; der Unterschied zum Sortiment zeigt, welche Farben gerade häufiger oder seltener werden. Erfasst wird seit 24.11.2026, Trends werden mit der Zeit deutlicher.</p>
      <div class="bar2"><select class="lsel" data-fab aria-label="Bereich" style="height:32px;border-color:var(--rule)"><option value="">alle Bereiche</option>${tops.map((t) => `<option ${t === bt ? "selected" : ""}>${esc(t)}</option>`).join("")}</select><span class="kd">${nf(act.length)} im Sortiment · ${nf(neu.length)} neu · ${nf(weg.length)} ausgelistet</span></div>
      ${stab("farben", [{ k: "k", l: "Farbe", fmt: (v, r) => `${sq_(v)} ${esc(v)}` }, { k: "n", l: "Artikel", num: 1, bar: 1, fmt: nf }, { k: "a", l: "Anteil Sortiment", num: 1, fmt: f1 }, { k: "nu", l: "Anteil neu", num: 1, fmt: f1 }, { k: "d", l: "neu im Vergleich", num: 1, fmt: fd }, { k: "w", l: "Anteil ausgelistet", num: 1, fmt: f1, cls: "hide" }], rows, { def: "n", go: () => "#/sortiment", ra: (r) => `data-pre="${esc(JSON.stringify({ farbe: [r.k], ...(bt ? { bereich: [bt] } : {}) }))}"` })}</div>`;
  }
  // Analyse „Nur dort, nur hier“: Produkte nur in anderen Ländern (je Kategorie), nur in Deutschland, neu angekündigt
  function exklusiv() {
    const I = S.intl; if (!I) return noIntl;
    const v = S.exV || "dort", cs = I.countries, de = (id) => { const a = S.kat.byId.get(id); return a && !a.stub ? a : null; };
    const dort = fProds(), nw = [];
    for (const [id, m] of Object.entries(I.nw || {})) { const i = I.pos.get(id); if (i == null || id[0] === "s" || (de(id) && !de(id).gone)) continue; nw.push({ id, i, w: cs.filter((c) => (I.p[c.cc] || [])[i] != null).map((c) => c.cc), nwc: Object.keys(m), first: Object.values(m).sort()[0] }); }
    const hier = S.kat.items.filter((a) => !a.stub && !a.gone && a.type !== "SPR" && !I.pos.has(a.id));
    const lim = S.more.exk ? 400 : 60, moreB = (n) => (n > 60 ? `<button class="lnk" data-more="exk">${S.more.exk ? "weniger" : `mehr zeigen (${nf(n)} insgesamt)`}</button>` : "");
    let body = "";
    if (v === "dort") {
      const sc = S.exN || "alle", cc = S.exCc || "", so = S.exSo || "laender", H = S.exH || "";
      const K = S.exK || "", l3 = dort.filter((r) => (sc === "eins" ? r.w.length === 1 : sc === "mehr" ? r.w.length > 1 : true) && (!cc || r.w.includes(cc))), F = S.exF || "", l2 = K ? l3.filter((r) => r.cls === K) : l3.filter((r) => NICHT.has(r.cls)), l1 = F ? l2.filter((r) => r.ids.some((id) => flagOk(id, F))) : l2, l0 = H ? l1.filter((r) => r.hfb === H) : l1;
      const l = so === "laender" ? l0.slice().sort((x, y) => CLS_RANK[x.cls] - CLS_RANK[y.cls] || y.w.length - x.w.length || fpName(x).localeCompare(fpName(y), "de")) : sortBy(l0, so, (r) => (r.eur.length ? Math.min(...r.eur) : null), fpName);
      const per = new Map(); for (const r of dort) for (const c of r.w) per.set(c, (per.get(c) || 0) + 1);
      const vals = [...per.values()].sort((x, y) => x - y), q = (n) => (n ? 1 + Math.min(4, Math.floor((vals.filter((x) => x <= n).length / vals.length) * 5)) : 0);
      const csel = { de: { cls: "m-de", title: "Deutschland" } }; for (const c of cs) csel[c.cc] = { cls: `m-q${q(per.get(c.cc) || 0)}${c.cc === cc ? " m-sel" : ""}`, title: `${CN(c.cc)}: ${nf(per.get(c.cc) || 0)} Produkte, die es nicht in Deutschland gibt`, attr: `data-excc="${c.cc === cc ? "" : c.cc}"` };
      body = `${mapSvg(csel, { note: `dunkler = mehr Produkte, die es nur dort gibt · Land antippen wählt es aus${cc ? ` · gewählt: <b>${esc(CN(cc))}</b> <button class="lnk" data-excc="">alle Länder</button>` : ""}` })}
        <div class="bar2">${clsSeg("exK", K, l3)}</div>
        ${flagChips("exF", F, l2.map((r) => r.ids))}${catChips("exH", H, countBy(l1, (r) => r.hfb))}${catNote()}
        <div class="bar2">${segB("data-exn", sc, [["alle", "alle"], ["eins", "nur in einem Land"], ["mehr", "in mehreren Ländern"]])}${segB("data-exso", so, [["laender", "meiste Länder"], ...SORT3])}${H || F || K ? vsw("exk") : ""}</div>
        <p class="cnt">${nf(l.length)} Produkte${cc ? ` in ${esc(CN(cc))}` : ""}${H ? ` · ${esc(hfbLbl(H))}` : ""} · Farben, Größen und Länder-Ausführungen zusammengefasst · Preis in Euro (EZB-Kurs)</p>
        ${dort.some((r) => r.unk) ? `<p class="kd">Abgeglichen mit dem deutschen Online-Katalog und dem Sortiment der deutschen Märkte. ${nf(dort.filter((r) => r.unk).length)} Produkte sind in den Märkten noch nicht geprüft; das holt der nächste Sortiment-Lauf nach.</p>` : `<p class="kd">Abgeglichen mit dem deutschen Online-Katalog und dem Sortiment aller deutschen Märkte.</p>`}
        ${H || F || K ? `${fpView(l.slice(0, lim), "exk")}${moreB(l.length)}` : fpBands(l, "exH")}`;
    } else if (v === "hier") {
      const by = [...hier.reduce((m, a) => m.set(a.top, (m.get(a.top) || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]);
      body = `<p class="cnt">${nf(hier.length)} Einzelartikel im deutschen Sortiment, deren Artikelnummer in keinem der ${cs.length} erfassten Länder gelistet ist (oft deutsche Größen oder Ausführungen)</p>
        <div class="cols2"><div class="sec">${stab("exhier", [{ k: "t", l: "Bereich" }, { k: "n", l: "Artikel", num: 1, bar: 1, fmt: nf }], by.map(([t, n]) => ({ t, n })), { def: "n", go: () => "#/sortiment", ra: (r) => `data-pre="${esc(JSON.stringify({ bereich: [r.t] }))}"` })}</div>
        <div class="sec"><div class="h"><h2>Artikel</h2>${segB("data-hiso", S.hiSo || "bew", [["bew", "meist bewertet"], ...SORT3])}${vsw("ana")}</div>${artList((S.hiSo && S.hiSo !== "bew" ? sortBy(hier, S.hiSo, (a) => a.price, (a) => a.name) : hier.slice().sort((x, y) => (y.rcount || 0) - (x.rcount || 0))).slice(0, lim), "ana")}${moreB(hier.length)}</div></div>`;
    } else {
      const H = S.exH || "", F = S.exF || "", l3 = nw.map((r) => ({ ...r, x: I.x[r.id] || [], ids: [r.id], eur: cs.map((c) => eurAt(c, r.i)).filter((e) => e != null), hfb: hfbAt(r.i), cls: clsOf(r.id) })).filter((r) => !deMk(r.id)).sort((x, y) => CLS_RANK[x.cls] - CLS_RANK[y.cls] || y.w.length - x.w.length || x.first.localeCompare(y.first)), K = S.exK || "", l4 = K ? l3.filter((r) => r.cls === K) : l3.filter((r) => NICHT.has(r.cls)), l1 = F ? l4.filter((r) => flagOk(r.id, F)) : l4, l = H ? l1.filter((r) => r.hfb === H) : l1;
      body = I.nw ? `<p class="cnt">${nf(l.length)} Artikelnummern, die IKEA in anderen Ländern als neu markiert und die es in Deutschland nicht gibt, weder online noch in den Märkten</p><div class="bar2">${clsSeg("exK", K, l3)}</div>${flagChips("exF", F, l4.map((r) => r.id))}${catChips("exH", H, countBy(l1, (r) => r.hfb))}<div class="bar2">${vsw("exk")}</div>${fpView(l.slice(0, lim), "exk")}${moreB(l.length)}`
        : `<p class="kd">Erscheint nach dem nächsten Länder-Lauf.</p>`;
    }
    return `<div class="exk"><div class="nums"><div><b class="tn">${nf(dort.filter((r) => r.cls === "serie").length)}</b><span>Produkte aus Serien, die es in Deutschland nicht gibt</span></div><div><b class="tn">${nf(dort.filter((r) => r.cls === "einzel").length)}</b><span>neue Einzelprodukte (keine Serie)</span></div><div><b class="tn">${nf(dort.filter((r) => r.cls === "art").length)}</b><span>neue Artikel aus Serien, die es in Deutschland gibt</span></div><div><b class="tn">${nf(dort.filter((r) => r.cls === "vfg").length)}</b><span>neue Farben oder Größen deutscher Produkte</span></div><div><b class="tn">${nf(dort.filter((r) => r.cls === "var").length)}</b><span>Länder-Ausführungen (Stecker, Netzspannung), in Deutschland erhältlich</span></div><div><b class="tn">${nf(hier.length)}</b><span>Artikelnummern nur in Deutschland</span></div><div><b class="tn">${I.nw ? nf(nw.length) : "–"}</b><span>in anderen Ländern neu angekündigt</span></div></div>
      <div class="bar2">${segB("data-exv", v, [["dort", "nur in anderen Ländern"], ["hier", "nur in Deutschland"], ["neu", "neu angekündigt"]])}</div>${body}</div>`;
  }
  /* ================= Länder: Kategorien, Regionen, Preisspannen, Kaufkraft ================= */
  const REG = [["nord", "Nordeuropa und Baltikum", ["dk", "se", "fi", "no", "ee", "lv", "lt"]], ["west", "West- und Mitteleuropa", ["de", "nl", "be", "fr", "ie", "gb", "at", "ch"]], ["sued", "Südeuropa", ["it", "es", "pt"]], ["ost", "Mittel- und Osteuropa", ["pl", "cz", "sk", "hu", "ro", "hr", "si", "rs"]],
    ["nam", "Nordamerika", ["us", "ca"]], ["lat", "Lateinamerika", ["mx", "cl", "co"]], ["nah", "Naher Osten", ["il", "sa", "ae"]], ["asi", "Asien", ["jp", "kr", "in", "th", "sg", "my", "ph"]], ["oze", "Ozeanien", ["au", "nz"]]];
  const REG_COL = { nord: "#2f6fb0", west: "#6b7079", sued: "#c07a1c", ost: "#7a4fa3", nam: "#c8323c", lat: "#d0558f", nah: "#2f8a4e", asi: "#1c9aa0", oze: "#8a6d3b" };
  const regOf = (cc) => REG.find((r) => r[2].includes(cc))?.[0] || "";
  const flag = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "");
  // dasselbe Produkt in Deutschland (andere Artikelnummer): für Links zuerst nach Deutschland
  const deTwinItem = (id) => { const x = S.intl?.x?.[id]; if (!x || !x[7]) return null; const nk = nameKey(x[0]), hk = headKey(x[8] || x[1]);
    const l = S.kat.items.filter((a) => !a.stub && !a.gone && a.pa === x[7] && a.sers.some((n) => fold(n) === nk)); return l.find((a) => headKey(a.kind) === hk) || null; };
  const cnD = (cc) => (cc === "de" ? "Deutschland" : CN(cc));
  const noIntl = `<p class="kd">Noch keine Länderdaten.</p>`;
  // IKEA-Oberkategorie (weltweit gleich) je Artikelnummer; ältere Länderdaten ohne Liste: aus Deutschland oder dem Land
  const hfbAt = (i) => { const I = S.intl; if (I.h) return I.hl[I.h[i]] || ""; const id = I.ids[i]; return S.kat.byId.get(id)?.hfb || I.x[id]?.[6] || ""; };
  const hfbLbl = (h) => HFB_DE[h] || h || "ohne Angabe";
  const countBy = (l, f) => [...l.reduce((m, x) => { const k = f(x); return m.set(k, (m.get(k) || 0) + 1); }, new Map())].sort((x, y) => y[1] - x[1]);
  // Kategorie-Auswahl: alle Kategorien direkt anklickbar, mit Anzahl
  const catChips = (key, cur, counts) => `<div class="chips1" role="group" aria-label="Kategorie"><button data-set="${key}|" aria-pressed="${!cur}">alle Kategorien</button>${counts.filter(([h]) => h).map(([h, n]) => `<button data-set="${key}|${esc(h)}" aria-pressed="${cur === h}">${esc(hfbLbl(h))} <span>${nf(n)}</span></button>`).join("")}</div>`;
  const catNote = () => (S.intl && !S.intl.h ? `<p class="kd">Für Artikel, die es in Deutschland nicht gibt, fehlt die Kategorie noch bei einigen Ländern; sie kommt mit dem nächsten Länder-Lauf.</p>` : "");
  const eurAt = (c, i) => { const e = toEur(c, (S.intl.p[c.cc] || [])[i]); return e != null && e >= 0.05 ? e : null; };
  // Produkte, die es in Deutschland nicht gibt: gleicher Name + gleicher IKEA-Produktbereich = ein Produkt (Farben, Größen, Länder-Ausführungen zusammen)
  const nameKey = (n) => fold(latin(n || "").replace(/\s*\b(19|20)\d\d\b/, "").trim());
  function deProd() {
    if (S._dp?.n === S.kat.items.length && S._dp.u === S.intl?.updated) return S._dp;
    const dePK = new Set(), deNames = new Set(), dePKK = new Set();
    for (const a of S.kat.items) { if (a.stub || a.gone) continue; for (const n of a.sers) { deNames.add(fold(n)); if (a.pa) { dePK.add(fold(n) + "|" + a.pa); dePKK.add(fold(n) + "|" + a.pa + "|" + headKey(a.kind)); } } }
    return (S._dp = { n: S.kat.items.length, u: S.intl?.updated, dePK, deNames, dePKK, hasPa: Object.values(S.intl?.x || {}).some((x) => x[7]) });
  }
  const kindKey = (k) => fold(k || "").replace(/[^a-zäöüß]+/g, " ").trim();
  // Grundwort der Art („Wandleuchte für Festinstallation“ → „wandleuchte“): Ausführungen wie mit Stecker/Festanschluss, 2-/3-teilig, Tür/Türen gelten als Variante
  const headKey = (k) => kindKey(k).split(" ")[0] || "";
  // dasselbe Produkt in Deutschland unter anderer Artikelnummer (Farbe, Größe, Länder-Ausführung): gleicher Name, gleicher IKEA-Produktbereich
  // und gleiche Art. Die Art ist nur vergleichbar, wenn sie aus Österreich oder der Schweiz (deutsch) stammt; sonst zählt es nicht als dasselbe.
  const twinDe = (id) => { const x = S.intl?.x?.[id]; if (!x) return false; const D = deProd(), nk = nameKey(x[0]); if (!nk) return false;
    if (!D.hasPa) return D.deNames.has(nk);                       // ältere Länderdaten ohne Produktbereich: nur nach Name
    if (!x[7]) return false;
    if (x[8]) return D.dePKK.has(nk + "|" + x[7] + "|" + headKey(x[8]));          // Art auf Deutsch, gelernt aus gemeinsamen Artikelnummern
    if (["at", "ch"].includes(x[3])) return D.dePKK.has(nk + "|" + x[7] + "|" + headKey(x[1]));
    const i = S.intl.pos.get(id); if (i != null && (S.intl.p.at?.[i] != null || S.intl.p.ch?.[i] != null)) return D.dePK.has(nk + "|" + x[7]);   // Angaben noch aus einem anderen Land: bis zum nächsten Länder-Lauf nach Name und Bereich
    return false; };
  // Einordnung eines Artikels, den es in Deutschland nicht gibt: ganz neue Serie, neuer Artikel einer Serie, die es in Deutschland gibt,
  // oder andere Variante (Farbe, Größe, Länder-Ausführung) eines deutschen Produkts
  // Variante eines deutschen Produkts: bei Elektrogeräten und Leuchten ist es fast immer die Länder-Ausführung (Stecker, Netzspannung, Festanschluss)
  // und damit in Deutschland erhältlich; sonst eine andere Farbe oder Größe – zählt als neu, aber nach ganz neuen Produkten
  const techVar = (id) => { const x = S.intl?.x?.[id] || []; return isElektro(id) || /appliance|oven|hob|refrigerat|freez|dishwash|extractor|microwave|power|charg|sound/i.test(x[7] || ""); };
  const fSerN = () => { const I = S.intl; if (S._fsn?.u !== I.updated) { const m = new Map(); for (const [id, x] of Object.entries(I.x)) if (id[0] !== "s") { const k = nameKey(x[0]); m.set(k, (m.get(k) || 0) + 1); } S._fsn = { u: I.updated, m }; } return S._fsn.m; };
const NICHT = new Set(["serie", "einzel", "art"]);      // nur das zählt als „nicht in Deutschland“
  const deArt = (x) => x[8] || (["at", "ch"].includes(x[3]) ? x[1] : "");       // Art auf Deutsch, sonst leer
  const deHead = () => { if (!memo.has("dehead")) { const m = new Set(), pre = new Set(); for (const a of S.kat.items) { if (a.stub || a.gone) continue; for (const n of a.sers) { const k = nameKey(n), w = k.split(" "); m.add(k + "|" + headKey(a.kind)); for (let i = 1; i < w.length; i++) pre.add(w.slice(0, i).join(" ")); } } memo.set("dehead", { m, pre }); } return memo.get("dehead"); };
  const clsOf = (id) => { const x = S.intl?.x?.[id]; if (!x) return "unk"; const nk = nameKey(x[0]), D = deHead(), k = deArt(x);
    if (twinDe(id) || (k && D.m.has(nk + "|" + headKey(k)))) return techVar(id) ? "var" : "vfg";       // gleicher Name, gleiche Art
    if (deProd().deNames.has(nk) || D.pre.has(nk)) return k ? "art" : "unk";                           // Serie gibt es hier; ohne deutsche Bezeichnung nicht vergleichbar
    return (fSerN().get(nk) || 0) > 1 ? "serie" : "einzel"; };
  const CLS = [["serie", "Serie nicht in DE"], ["einzel", "Einzelprodukt"], ["art", "anderes Produkt, Serie in DE"], ["vfg", "andere Farbe/Größe"], ["var", "Länder-Ausführung, in DE erhältlich"], ["unk", "nicht vergleichbar"]];
  const CLS_RANK = { serie: 0, einzel: 1, art: 2, vfg: 3, var: 4, unk: 5 };
  // „alle“ = nur, was es in Deutschland wirklich nicht gibt; Varianten (andere Farbe, Größe, Stecker, Netzspannung) sind in Deutschland erhältlich und stehen getrennt
  const clsSeg = (key, cur, l) => segB("data-set", `${key}|${cur}`, [[`${key}|`, `nicht in DE ${nf(l.filter((r) => NICHT.has(r.cls)).length)}`], ...CLS.map(([k, t]) => [`${key}|${k}`, `${t} ${nf(l.filter((r) => r.cls === k).length)}`])]);
  // andere Produkte derselben Serie und desselben Produktbereichs gibt es in Deutschland
  const similarDe = (id) => { const x = S.intl?.x?.[id]; if (!x || !x[7]) return false; return deProd().dePK.has(nameKey(x[0]) + "|" + x[7]); };
  const EN = new Set(["us", "ca", "gb", "ie", "au", "nz", "in", "sg", "my", "ph", "sa", "ae"]), lang = (cc) => (EN.has(cc) ? "en" : ["es", "mx", "cl", "co"].includes(cc) ? "es" : cc);
  const artW = (t) => fold(t || "").replace(/^[\d\s.,x+-]+/, "").split(/[\s,/+(]+/)[0];
  function fProds() {
    const I = S.intl; if (S._fp?.u === I.updated && S._fp.n === S.kat.items.length && S._fp.r === S.rng?.updated) return S._fp.l;
    const cs = I.countries, base = new Map(), prods = [];
    I.ids.forEach((id, i) => {
      const a = S.kat.byId.get(id); if (id[0] === "s" || (a && !a.stub && !a.gone) || S.gapIds?.has(id)) return;
      const x = I.x[id]; if (!x) return;
      const nk = nameKey(x[0]); if (!nk) return;
      const c0 = clsOf(id), k = nk + "|" + (x[7] || x[1] || "") + "|" + c0, de = x[8] || (["at", "ch"].includes(x[3]) ? x[1] : "");
      (base.get(k) || base.set(k, []).get(k)).push({ id, i, x, c0, de: artW(de), l: lang(x[3]), w: artW(x[1]) });
    });
    for (const [k, l] of base) {
      const part = new Map(), put = (h, e) => (part.get(h) || part.set(h, []).get(h)).push(e), rest = l.filter((e) => !e.de), nL = {};
      for (const e of l) if (e.de) put("de|" + e.de, e);
      for (const e of rest) nL[e.l] = (nL[e.l] || 0) + 1;
      const main = Object.keys(nL).sort((p, q) => nL[q] - nL[p])[0], heads = new Set(rest.filter((e) => e.l === main).map((e) => e.w));
      for (const e of rest) put(heads.size === 1 ? main + "|" + [...heads][0] : e.l + "|" + e.w, e);
      for (const [h, es] of part) {
        const pr = { k: k + "|" + h, ids: [], w: new Set(), x: es[0].x, eur: [], per: {}, hfb: hfbAt(es[0].i), i0: es[0].i, mk: 0, unk: 0, cls: es[0].c0 };
        for (const { id, i } of es) { pr.ids.push(id); const m = deMk(id); if (m) pr.mk += m; else if (m == null) pr.unk++; for (const c of cs) { if ((I.p[c.cc] || [])[i] == null) continue; pr.w.add(c.cc); const e = eurAt(c, i); if (e != null) pr.eur.push(e), pr.per[c.cc] = Math.min(pr.per[c.cc] ?? Infinity, e); } }
        pr.w = [...pr.w]; prods.push(pr);
      }
    }
    const l = prods.filter((p) => !p.mk);   // in deutschen Märkten erhältlich: kein „nur dort“
    S._fp = { u: I.updated, n: S.kat.items.length, r: S.rng?.updated, l, all: prods }; return l;
  }
  const fProdsAll = () => { fProds(); return S._fp.all; };      // auch Produkte, die es nur im deutschen Markt gibt (für die Suche)
  const fProdsNew = () => fProds().filter((p) => NICHT.has(p.cls));      // ohne Varianten deutscher Produkte
  const ccs = (w) => (w.length > 6 ? `${w.slice(0, 6).map((c) => c.toUpperCase()).join(" ")} +${w.length - 6}` : w.map((c) => c.toUpperCase()).join(" "));
  const span = (e) => (!e.length ? "" : Math.min(...e) === Math.max(...e) ? eur(e[0]) : `${eur(Math.min(...e))} – ${eur(Math.max(...e))}`);
  const fpName = (r) => latin(r.x[0]), fpSub = (r) => [r.x[8] || latin(r.x[1]) || hfbLbl(r.hfb), r.mk ? `in Deutschland nur im Markt (${r.mk})` : "", `${r.w.length === 1 ? "nur in" : `in ${r.w.length} Ländern:`} ${ccs(r.w)}`, r.nwc ? `neu markiert in ${ccs(r.nwc)}` : "", r.ids.length > 1 ? `${r.ids.length} Farben/Größen` : ""].filter(Boolean).join(" · ");
  const fpAttr = (r) => ausGo(r.ids[0]);
  const fpCell = (r) => `<div class="t" ${fpAttr(r)}>${favBtn(r.ids[0].replace(/^s/, ""), fpName(r))}${img(r.x[2] ? `${r.x[2]}?f=xs` : "")}<div class="n">${esc(fpName(r))}</div><div class="k">${esc(fpSub(r))}</div><div class="p">${span(r.eur)}</div>${flagTags(r.ids, true)}</div>`;
  const fpView = (l, vk) => (VK(vk) ? `<div class="imgs">${l.map((r) => `<div ${fpAttr(r)}>${favBtn(r.ids[0].replace(/^s/, ""), fpName(r))}${img(r.x[2] ? `${r.x[2]}?f=xs` : "")}<div class="n">${esc(fpName(r))}</div><div class="k">${esc(fpSub(r))}</div><div class="p">${span(r.eur)}</div>${flagTags(r.ids, true)}</div>`).join("")}</div>`
    : `<div class="tw ltab"><table><tbody>${l.map((r) => `<tr ${fpAttr(r)}><td class="im">${img(r.x[2] ? `${r.x[2]}?f=xs` : "")}</td><td><div class="nm">${esc(fpName(r))}</div><div class="kd">${esc(fpSub(r))}</div>${flagTags(r.ids, true)}</td><td class="r tn">${span(r.eur)}</td></tr>`).join("")}</tbody></table></div>`);
  // je große Kategorie eine Reihe; „alle“ wählt die Kategorie aus
  const fpBands = (l, key) => countBy(l, (r) => r.hfb).map(([h, n]) => band(esc(hfbLbl(h)), `${nf(n)} Produkte`, l.filter((r) => r.hfb === h).map(fpCell), `data-set="${key}|${esc(h)}"`)).join("");

  // Technik-Merkmale aus Name, Art, Kategorie (und bei deutschen Artikeln der Beschreibung); USB, Bluetooth, Matter heißen in allen Sprachen gleich
  const FLAGS = [["usb", "USB"], ["bt", "Bluetooth"], ["matter", "Matter"], ["licht", "LED/Licht"], ["smart", "Smart"]];
  const _fl = { d: null, m: new Map() };
  function flagsOf(id) {
    const key = `${!!S.details}${!!S.intl}`; if (_fl.d !== key) { _fl.d = key; _fl.m = new Map(); } if (_fl.m.has(id)) return _fl.m.get(id);
    const a = S.kat.byId.get(id), x = S.intl?.x?.[id], i = S.intl?.pos.get(id), h = (i != null && S.intl ? hfbAt(i) : "") || a?.hfb || x?.[6] || "", pa = a?.pa || x?.[7] || "", de = a && !a.stub;
    const f = flagsFrom(de ? `${a.name} ${a.kind}. ${S.details?.get(id)?.desc || ""}` : x ? `${x[0]} ${x[1]} ${x[8] || ""}` : "", h, pa, de ? a.cat || "" : x?.[5] || ""); _fl.m.set(id, f); return f;
  }
  const flagsOfOffer = (o) => (o.art ? flagsOf(o.art.id) : flagsFrom(`${o.title || ""} ${o.product_description || ""}`, "", ""));
  const techLbl = (k) => FLAGS.find((x) => x[0] === k)?.[1] || k;
  const techOf = (id) => [...(isElektro(id) ? ["Elektro"] : []), ...flagsOf(id).map(techLbl)];
  const techOfOffer = (o) => { const f = flagsOfOffer(o).map(techLbl); return o.art && isElektro(o.art.id) ? ["Elektro", ...f] : f; };
  function flagsFrom(t, h, pa, cat = "") {      // Kategorie zählt nur für Smart und Licht: „Bluetooth- und WLAN-Lautsprecher“ macht noch kein Bluetooth
    const f = [];
    if (/\busb\b(?!-?\s?(?:sticks?|speicher))/i.test(t)) f.push("usb");
    if (/bluetooth|블루투스|ブルートゥース|บลูทูธ|בלוטות|بلوتوث/i.test(t)) f.push("bt");
    if (/\bMatter\b(?=[ -](?:over|kompatib|compatib|zertifi|Standard|standard|fähig|Produkt|Protokoll|Ger|und|oder|unterst|[Hh]ub|[Bb]ridge)|[.,)])/.test(t)) f.push("matter");
    if (/\bsmart(?!phone|watch|[- ]?tv)|dirigera|zigbee/i.test(`${t} ${pa} ${cat}`)) f.push("smart");
    if (/\bled\b/i.test(`${t} ${cat}`) || (h === "Lighting & Home electronics" && /lamp|light|lighting/i.test(pa))) f.push("licht");
    return f;
  }
  const isElektro = (id) => { const i = S.intl?.pos.get(id), h = (i != null ? hfbAt(i) : "") || S.kat.byId.get(id)?.hfb || S.intl?.x?.[id]?.[6] || ""; return h === "Lighting & Home electronics" || flagsOf(id).length > 0; };
  const flagOk = (id, F) => !F || (F === "elektro" ? isElektro(id) : flagsOf(id).includes(F));
  // Technik als direkt anklickbare Auswahl für Sortiment und Fundgrube (nutzt den Filter „tech“ des Filtersystems)
  const techRow = (tab) => { const cur = (S.f[tab].tech || [])[0] || ""; return `<div class="chips1" role="group" aria-label="Technik"><span class="chl">Technik</span>${["Elektro", "USB", "Bluetooth", "Matter", "LED/Licht", "Smart"].map((l) => `<button data-techset="${tab}|${esc(l)}" aria-pressed="${cur === l}">${esc(l)}</button>`).join("")}</div>`; };
  const flagChips = (key, cur, ids) => { const n = (F) => ids.filter((id) => (Array.isArray(id) ? id.some((x) => flagOk(x, F)) : flagOk(id, F))).length;
    return `<div class="chips1" role="group" aria-label="Merkmal"><button data-set="${key}|" aria-pressed="${!cur}">alle Merkmale</button>${[["elektro", "Elektro"], ...FLAGS].map(([k, l]) => { const c = n(k); return c || cur === k ? `<button data-set="${key}|${k}" aria-pressed="${cur === k}">${esc(l)} <span>${nf(c)}</span></button>` : ""; }).join("")}</div>`; };
  const flagTags = (ids, notDe) => { const l = Array.isArray(ids) ? ids : [ids], f = [...new Set(l.flatMap(flagsOf))], c = notDe ? clsOf(l[0]) : ""; return f.length || notDe ? `<div class="ikt">${c === "serie" ? `<span class="nd" title="Diese Serie gibt es in Deutschland gar nicht.">neue Serie</span>` : c === "einzel" ? `<span class="nd" title="Ein einzelnes Produkt, das es in Deutschland nicht gibt (keine Serie mit mehreren Artikeln).">neues Einzelprodukt</span>` : c === "art" ? `<span class="nd" title="Die Serie gibt es in Deutschland, diesen Artikel nicht.">neuer Artikel, Serie in DE</span>` : c === "var" ? `<span class="ok" title="Dasselbe Produkt gibt es in Deutschland, hier in der Ausführung für ein anderes Land (Stecker, Netzspannung, Anschluss).">in DE erhältlich, andere Länder-Ausführung</span>` : c === "vfg" ? `<span title="Das Produkt gibt es in Deutschland, aber nicht in dieser Farbe oder Größe.">neue Farbe/Größe</span>` : ""}${f.map((k) => `<span>${esc(FLAGS.find((x) => x[0] === k)[1])}</span>`).join("")}</div>` : ""; };
  const ausGo = (id) => `data-go="#/ausland?id=${encodeURIComponent(id)}"`;
  // Artikelseite für Artikel, die es (online) nicht in Deutschland gibt
  function pageAusland(id) {
    const I = S.intl, i = I?.pos.get(id), x = I?.x?.[id], a = S.kat.byId.get(id);
    if (a && !a.stub && !a.gone) { location.replace(`#/artikel?id=${encodeURIComponent(id)}`); return ""; }
    if (i == null || !x) return `<button class="back" data-back>← zurück</button><div class="empty">Zu dieser Artikelnummer gibt es keine Länderdaten.</div>`;
    const cs = I.countries.map((c) => ({ c, v: (I.p[c.cc] || [])[i] })).filter((r) => r.v != null).map((r) => ({ ...r, e: eurAt(r.c, i) })), es = cs.map((r) => r.e).filter((e) => e != null), med = qn(es, 0.5);
    const m = deMk(id), tw = twinDe(id), fs = I.fs?.[id] || {}, nw = I.nw?.[id] || {}, h = hfbAt(i), ser = latin(x[0]).split(/\s+/)[0];
    const cl = clsOf(id), st = tw && !m ? (cl === "var" ? "In Deutschland erhältlich: Dasselbe Produkt gibt es hier unter anderer Artikelnummer; diese ist die Ausführung für andere Länder (Stecker, Netzspannung, Anschluss), siehe unten." : "Das Produkt gibt es in Deutschland, aber nicht in dieser Farbe oder Größe, siehe unten.") : m ? `in Deutschland nur im Markt, in ${m} ${m === 1 ? "Markt" : "Märkten"} im Sortiment` : m == null && S.rng ? "nicht im deutschen Online-Katalog; ob es ihn in deutschen Märkten gibt, prüft der nächste Sortiment-Lauf" : a?.gone ? `in Deutschland ausgelistet am ${fD(day(a.gone))}` : "weder im deutschen Online-Katalog noch in einem deutschen Markt";
    const map = {}; map.de = { cls: m ? "m-de" : "m-off", title: m ? `Deutschland: in ${m} Märkten` : "Deutschland: nicht erhältlich" };
    for (const c of I.countries) { const r = cs.find((y) => y.c.cc === c.cc); map[c.cc] = r ? { cls: cs.length < 3 ? "m-q4" : r.e == null || med == null ? "m-eq" : r.e < med * 0.95 ? "m-dn" : r.e > med * 1.05 ? "m-up" : "m-eq", title: `${CN(c.cc)}: ${local(c, r.v)}${c.cur !== "EUR" && r.e != null ? ` (${eur(r.e)})` : ""}` } : { cls: "m-off", title: `${CN(c.cc)}: nicht gelistet` }; }
    for (const k in map) { map[k].attr = `data-set="mapSel|${k === S.mapSel ? "" : k}"`; if (k === S.mapSel) map[k].cls += " m-sel"; }
    const deSer = S.kat.items.filter((y) => !y.stub && !y.gone && y.sers.some((n) => fold(n) === fold(ser))).sort((p1, p2) => (p2.pa === x[7]) - (p1.pa === x[7]));
    const samePa = x[7] ? deSer.filter((y) => y.pa === x[7]) : [];
    const one = new Map(); for (const y of deSer) if (!one.has(y.pk)) one.set(y.pk, y);
    const rows = cs.slice().sort((p1, p2) => (p1.e ?? 1e9) - (p2.e ?? 1e9));
    return `<button class="back" data-back>← zurück</button>
      <div class="art3 v2"><div class="a1"><div class="big">${img(x[2] ? `${x[2]}?f=s` : "")}</div></div><div class="a2">
        <div class="crumb">${x[9] ? (() => { const cp = x[9].split(" › "), f = (k) => esc(JSON.stringify({ bereich: [cp[0]], ...(k > 0 ? { sub: [cp[1]] } : {}), ...(k > 1 ? { sub2: [cp[2]] } : {}) })); return `<button class="lnk" data-crumb="">Sortiment</button>${cp.map((c, k) => ` › <button class="lnk" data-crumb="${f(k)}">${esc(c)}</button>`).join("")}`; })() : `Ausland · ${esc(hfbLbl(h))}${x[7] ? ` › ${esc(x[7])}` : ""}`} · Art. ${fNo(id.replace(/^s/, ""))}</div><div class="crumb">im Sortiment von ${cs.slice().sort((p1, p2) => (p2.c.cc === x[3]) - (p1.c.cc === x[3])).slice(0, 6).map((r) => `<button class="lnk" data-landgo="${r.c.cc}|${esc(h)}">${flag(r.c.cc)} ${esc(CN(r.c.cc))}</button>`).join(", ")}${cs.length > 6 ? ` <span class="kd">+${cs.length - 6}</span>` : ""}</div><h1>${esc(latin(x[0]) || x[0])} ${favBtn(id.replace(/^s/, ""), latin(x[0]))}</h1><div class="kd2">${esc(x[8] || x[1])}${x[8] && x[8] !== x[1] ? ` <span class="kd">(${esc(CN(x[3]))}: ${esc(x[1])})</span>` : ""}</div>
        ${flagTags(id, !m)}
        <div class="bigpr">${es.length ? (Math.min(...es) === Math.max(...es) ? eur(es[0]) : `${eur(Math.min(...es))} – ${eur(Math.max(...es))}`) : "–"}</div><div class="kd">in ${cs.length} ${cs.length === 1 ? "Land" : "Ländern"} · umgerechnet nach EZB-Kurs</div>
        <div class="hint" style="border-color:var(--rule)">${esc(st)}</div>
        ${Object.keys(nw).length ? `<div class="kd">von IKEA als neu markiert in ${Object.keys(nw).map((c) => c.toUpperCase()).join(" ")}</div>` : ""}${Object.keys(fs).length ? `<div class="kd">erstmals erfasst: ${Object.entries(fs).sort((p1, p2) => p1[1].localeCompare(p2[1])).map(([c, d]) => `${c.toUpperCase()} ${fS(d)}`).join(", ")}</div>` : ""}
        <div class="btns">${x[4] ? `<button class="btn" data-href="${esc(x[4])}">Bei IKEA ${esc(CN(x[3]))} ansehen ↗</button>` : ""}</div></div>
        <div class="a3"><div class="h"><h2>Preise je Land</h2><span class="kd">günstigste zuerst · Abstand zum Mittel</span></div><div class="tw ltab"><table><tbody>${rows.map((r) => `<tr data-go="#/land?cc=${r.c.cc}"><td>${esc(CN(r.c.cc))}${fs[r.c.cc] ? ` <span class="kd">neu ${fS(fs[r.c.cc])}</span>` : ""}</td><td class="r tn nw">${r.e != null && r.c.cur !== "EUR" ? `${eur(r.e)}<div class="kd">${local(r.c, r.v)}</div>` : local(r.c, r.v)}</td><td class="r tn nw">${r.e != null && med ? `<span class="${r.e < med * 0.97 ? "dn" : r.e > med * 1.03 ? "up" : "kd"}">${r.e >= med ? "+" : "−"}${Math.abs(Math.round((r.e / med - 1) * 100))} %</span>` : ""}</td></tr>`).join("")}</tbody></table></div></div></div>
      <div class="sec"><div class="h"><h2>Wo es diesen Artikel gibt</h2><span class="kd">gleiche Artikelnummer in ${cs.length + (m ? 1 : 0)} von ${I.countries.length + 1} Ländern</span></div>${mapSvg(map, { note: cs.length < 3 ? `<span><i class="msw m-q4"></i>gelistet</span> <span><i class="msw m-de"></i>Deutschland (nur im Markt)</span> <span><i class="msw m-off"></i>nicht gelistet</span> · Land antippen zeigt den Preis` : `<span><i class="msw m-dn"></i>mind. 5 % unter dem Mittel</span> <span><i class="msw m-eq"></i>etwa Mittel</span> <span><i class="msw m-up"></i>mind. 5 % darüber</span> <span><i class="msw m-de"></i>Deutschland (nur im Markt)</span> <span><i class="msw m-off"></i>nicht gelistet</span> · Land antippen zeigt den Preis` })}${S.mapSel && map[S.mapSel] ? `<p class="mpick"><b>${esc(map[S.mapSel].title)}</b></p>` : ""}</div>
      ${samePa.length ? band(tw ? `${esc(ser)} in Deutschland` : `Ähnlich in Deutschland: ${esc(ser)}, gleicher Produktbereich`, `${nf(samePa.length)} Artikel · ${esc(x[7])}`, samePa.map((y) => cellA(y)), "") : ""}
      ${one.size > samePa.length ? band(`Serie ${esc(ser)} in Deutschland`, `${nf(one.size)} Produkte`, [...one.values()].map((y) => cellA(y)), `data-go="#/gruppe?t=serie&n=${encodeURIComponent(deSer[0].sers.find((n) => fold(n) === fold(ser)) || ser)}"`) : ""}`;
  }

  // Anteile der Kategorien je Land (Artikelnummern ohne Sets, nur mit bekannter Kategorie)
  function catShares() {
    const I = S.intl; if (S._cs?.u === I.updated && S._cs.n === S.kat.items.length) return S._cs;
    const per = {};
    for (const c of I.countries) { const col = I.p[c.cc] || [], m = new Map(); let n = 0; I.ids.forEach((id, i) => { if (col[i] == null || id[0] === "s") return; const h = hfbAt(i); if (!h) return; n++; m.set(h, (m.get(h) || 0) + 1); }); per[c.cc] = { m, n }; }
    const m = new Map(); let n = 0; for (const a of S.kat.items) { if (a.stub || a.gone || a.type === "SPR") continue; const i = I.pos.get(a.id), h = i != null ? hfbAt(i) : a.hfb; if (!h) continue; n++; m.set(h, (m.get(h) || 0) + 1); } per.de = { m, n };
    const all = Object.keys(per), hs = [...new Set(all.flatMap((cc) => [...per[cc].m.keys()]))];
    const sh = (cc, h) => (per[cc].n ? (per[cc].m.get(h) || 0) / per[cc].n * 100 : null), avg = Object.fromEntries(hs.map((h) => [h, qn(all.map((cc) => sh(cc, h)), 0.5)]));
    S._cs = { u: I.updated, n: S.kat.items.length, per, hs, sh, avg }; return S._cs;
  }
  const unitCcs = (u) => (u.startsWith("r:") ? (REG.find((r) => r[0] === u.slice(2))?.[2] || []) : [u.slice(2)]).filter((cc) => cc === "de" || S.intl.countries.some((c) => c.cc === cc));
  const unitName = (u) => (u.startsWith("r:") ? REG.find((r) => r[0] === u.slice(2))?.[1] || "" : cnD(u.slice(2)));
  const pts = (v) => (v == null ? "–" : `<span class="${v > 0.05 ? "dn" : v < -0.05 ? "up" : ""}">${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(1).replace(".", ",")}</span>`);
  // Analyse „Regionen“: wo sich Sortiment und Preise je Region oder Land am stärksten unterscheiden
  function regionen() {
    const I = S.intl; if (!I) return noIntl;
    const C = catShares(), u = S.rgU || "", meanSh = (l, h) => qn(l.map((cc) => C.sh(cc, h)).filter((x) => x != null), 0.5) ?? null;
    const top = C.hs.slice().sort((x, y) => C.avg[y] - C.avg[x]).slice(0, 8);
    const chipsR = `<div class="chips1" role="group" aria-label="Region"><button data-set="rgU|" aria-pressed="${!u}">Überblick</button>${REG.map(([k, l]) => `<button data-set="rgU|r:${k}" aria-pressed="${u === "r:" + k}"><i class="rdot" style="background:${REG_COL[k]}"></i>${esc(l)}</button>`).join("")}</div>`;
    const chipsC = `<div class="chips1 sm" role="group" aria-label="Land">${["de", ...I.countries.map((c) => c.cc)].sort((x, y) => cnD(x).localeCompare(cnD(y), "de")).map((cc) => `<button data-set="rgU|c:${cc}" aria-pressed="${u === "c:" + cc}">${esc(cnD(cc))}</button>`).join("")}</div>`;
    const intro = `<p class="sub" style="font-size:14px;color:var(--ink2);max-width:80ch">Anteil der Kategorien am Sortiment je Land (Artikelnummern ohne Sets), verglichen mit dem mittleren Anteil über alle ${I.countries.length + 1} Länder. Plus heißt: dort gibt es in dieser Kategorie mehr Auswahl als üblich. Größen und Maße lassen sich zwischen Ländern noch nicht vergleichen, weil IKEA sie nur je Land und Sprache angibt.</p>`;
    if (!u) {
      const hm = (v) => (v == null ? "" : `background:${v > 0 ? `rgba(47,138,78,${Math.min(0.55, Math.abs(v) / 8).toFixed(2)})` : `rgba(200,50,60,${Math.min(0.55, Math.abs(v) / 8).toFixed(2)})`}`);
      const rows = REG.map(([k, l, list]) => { const cl = list.filter((cc) => C.per[cc]); return { k, l, cl, d: top.map((h) => { const s = meanSh(cl, h); return s == null ? null : s - C.avg[h]; }) }; }).filter((r) => r.cl.length);
      const big = [];
      for (const r of rows) top.forEach((h, j) => { if (r.d[j] != null) big.push({ r, h, d: r.d[j] }); });
      big.sort((x, y) => Math.abs(y.d) - Math.abs(x.d));
      return `<div class="exk">${intro}${chipsR}${chipsC}${catNote()}
        <div class="sec"><div class="h"><h2>Größte Unterschiede</h2><span class="kd">Region und Kategorie, Abstand zum mittleren Anteil</span></div><ol class="bigd">${big.slice(0, 8).map((b) => `<li data-set="rgU|r:${b.r.k}"><b>${esc(b.r.l)}</b>: ${esc(hfbLbl(b.h))} ${pts(b.d)} Prozentpunkte <span class="kd">(${(meanSh(b.r.cl, b.h) ?? 0).toFixed(1).replace(".", ",")} % statt ${C.avg[b.h].toFixed(1).replace(".", ",")} %)</span></li>`).join("")}</ol></div>
        <div class="sec"><div class="h"><h2>Kategorien je Region</h2><span class="kd">Prozentpunkte über (grün) oder unter (rot) dem mittleren Anteil · Zeile antippen öffnet die Region</span></div>
        <div class="tw"><table class="st rheat"><thead><tr><th>Region</th>${top.map((h) => `<th class="r">${esc(hfbLbl(h))}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr data-set="rgU|r:${r.k}" style="cursor:pointer"><td><i class="rdot" style="background:${REG_COL[r.k]}"></i>${esc(r.l)} <span class="kd">${r.cl.length}</span></td>${r.d.map((v) => `<td class="r tn" style="${hm(v)}">${pts(v)}</td>`).join("")}</tr>`).join("")}<tr class="avg"><td class="kd">mittlerer Anteil</td>${top.map((h) => `<td class="r tn kd">${C.avg[h].toFixed(1).replace(".", ",")} %</td>`).join("")}</tr></tbody></table></div></div></div>`;
    }
    const list = unitCcs(u), lset = new Set(list), H = S.rgH || "";
    // Preisniveau je Kategorie: gleiche Artikelnummer, mittleres Verhältnis zum deutschen Preis (nur plausible Vergleiche)
    const ratio = new Map(), allR = [];
    for (const c of I.countries) { if (!lset.has(c.cc)) continue; const col = I.p[c.cc] || [];
      I.ids.forEach((id, i) => { if (col[i] == null || id[0] === "s") return; const a = S.kat.byId.get(id); if (!a || a.stub || a.gone) return; const e = toEur(c, col[i]); if (!cmpOk(e, a.price)) return; const h = hfbAt(i), r = e / a.price; allR.push(r); if (!ratio.has(h)) ratio.set(h, []); ratio.get(h).push(r); }); }
    const rows = C.hs.map((h) => { const s = meanSh(list.filter((cc) => C.per[cc]), h); const de = C.sh("de", h); return { h, l: hfbLbl(h), s, avg: C.avg[h], d: s == null ? null : s - C.avg[h], de, dd: s == null || de == null || u === "c:de" ? null : s - de, p: qn(ratio.get(h) || [], 0.5), np: (ratio.get(h) || []).length }; }).filter((r) => r.s != null && (r.s >= 0.05 || (r.de ?? 0) >= 0.05));
    const only = fProdsNew().filter((p) => p.w.length && p.w.every((cc) => lset.has(cc)));
    const onlyH = H ? only.filter((p) => p.hfb === H) : only, idx = qn(allR, 0.5);
    const f1 = (v) => (v == null ? "–" : `${v.toFixed(1).replace(".", ",")} %`), fp = (v, r) => (v == null || r.np < 20 ? "–" : `<span class="${v < 0.97 ? "dn" : v > 1.03 ? "up" : ""}">${Math.round(v * 100)}</span>`);
    const so = S.rgSo || "laender", l = so === "laender" ? onlyH.slice().sort((x, y) => y.w.length - x.w.length || fpName(x).localeCompare(fpName(y), "de")) : sortBy(onlyH, so, (r) => (r.eur.length ? Math.min(...r.eur) : null), fpName);
    const lim = S.more.rg ? 400 : 60;
    return `<div class="exk">${intro}${chipsR}${chipsC}
      <h2 style="margin:14px 0 4px">${esc(unitName(u))}</h2><p class="kd" style="margin:0 0 10px">${list.map(cnD).join(", ")}</p>
      <div class="nums"><div><b class="tn">${nf(Math.round(qn(list.filter((cc) => C.per[cc]).map((cc) => C.per[cc].n), 0.5) || 0))}</b><span>Artikelnummern je Land (Mittel)</span></div><div><b class="tn">${nf(only.length)}</b><span>Produkte nur ${list.length > 1 ? "in dieser Region" : "dort"}, nicht in Deutschland</span></div><div><b class="tn ${idx != null && idx < 1 ? "dn" : "up"}">${idx == null || u === "c:de" ? "–" : `${Math.round(idx * 100)} %`}</b><span>Preisniveau (Deutschland = 100 %)</span></div></div>
      <div class="sec"><div class="h"><h2>Kategorien</h2><span class="kd">Anteil dort, in Deutschland und im Mittel aller Länder, Unterschiede in Prozentpunkten · Preise: Deutschland = 100, ab 20 Vergleichen · Zeile antippen zeigt die Produkte</span></div>
      ${stab("rgcat", [{ k: "l", l: "Kategorie" }, { k: "s", l: "Anteil dort", num: 1, fmt: f1 }, { k: "de", l: "in Deutschland", num: 1, fmt: f1, cls: "hide" }, { k: "dd", l: "zu Deutschland (Pkt.)", num: 1, fmt: pts }, { k: "avg", l: "im Mittel", num: 1, fmt: f1, cls: "hide" }, { k: "d", l: "zum Mittel (Pkt.)", num: 1, fmt: pts }, { k: "p", l: "Preis (DE = 100)", num: 1, fmt: fp }], rows, { def: "d", lim: 25, ra: (r) => `data-set="rgH|${esc(r.h)}" style="cursor:pointer"`, hl: (r) => r.h === H })}</div>
      <section class="sec"><div class="h"><h2>Gibt es nur ${list.length > 1 ? "in dieser Region" : "dort"}</h2><span class="kd">${nf(onlyH.length)} Produkte, nicht in Deutschland${list.length > 1 ? ", in keinem Land außerhalb der Region" : ", in keinem anderen erfassten Land"}</span></div>
        ${catChips("rgH", H, countBy(only, (p) => p.hfb))}
        ${H ? `<div class="bar2">${segB("data-set", "rgSo|" + so, [["rgSo|laender", "meiste Länder"], ...SORT3.map(([k, t]) => ["rgSo|" + k, t])])}${vsw("rg")}</div>${fpView(l.slice(0, lim), "rg")}${l.length > 60 ? `<button class="lnk" data-more="rg">${S.more.rg ? "weniger" : `alle ${nf(l.length)} zeigen`}</button>` : ""}` : fpBands(l, "rgH") || `<p class="kd">Keine.</p>`}</section></div>`;
  }

  // Analyse „Preisspannen“: je Land (oder Region) eine Wolke aus allen Preisen; Höhe = Preis, Breite = wie viele Produkte bei diesem Preis
  function spannen() {
    const I = S.intl; if (!I) return noIntl;
    const M = S.ppM || "gleich", G = S.ppG || "region", H = S.ppH || "", L2 = S.ppL || "weit";
    const cc0 = [{ cc: "de", cur: "EUR", r: "west" }, ...REG.flatMap(([r, , l]) => l.filter((cc) => cc !== "de").map((cc) => I.countries.find((c) => c.cc === cc)).filter(Boolean).map((c) => ({ ...c, r })))];
    const deAt = (id) => { const a = S.kat.byId.get(id); return a && !a.stub && !a.gone ? a : null; };
    const minN = Math.round(cc0.length * 0.8);
    // Preise je Artikelnummer und Land; mehr als doppelt bzw. halb so hoch wie das Mittel desselben Artikels = Fehler der Quelle, fehlt
    const rows = [], cnt = new Map();
    I.ids.forEach((id, i) => {
      if (id[0] === "s") return; const a = deAt(id), pr0 = cc0.map((c) => (c.cc === "de" ? a?.price ?? null : eurAt(c, i))), have = pr0.filter((v) => v != null);
      if (!have.length || (M === "gleich" && have.length < minN)) return;
      const med = qn(have, 0.5), pr = pr0.map((v) => (v != null && (have.length < 3 || (v / med >= 0.5 && v / med <= 2)) ? v : null)), h = hfbAt(i);
      cnt.set(h, (cnt.get(h) || 0) + 1); if (H && h !== H) return;
      rows.push({ id, i, pr, h });
    });
    if (M === "alle") for (const a of S.kat.items) if (!a.stub && !a.gone && a.type !== "SPR" && !I.pos.has(a.id) && (!H || a.hfb === H)) rows.push({ id: a.id, i: -1, pr: cc0.map((c) => (c.cc === "de" ? a.price : null)), h: a.hfb || "" });
    // Spalten: Länder oder Regionen (je Region ein Punkt je Produkt: mittlerer Preis seiner Länder dort)
    const RS = { nord: "Nordeuropa", west: "Westeuropa", sued: "Südeuropa", ost: "Osteuropa", nam: "Nordamerika", lat: "Lateinamerika", nah: "Nahost", asi: "Asien", oze: "Ozeanien" };
    const cols = G === "region" ? REG.map(([r, l0, list]) => ({ r, l: RS[r], ln: l0, ix: cc0.map((c, k) => (list.includes(c.cc) ? k : -1)).filter((k) => k >= 0) })).filter((c) => c.ix.length) : cc0.map((c, k) => ({ r: c.r, l: c.cc.toUpperCase(), cc: c.cc, ix: [k] }));
    const vals = cols.map((col) => rows.map((rw) => { const v = col.ix.map((k) => rw.pr[k]).filter((x) => x != null); return v.length ? { v: col.ix.length > 1 ? qn(v, 0.5) : v[0], id: rw.id } : null; }).filter(Boolean));
    S._pp = { cols, vals, sel: S.ppSel || "" };
    const med = (l) => qn(l.map((x) => x.v), 0.5), q = (l, p) => qn(l.map((x) => x.v), p);
    const stat = cols.map((c, k) => ({ c, n: vals[k].length, m: med(vals[k]), q1: q(vals[k], 0.25), q3: q(vals[k], 0.75) }));
    const z = +S.ppZ || 1;
    // auffällige Produkte (Liste unter der Grafik; antippen hebt sie in allen Wolken hervor)
    let lst = [];
    if (L2 === "selten") lst = fProdsNew().filter((p) => p.w.length <= 3 && Object.keys(p.per).length && (!H || p.hfb === H)).map((p) => ({ id: p.ids[0], name: fpName(p), sub: `${latin(p.x[1]) || hfbLbl(p.hfb)} · nur in ${ccs(p.w)}`, img: p.x[2] ? `${p.x[2]}?f=xs` : "", lo: Math.min(...p.eur), hi: Math.max(...p.eur) })).sort((x, y) => y.hi - x.hi);
    else {
      const nm = (rw) => { const a = deAt(rw.id), x = I.x[rw.id] || []; return a ? `${a.name} ${a.kind}` : `${latin(x[0])} ${x[8] || latin(x[1])}`.trim(); };
      lst = rows.filter((rw) => rw.i >= 0).map((rw) => { const v = rw.pr.filter((x) => x != null); if (v.length < (L2 === "weit" ? minN : 10)) return null; const m = qn(v, 0.5);
        const sc = L2 === "weit" ? qn(v, 0.9) / qn(v, 0.1) : Math.max(...v.map((x) => Math.abs(Math.log(x / m)))); if (L2 === "ausr" && sc < Math.log(1.4)) return null;
        const a = deAt(rw.id), x = I.x[rw.id] || []; return { id: rw.id, name: nm(rw), sub: `${hfbLbl(rw.h)} · in ${v.length} Ländern`, img: a ? a.thumb : x[2] ? `${x[2]}?f=xs` : "", lo: Math.min(...v), hi: Math.max(...v), sc }; }).filter(Boolean).sort((x, y) => y.sc - x.sc);
    }
    const sel = S.ppSel ? (() => { const id = S.ppSel, i = I.pos.get(id), a = deAt(id), x = I.x[id] || []; if (i == null && !a) return null;
      const l = cc0.map((c) => ({ c, v: c.cc === "de" ? a?.price ?? null : eurAt(c, i), raw: c.cc === "de" ? null : (I.p[c.cc] || [])[i] })).filter((y) => y.v != null).sort((p1, p2) => p1.v - p2.v), m = qn(l.map((y) => y.v), 0.5);
      return `<div class="ppsel"><div class="pph">${img(a ? a.thumb : x[2] ? `${x[2]}?f=xs` : "")}<div><b>${esc(a ? `${a.name} ${a.kind}` : `${latin(x[0])} ${latin(x[1])}`)}</b><div class="kd">${esc(hfbLbl(i != null ? hfbAt(i) : a?.hfb))} · in ${l.length} Ländern${l.length ? ` · ${eur(l[0].v)} bis ${eur(l[l.length - 1].v)}` : ""}</div>${flagTags(id, !a && !deMk(id) && !twinDe(id))}
        <div class="btns" style="margin-top:6px"><button class="btn" data-go="${a ? `#/artikel?id=${encodeURIComponent(id)}` : `#/ausland?id=${encodeURIComponent(id)}`}">Artikel ansehen</button><button class="lnk" data-set="ppSel|">Auswahl aufheben</button></div></div></div>
        <div class="tw ltab"><table><tbody>${l.map((y) => `<tr data-go="#/land?cc=${y.c.cc}"><td><i class="rdot" style="background:${REG_COL[y.c.r]}"></i>${esc(cnD(y.c.cc))}</td><td class="r tn nw">${eur(y.v)}${y.raw != null && y.c.cur !== "EUR" ? `<div class="kd">${local(y.c, y.raw)}</div>` : ""}</td><td class="r tn nw"><span class="${y.v < m * 0.97 ? "dn" : y.v > m * 1.03 ? "up" : "kd"}">${y.v >= m ? "+" : "−"}${Math.abs(Math.round((y.v / m - 1) * 100))} %</span></td></tr>`).join("")}</tbody></table><p class="kd">Abstand zum mittleren Preis aller Länder</p></div></div>`; })() : "";
    const zoom = `<span class="seg2 zm" role="group" aria-label="Zoom"><button data-set="ppZ|${Math.max(1, z - 1)}" ${z <= 1 ? "disabled" : ""} aria-label="kleiner">−</button><button disabled>${z === 1 ? "ganz" : `${z}×`}</button><button data-set="ppZ|${Math.min(4, z + 1)}" ${z >= 4 ? "disabled" : ""} aria-label="größer">+</button></span>`;
    return `<div class="exk"><p class="sub" style="font-size:14px;color:var(--ink2);max-width:82ch">Jede Wolke zeigt alle Preise eines Landes (Euro nach EZB-Kurs, Achse logarithmisch): je Produkt ein Punkt, Höhe = Preis, Breite = wie viele Produkte bei diesem Preis liegen. Der Strich ist der mittlere Preis, das graue Band die mittlere Hälfte. ${M === "gleich" ? `Verglichen werden nur Artikel, die es in mindestens ${minN} von ${cc0.length} Ländern gibt – so zeigt die Wolke Preisunterschiede, nicht ein anderes Sortiment.` : "Jedes Land mit seinem ganzen Sortiment – Unterschiede kommen auch vom Sortiment."} Preise mehr als doppelt oder halb so hoch wie das Mittel desselben Artikels gelten als Fehler der Quelle und fehlen.</p>
      <div class="bar2">${segB("data-set", "ppM|" + M, [["ppM|gleich", "gleiche Artikel"], ["ppM|alle", "ganzes Sortiment"]])}${segB("data-set", "ppG|" + G, [["ppG|land", "je Land"], ["ppG|region", "je Region"]])}${zoom}</div>
      ${catChips("ppH", H, [...cnt].sort((x, y) => y[1] - x[1]))}${catNote()}
      <div class="ppw" id="ppw"><canvas id="ppc" data-z="${z}" aria-label="Preiswolken je ${G === "region" ? "Region" : "Land"}"></canvas></div>
      <p class="kd mnote">${REG.map(([k, l]) => `<span><i class="rdot" style="background:${REG_COL[k]}"></i>${esc(l)}</span>`).join("")}<span>Punkt antippen zeigt das Produkt und markiert es in allen Wolken</span></p>
      ${sel}
      <div class="sec"><div class="h"><h2>Mittlerer Preis je ${G === "region" ? "Region" : "Land"}</h2><span class="kd">${nf(rows.length)} Artikelnummern${H ? ` · ${esc(hfbLbl(H))}` : ""}</span></div>
      ${stab("ppst", [{ k: "l", l: G === "region" ? "Region" : "Land", v: (r) => (G === "region" ? r.c.ln : cnD(r.c.cc)) }, { k: "n", l: "Produkte", num: 1, fmt: nf }, { k: "m", l: "mittlerer Preis", num: 1, bar: 1, fmt: (v) => (v == null ? "–" : eur(v)) }, { k: "q1", l: "untere Hälfte bis", num: 1, cls: "hide", fmt: (v) => (v == null ? "–" : eur(v)) }, { k: "q3", l: "obere Hälfte ab", num: 1, cls: "hide", fmt: (v) => (v == null ? "–" : eur(v)) }], stat, { def: "m", lim: 12, ra: (r) => (r.c.cc && r.c.cc !== "de" ? `data-go="#/land?cc=${r.c.cc}" style="cursor:pointer"` : "") })}</div>
      <div class="sec"><div class="h"><h2>Auffällige Produkte</h2><span class="kd">antippen markiert das Produkt in den Wolken</span></div>
      <div class="bar2">${segB("data-set", "ppL|" + L2, [["ppL|weit", "fast überall, große Unterschiede"], ["ppL|selten", "nur in einzelnen Ländern"], ["ppL|ausr", "Ausreißer"]])}</div>
      <div class="tw ltab"><table><tbody>${lst.slice(0, S.more.ppl ? 300 : 15).map((r) => `<tr data-set="ppSel|${esc(r.id)}" class="${r.id === S.ppSel ? "me" : ""}" style="cursor:pointer"><td class="im">${img(r.img)}</td><td><div class="nm">${esc(r.name)}</div><div class="kd">${esc(r.sub)}</div></td><td class="r tn nw">${r.lo === r.hi ? eur(r.lo) : `${eur(r.lo)} bis<br>${eur(r.hi)}`}</td></tr>`).join("")}</tbody></table></div>
      ${lst.length > 15 ? `<button class="lnk" data-more="ppl">${S.more.ppl ? "weniger" : `mehr zeigen (${nf(Math.min(300, lst.length))})`}</button>` : ""}</div></div>`;
  }
  // Wolken zeichnen (Canvas, nach dem Einfügen der Seite)
  function drawClouds() {
    const cv = $("#ppc"), D = S._pp; if (!cv || !D) return;
    const z = +cv.dataset.z || 1, wrap = cv.parentElement, dpr = window.devicePixelRatio || 1, nc = D.cols.length;
    const L = 46, B = 34, T = 8, H = Math.round((innerWidth < 700 ? 300 : 380) * (0.75 + z * 0.25)), cw = Math.max(nc > 12 ? 34 : 90, (wrap.clientWidth - L - 4) / nc) * z, W = Math.round(L + nc * cw + 4);
    cv.width = W * dpr; cv.height = (T + H + B) * dpr; cv.style.width = W + "px"; cv.style.height = T + H + B + "px";
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const all = D.vals.flatMap((l) => l.map((x) => x.v)); if (!all.length) return;
    const lo = Math.log10(Math.max(0.1, qn(all, 0.002))), hi = Math.log10(qn(all, 0.998)), y = (v) => T + (1 - (Math.min(hi, Math.max(lo, Math.log10(v))) - lo) / (hi - lo || 1)) * H;
    const css = getComputedStyle(document.documentElement), ink2 = css.getPropertyValue("--ink2").trim() || "#3f4246", rule = css.getPropertyValue("--rule").trim() || "#e3e4e6", ink = css.getPropertyValue("--ink").trim() || "#101112";
    g.font = "11px system-ui, sans-serif"; g.textAlign = "right"; g.fillStyle = ink2; g.strokeStyle = rule; g.lineWidth = 1;
    for (const t of [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) { const yy = y(t); if (Math.log10(t) < lo || Math.log10(t) > hi) continue; g.beginPath(); g.moveTo(L, yy + 0.5); g.lineTo(W - 4, yy + 0.5); g.stroke(); g.fillText(`${t >= 1000 ? `${t / 1000} Tsd.` : String(t).replace(".", ",")} €`, L - 4, yy + 4); }
    const r0 = 1.5, nb = Math.round(H / 3.2), pos = new Map(); D.hit = [];
    const B2 = D.vals.map((l) => { const bins = new Map(); for (const p of l) { const b = Math.round((y(p.v) - T) / H * nb); if (!bins.has(b)) bins.set(b, []); bins.get(b).push(p); } return bins; });
    const maxN = Math.max(1, ...B2.flatMap((bins) => [...bins.values()].map((x) => x.length)));     // Breite der Wolke = Zahl der Produkte, für alle Wolken gleich skaliert
    D.vals.forEach((l, k) => {
      const cx = L + k * cw + cw / 2, col = REG_COL[D.cols[k].r], bins = B2[k];
      const sq = l.map((p) => p.v).sort((a, b) => a - b), qq = (p) => sq[Math.floor((sq.length - 1) * p)];
      if (sq.length) { g.fillStyle = "rgba(127,127,127,.12)"; g.fillRect(cx - cw / 2 + 2, y(qq(0.75)), cw - 4, y(qq(0.25)) - y(qq(0.75))); }
      g.fillStyle = col; g.globalAlpha = 0.75;
      for (const [b, ps] of bins) { const yy = T + (b / nb) * H, n = ps.length, wid = (cw - 6) * n / maxN, step = n > 1 ? Math.min(r0 * 2.3, wid / (n - 1)) : 0;
        ps.forEach((p, j) => { const xx = cx + (j - (n - 1) / 2) * step; g.fillRect(xx - r0, yy - r0, r0 * 2, r0 * 2); D.hit.push([xx, yy, p.id, k]); if (p.id === D.sel) pos.set(k, [xx, yy]); }); }
      g.globalAlpha = 1;
      if (sq.length) { const m = qq(0.5); g.fillStyle = ink; g.fillRect(cx - cw * 0.38, y(m) - 1, cw * 0.76, 2); }
      g.textAlign = "center"; g.fillStyle = col; g.font = "600 11px system-ui, sans-serif";
      const lab = D.cols[k].l, fit = (t) => { let u = t; while (u.length > 3 && g.measureText(u).width > cw - 4) u = u.slice(0, -1); return u === t ? t : u + "."; }; g.fillText(fit(lab), cx, T + H + 14); g.fillStyle = ink2; g.font = "10px system-ui, sans-serif"; g.fillText(nf(l.length), cx, T + H + 27);
    });
    if (D.sel) { g.strokeStyle = ink; g.lineWidth = 1.6; for (const [, [xx, yy]] of pos) { g.beginPath(); g.arc(xx, yy, 5, 0, 7); g.stroke(); } }
    cv.onclick = (e) => { const rc = cv.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top; let best = null, bd = 64;
      for (const h of D.hit) { const d = (h[0] - mx) ** 2 + (h[1] - my) ** 2; if (d < bd) { bd = d; best = h; } }
      if (best) { S.ppSel = best[2]; rerender(); } };
  }
  /* ================= Produktwolke und Länderprofile =================
     Ein Produkt = gleicher Name und gleicher IKEA-Produktbereich, alle Farben, Größen und Länder zusammen (sprachunabhängig, deshalb über Länder vergleichbar). */
  const WCOL = { teu: "#c8102e", gue: "#257de0", nein: "#f2a600", norm: "#a9adb2" };
  function wbase() {
    if (memo.has("wbase")) return memo.get("wbase");
    const I = S.intl, m = new Map(), deN = deProd().deNames, ccs_ = ["de", ...I.countries.map((c) => c.cc)];
    const get = (nm, pa) => { const k = nameKey(nm) + "|" + (pa || ""); if (!m.has(k)) m.set(k, { k, ids: [], pr: {}, w: new Set(), r: [], o: [] }); return m.get(k); };
    I.ids.forEach((id, i) => { if (id[0] === "s") return; const a = S.kat.byId.get(id), de = a && !a.stub, x = I.x[id]; if (!de && !x) return;
      const p = get(de ? a.name : x[0], de ? a.pa || x?.[7] : x[7]); p.ids.push(id); p.h ||= hfbAt(i) || a?.hfb || x?.[6] || ""; const v = [];
      for (const c of I.countries) { if ((I.p[c.cc] || [])[i] == null) continue; p.w.add(c.cc); const e = eurAt(c, i); if (e != null) { v.push(e); (p.pr[c.cc] ||= []).push(e); } }
      if (de && !a.gone && a.type !== "SPR") { p.w.add("de"); if (a.price) (p.pr.de ||= []).push(a.price); p.a ||= a; if (a.price && v.length >= 20) { const md = qn(v, 0.5); p.r.push(a.price / md); p.o.push([a.price / md, a, md]); } } });
    for (const a of S.kat.items) if (!a.stub && !a.gone && a.type !== "SPR" && !I.pos.has(a.id)) { const p = get(a.name, a.pa); p.ids.push(a.id); p.h ||= a.hfb || ""; p.w.add("de"); p.a ||= a; if (a.price) (p.pr.de ||= []).push(a.price); }
    const l = [];
    for (const p of m.values()) { if (!p.w.size) continue; for (const c of Object.keys(p.pr)) p.pr[c] = qn(p.pr[c], 0.5);
      p.n = p.w.size; p.y = p.pr.de ?? qn(Object.values(p.pr), 0.5); p.ra = p.r.length ? qn(p.r, 0.5) : null;
      p.nein = !p.w.has("de") && p.ids.every((id) => { const c = clsOf(id); return (c === "serie" || c === "einzel") && !deMk(id); });
      p.st = p.ra != null && p.ra >= 1.15 ? "teu" : p.ra != null && p.ra <= 0.85 ? "gue" : p.nein ? "nein" : "norm";
      if (p.o.length) { p.o.sort((x, y) => Math.abs(x[0] - p.ra) - Math.abs(y[0] - p.ra)); [, p.a, p.md] = p.o[0]; p.da = p.a.price; }       // Beispielartikel nah an der mittleren Abweichung
      p.id = p.a ? p.a.id : p.ids[0]; const x = I.x[p.id]; p.name = p.a ? p.a.name : latin(x?.[0]); p.kind = p.a ? p.a.kind : x?.[8] || latin(x?.[1]) || hfbLbl(p.h); p.img = p.a ? p.a.thumb : x?.[2] || "";
      p.go = p.a ? `#/artikel?id=${encodeURIComponent(p.id)}` : `#/ausland?id=${encodeURIComponent(p.id)}`; delete p.r; delete p.o; l.push(p); }
    const R = { l, n: ccs_.length, ccs: ccs_ }; memo.set("wbase", R); return R;
  }
  const wImg = (p, s) => (!p.img ? "" : p.a ? (s === "xs" ? p.img : bigT(p.img)) : `${p.img}?f=${s}`);
  const IN = { us: "den USA", ch: "der Schweiz", sk: "der Slowakei", nl: "den Niederlanden", ae: "den Emiraten", ph: "den Philippinen" }, inC = (c) => IN[c] || cnD(c);
  const wWo = (p) => { const w = [...p.w]; return p.n === wbase().n ? "in allen Ländern" : p.n === 1 ? `nur in ${inC(w[0])}` : p.n <= 3 ? w.map(cnD).join(", ") : `in ${p.n} Ländern`; };
  const wFact = (p) => (p.ra != null && p.st !== "norm" ? `anderswo meist ${eur(p.md)}` : esc(wWo(p)));
  const WG = [["", "Alle"], ["teu", "Hier teurer"], ["gue", "Hier günstiger"], ["nein", "Gibt es hier nicht"], ["ein", "Nur in einem Land"], ["alle", "Überall"]];
  const inWG = (p, g) => (g === "ein" ? p.n === 1 : g === "alle" ? p.n === wbase().n : !g || p.st === g);
  const wSort = { "": (a, b) => Math.abs(Math.log(b.ra || 1)) - Math.abs(Math.log(a.ra || 1)), teu: (a, b) => b.ra - a.ra, gue: (a, b) => a.ra - b.ra, nein: (a, b) => b.n - a.n || (b.y || 0) - (a.y || 0), ein: (a, b) => (b.y || 0) - (a.y || 0), alle: (a, b) => (b.y || 0) - (a.y || 0) };
  const BANDS = () => { const n = wbase().n; return [[1, 1, "1 Land"], [2, 5, "2–5"], [6, 15, "6–15"], [16, 30, "16–30"], [31, n - 1, `31–${n - 1}`], [n, n, `alle ${n}`]]; };
  function wolke() {
    if (!S.intl) return noIntl;
    const B = wbase(), G = S.woG || "", H = S.woH || "", X = H ? "land" : S.woX || "land", l0 = B.l.filter((p) => p.y && (!H || p.h === H)), hit = l0.filter((p) => inWG(p, G)).sort(wSort[G]);
    const cols = X === "land" ? BANDS().map(([a, b, l]) => ({ l, has: (p) => p.n >= a && p.n <= b })) : ovCats().filter((h) => !H || h === H).map((h) => ({ l: hfbLbl(h), has: (p) => p.h === h }));
    const sel = S.woSel ? B.l.find((p) => p.k === S.woSel) : null; S._wo = { cols, l: l0, G, sel, top: hit };
    const chip = ([v, l]) => `<button data-set="woG|${v}" aria-pressed="${G === v}">${WCOL[v] ? `<i class="wd" style="background:${WCOL[v]}"></i>` : ""}${l} <small>${nf(l0.filter((p) => inWG(p, v)).length)}</small></button>`;
    const cat = `<div class="chips1 ovc wcat" role="group" aria-label="Kategorie"><button data-set="woH|" aria-pressed="${!H}">Alle Kategorien</button>${ovCats().map((h) => `<button data-set="woH|${esc(h)}" aria-pressed="${H === h}">${esc(hfbLbl(h))}</button>`).join("")}</div>`;
    const note = { "": "Rot kostet hier mindestens 15 % mehr als im Mittel der anderen Länder, Blau mindestens 15 % weniger. Gelb gibt es hier nicht: Der Name fehlt im deutschen Sortiment. Grau ist unauffällig oder nicht vergleichbar.", teu: "Mindestens 15 % teurer als im Mittel der anderen Länder, größter Abstand zuerst.", gue: "Mindestens 15 % günstiger als im Mittel der anderen Länder, größter Abstand zuerst.", nein: "Der Name kommt im deutschen Sortiment nicht vor. Am weitesten verbreitete zuerst.", ein: "Nur ein einziges Land führt diese Produkte.", alle: `In allen ${B.n} Ländern erhältlich.` }[G];
    const part = hit.slice(0, S.more.wo ? S.shown : 24), mehr = (n, k) => (!S.more[k] && n > 24 ? `<p><button class="btn" data-more="${k}">weitere zeigen (${nf(n - 24)} übrig)</button></p>` : moreBtn(n));
    return `<div class="ov wo"><div class="ovr"><div class="chips1 ovk" role="group" aria-label="Auswahl">${WG.map(chip).join("")}</div>${cat}
      <div class="ovt">${H ? `<b>${esc(hfbLbl(H))}</b>` : segB("data-set", "woX|" + X, [["woX|land", "Nach Verbreitung"], ["woX|kat", "Nach Kategorie"]])}<span class="kd">Ein Punkt = ein Produkt, Höhe = ungefährer Preis, antippen zeigt es</span></div>
      <div class="wow"><canvas id="woc" role="img" aria-label="Alle Produkte nach Preis und ${X === "land" ? "Zahl der Länder" : "Kategorie"}"></canvas><div id="wot" hidden></div></div>
      ${sel ? wSel(sel) : ""}<p class="kd">${note} Preise in Euro, Steuern je Land verschieden.</p></div></div>
      <div class="imgs ovi">${part.map((p) => ovTile({ go: p.go, no: p.id.replace(/^s/, ""), name: p.name, kind: p.kind, img: wImg(p, "s"), price: p.da ?? p.y, fact: wFact(p) })).join("")}</div>${hit.length ? mehr(hit.length, "wo") : `<div class="empty">Dazu gibt es gerade nichts. Entferne eine Auswahl.</div>`}`;
  }
  function wSel(p) {
    const e = Object.entries(p.pr).sort((a, b) => a[1] - b[1]), f = ([c, v]) => `<button class="lnk" ${c === "de" ? "" : `data-go="#/analyse?b=profil&cc=${c}"`}>${esc(cnD(c))}</button> ${eur(v)}`;
    return `<div class="wsel"><div data-go="${esc(p.go)}">${img(wImg(p, "s"))}</div><div><button class="lnk x" data-set="woSel|">schließen</button><h3 data-go="${esc(p.go)}">${esc(p.name)} <span>${esc(p.kind)}</span></h3><p>${p.da ? `Hier <b>${eur(p.da)}</b>, anderswo meist ${eur(p.md)}` : p.pr.de ? `Hier <b>${eur(p.pr.de)}</b>` : p.nein ? "Gibt es in Deutschland nicht" : "Vergleich mit Deutschland offen"}, ${esc(wWo(p))}.</p>${e.length > 1 ? `<p class="kd">Am günstigsten: ${f(e[0])}. Am teuersten: ${f(e[e.length - 1])}. Mittlerer Preis aller Farben und Größen.</p>` : ""}<button class="btn" data-go="${esc(p.go)}">Produkt ansehen</button></div></div>`;
  }
  // Wolke zeichnen: Punkte weichen seitlich aus, bis sie sich nicht mehr überdecken; Namen stehen direkt an den auffälligsten Punkten
  function drawWolke() {
    const cv = $("#woc"), D = S._wo; if (!cv || !D) return; const wrap = cv.parentElement, mob = innerWidth < 700, dpr = devicePixelRatio || 1, nc = D.cols.length;
    const L = mob ? 44 : 50, T = 10, B = D.cols.length > 6 ? 42 : 36, H = mob ? 400 : 520, W = Math.max(wrap.clientWidth, nc > 6 ? L + nc * 84 : 0), g = cv.getContext("2d");
    cv.width = W * dpr; cv.height = (T + H + B) * dpr; cv.style.width = W + "px"; cv.style.height = T + H + B + "px"; g.scale(dpr, dpr);
    const ys = D.l.map((p) => p.y); if (!ys.length) return; const lo = Math.log10(qn(ys, 0.002) * 0.9), hi = Math.log10(qn(ys, 0.999) * 1.1), y = (v) => T + (1 - (Math.min(hi, Math.max(lo, Math.log10(v))) - lo) / (hi - lo || 1)) * H;
    const ln = D.cols.map((c) => D.l.filter(c.has)), bin = 4, peak = ln.map((l) => { const m = new Map(); for (const p of l) { const b = Math.round(y(p.y) / bin); m.set(b, (m.get(b) || 0) + 1); } const s = [...m.values()].sort((a, b) => b - a); return s[Math.floor(s.length * 0.03)] || 1; });
    const minW = nc > 6 ? 84 : mob ? 40 : 90, free = W - L - nc * minW, sum = peak.reduce((a, b) => a + b, 0), cw = peak.map((p) => minW + free * p / sum);
    const f = "Instrument Sans, Arial, sans-serif"; g.font = `11px ${f}`; g.textAlign = "right"; g.lineWidth = 1;
    for (const t of [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]) { if (Math.log10(t) < lo || Math.log10(t) > hi) continue; const yy = Math.round(y(t)) + 0.5; g.strokeStyle = "#ececee"; g.beginPath(); g.moveTo(L, yy); g.lineTo(W, yy); g.stroke(); g.fillStyle = "#7a7e84"; g.fillText(`${nf(t)} €`.replace("0,5", "0,50"), L - 6, yy + 4); }
    // jeder Punkt rückt auf den nächsten freien Platz: seitlich beliebig, in der Höhe höchstens um dy (Preis bleibt ablesbar)
    const lk = [W, H, S.woX, S.woH, D.l.length].join("|"), old = S._woL?.k === lk ? S._woL.m : null, keep = new Map(), rnd = (t) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0; return h; };
    const pack = (l, cx, half, k) => { if (old) return old.get(k); let r = (mob ? 2 : 3.1) * Math.min(1.8, Math.max(1, Math.sqrt(1800 / D.l.length))), res = [], bad = 1e9; const all = l.slice().sort((p, q) => rnd(p.k) - rnd(q.k));
      for (; r >= 1.1; r *= 0.88) { const dy = mob ? 8 : 10, st = r * 1.05, c = []; for (let i = -Math.floor(half / st); i <= half / st; i++) for (let j = -Math.floor(dy / st); j <= dy / st; j++) c.push([i * st, j * st, (i * st) ** 2 + (j * st * 3.2) ** 2]); c.sort((p, q) => p[2] - q[2]);
        const cell = r * 2.1, G = new Map(), out = []; let miss = 0; const min = (r * 2.1) ** 2;
        for (const p of all) { const y0 = y(p.y); let hit = null; for (const [dx, d2] of c) { const x = cx + dx, yy = y0 + d2, a = Math.floor(x / cell), b = Math.floor(yy / cell); let ok = true; for (let u = a - 1; ok && u <= a + 1; u++) for (let v = b - 1; ok && v <= b + 1; v++) for (const o of G.get(u * 1e4 + v) || []) if ((o[0] - x) ** 2 + (o[1] - yy) ** 2 < min) { ok = false; break; } if (ok) { hit = [x, yy, p, r]; break; } }
          if (!hit) { miss++; hit = [cx + ((rnd(p.k) % 1000) / 500 - 1) * half, y0, p, r]; } const kk = Math.floor(hit[0] / cell) * 1e4 + Math.floor(hit[1] / cell); (G.get(kk) || G.set(kk, []).get(kk)).push(hit); out.push(hit); if (miss > l.length * 0.02 && r > 1.3) break; }
        if (out.length === l.length) { res = out; if (miss <= l.length * 0.02) break; } }
      keep.set(k, res); return res; };
    const pts = []; let x0 = L;
    ln.forEach((l, k) => { const cx = x0 + cw[k] / 2, half = cw[k] / 2 - 5;
      pts.push(...pack(l, cx, half, k));
      g.fillStyle = "#101112"; g.textAlign = "center"; g.font = `600 ${nc > 6 ? 10.5 : mob ? 11 : 13}px ${f}`; const words = D.cols[k].l.replace("Schlafzimmermöbel", nc > 6 ? "Schlafzimmer" : "Schlafzimmermöbel").replace("Beleuchtung & Heimelektronik", nc > 6 ? "Licht & Elektronik" : "Beleuchtung & Heimelektronik").replace(/-(?=[A-ZÄÖÜ])/g, "- ").split(" "), li = [""]; for (const w of words) { const t = (li[li.length - 1] + " " + w).trim(); if (li[li.length - 1] && g.measureText(t).width > cw[k] - 4) li.push(w); else li[li.length - 1] = t; } li.slice(0, 2).forEach((t, j) => g.fillText(t.replace("- ", "-"), cx, T + H + 15 + j * 12));
      g.fillStyle = "#7a7e84"; g.font = `11px ${f}`; g.fillText(nf(l.length), cx, T + H + 15 + Math.min(2, li.length) * 12); x0 += cw[k]; });
    if (!old) S._woL = { k: lk, m: keep }; for (const q of pts) q.box = null;
    const on = (p) => inWG(p, D.G), colr = (p) => (D.G && !on(p) ? "#e4e5e8" : WCOL[p.st]);
    for (const pass of [0, 1]) for (const [x, yy, p, r] of pts) { const hot = on(p) && (!!D.G || p.st !== "norm"); if (hot !== !!pass) continue; g.fillStyle = colr(p); g.globalAlpha = hot ? 0.9 : 0.6; g.beginPath(); g.arc(x, yy, hot ? r : r * 0.85, 0, 7); g.fill(); } g.globalAlpha = 1;
    // Namen: je Auswahl die auffälligsten, ohne Überlappung
    const at = new Map(pts.map((q) => [q[2], q])), boxes = [], seen = new Set(), cand = D.G ? D.top : ["teu", "gue", "nein"].flatMap((s) => D.l.filter((p) => p.st === s).sort(wSort[s]).map((p, i) => [i, p])).sort((a, b) => a[0] - b[0]).map((q) => q[1]), max = mob ? 10 : 30; g.font = `600 ${mob ? 10 : 11.5}px ${f}`; g.textAlign = "left";
    const lanes = ln.map((l) => { const st = new Set(l); return cand.filter((p) => st.has(p)).slice(0, 40); }), rr = []; for (let i = 0; i < 40; i++) for (const l of lanes) if (l[i]) rr.push(l[i]);
    for (const p of [D.sel, ...rr].filter(Boolean)) { if (boxes.length >= max) break; const q = at.get(p); if (!q || seen.has(p.name)) continue; const w = g.measureText(p.name).width, x = q[0] + w + 10 > W ? q[0] - w - 4 - q[3] : q[0] + 3 + q[3], b = [x - 3, q[1] - 9, x + w + 3, q[1] + 8]; if (b[0] < L || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue; boxes.push([...b]); seen.add(p.name); g.lineWidth = 3.5; g.lineJoin = "round"; g.strokeStyle = "rgba(255,255,255,.92)"; g.strokeText(p.name, x, q[1] + 4); g.fillStyle = "#101112"; g.fillText(p.name, x, q[1] + 4); g.fillStyle = colr(p); g.beginPath(); g.arc(q[0], q[1], q[3] * 1.2, 0, 7); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 1; g.stroke(); q.box = b; }
    if (D.sel && at.get(D.sel)) { const q = at.get(D.sel); g.strokeStyle = "#101112"; g.lineWidth = 2; g.beginPath(); g.arc(q[0], q[1], 7, 0, 7); g.stroke(); }
    const near = (e) => { const rc = cv.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top; let best = null, bd = mob ? 500 : 150; for (const q of pts) { if (q.box && mx > q.box[0] && mx < q.box[2] && my > q.box[1] && my < q.box[3]) return q; const d = (q[0] - mx) ** 2 + (q[1] - my) ** 2 + (D.G && !on(q[2]) ? 120 : 0); if (d < bd) { bd = d; best = q; } } return best; };
    const tip = $("#wot"); cv.onmousemove = (e) => { const q = near(e); if (!q) { tip.hidden = true; return; } const p = q[2]; if (tip.dataset.k !== p.k) { tip.dataset.k = p.k; tip.innerHTML = `${img(wImg(p, "xs"))}<div><b>${esc(p.name)}</b><br>${esc(p.kind)}<br><b>${eur(p.da ?? p.y)}</b> <span class="kd">${wFact(p)}</span></div>`; } tip.hidden = false; tip.style.left = Math.min(q[0] + 12, wrap.scrollLeft + wrap.clientWidth - 250) + "px"; tip.style.top = (q[1] > 330 ? q[1] - 92 : q[1] + 14) + "px"; };
    cv.onmouseleave = () => { tip.hidden = true; }; cv.onclick = (e) => { const q = near(e); if (q) { S.woSel = q[2].k; const sl = wrap.scrollLeft; rerender(); const w2 = $("#woc")?.parentElement; if (w2) w2.scrollLeft = sl; } };
  }

  /* Länderprofile: Preisspanne, Schwerpunkte, eigene Produkte, ähnlichste Länder */
  function lprof() {
    if (memo.has("lprof")) return memo.get("lprof"); const B = wbase(), cats = ovCats(), P = {}, dep = new Map();
    S.intl.ids.forEach((id, i) => { if (id[0] === "s") return; const v = S.intl.countries.map((c) => eurAt(c, i)).filter((x) => x != null), a = S.kat.byId.get(id); if (a && !a.stub && !a.gone && a.price) v.push(a.price); if (v.length >= 20) dep.set(i, qn(v, 0.5)); });
    for (const cc of B.ccs) { const l = B.l.filter((p) => p.w.has(cc)), v = l.map((p) => p.pr[cc]).filter(Boolean), c = S.intl.countries.find((x) => x.cc === cc), r = []; for (const [i, m] of dep) { let e; if (c) e = eurAt(c, i); else { const a = S.kat.byId.get(S.intl.ids[i]); e = a && !a.stub && !a.gone ? a.price : null; } if (e) r.push(e / m); }
      P[cc] = { cc, l: new Set(l), n: l.length, q: [0.1, 0.25, 0.5, 0.75, 0.9].map((q) => qn(v, q)), lv: r.length >= 300 ? qn(r, 0.5) : null, sh: Object.fromEntries(cats.map((h) => [h, l.filter((p) => p.h === h).length / (l.length || 1)])), own: l.filter((p) => p.n === 1).length }; }
    const med = Object.fromEntries(cats.map((h) => [h, qn(B.ccs.map((c) => P[c].sh[h]), 0.5)]));
    for (const cc of B.ccs) P[cc].foc = cats.map((h) => [h, P[cc].sh[h] - med[h]]).sort((a, b) => b[1] - a[1]);
    const sim = (cc) => B.ccs.filter((c) => c !== cc).map((c) => { let n = 0; for (const p of P[cc].l) if (P[c].l.has(p)) n++; return [c, n / (P[cc].n + P[c].n - n)]; }).sort((a, b) => b[1] - a[1]);
    const R = { P, med, cats, sim, ccs: B.ccs }; memo.set("lprof", R); return R;
  }
  const spanBar = (q, lo, hi, de) => { const x = (v) => ((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) * 100).toFixed(1); return `<span class="spb"><i style="left:${x(q[0])}%;width:${x(q[4]) - x(q[0])}%"></i><i class="m" style="left:${x(q[1])}%;width:${x(q[3]) - x(q[1])}%"></i><b style="left:${x(q[2])}%"></b>${de ? `<u style="left:${x(de)}%"></u>` : ""}</span>`; };
  const pp = (v) => `${v >= 0 ? "+" : "−"}${(Math.abs(v) * 100).toFixed(1).replace(".", ",")}`;
  function profil(cc) {
    if (!S.intl) return noIntl; const F = lprof(), all = F.ccs.map((c) => F.P[c]).filter((r) => r.q[2]), lo = Math.min(...all.map((r) => r.q[0])) * 0.9, hi = Math.max(...all.map((r) => r.q[4])) * 1.08, de = F.P.de.q[2], so = S.prS || "med";
    const lvT = (r) => (r.lv == null ? "–" : r.lv >= 1.03 ? `<span class="up">${Math.round((r.lv - 1) * 100)} % teurer</span>` : r.lv <= 0.97 ? `<span class="dn">${Math.round((1 - r.lv) * 100)} % günstiger</span>` : "im Mittel");
    if (!cc || !F.P[cc]) { const key = { med: (r) => r.q[2], lv: (r) => r.lv || 0, n: (r) => r.n, own: (r) => r.own }[so], l = all.slice().sort((a, b) => key(b) - key(a));
      return `<div class="ov wo"><div class="ovr"><div class="ovt">${segB("data-set", "prS|" + so, [["prS|med", "Preis"], ["prS|lv", "Preisniveau"], ["prS|n", "Produktzahl"], ["prS|own", "Eigene Produkte"]])}</div>
        <p class="kd">Balken: mittlere 80 % der Produkte, kräftig die mittlere Hälfte. Schwarz ist der mittlere Preis, die dünne Linie Deutschland (${eur(de)}). Preisniveau vergleicht nur gleiche Artikel mit dem Mittel aller Länder.</p></div></div>
        <div class="prl">${(innerWidth < 700 && !S.more.prl ? l.slice(0, 12) : l).map((r) => `<a href="#/analyse?b=profil&cc=${r.cc}" data-go="#/analyse?b=profil&cc=${r.cc}" class="${r.cc === "de" ? "de" : ""}"><span class="a"><span class="flg">${flag(r.cc)}</span> ${esc(cnD(r.cc))}</span>${spanBar(r.q, lo, hi, de)}<span class="v tn">${so === "n" ? nf(r.n) : so === "own" ? nf(r.own) : so === "lv" ? lvT(r) : eur(r.q[2])}</span><span class="c">${r.foc.filter((f) => f[1] >= 0.004).slice(0, 2).map((f) => esc(hfbLbl(f[0]))).join(", ") || "nah am Mittel"}</span></a>`).join("")}</div>${innerWidth < 700 ? `<p><button class="lnk" data-more="prl">${S.more.prl ? "weniger" : `alle ${l.length} Länder zeigen`}</button></p>` : ""}`; }
    const r = F.P[cc], d = F.P.de, mx = Math.max(...r.foc.map((f) => Math.abs(f[1])), 0.01), own = [...r.l].filter((p) => p.n === 1).sort((a, b) => (b.y || 0) - (a.y || 0)), sm = F.sim(cc), u5 = (c) => { const v = [...F.P[c].l].map((p) => p.pr[c]).filter(Boolean); return Math.round(v.filter((x) => x < 5).length / v.length * 100); };
    const row = (c) => `<div class="prr"><span class="a"><span class="flg">${flag(c)}</span> ${esc(cnD(c))}</span>${spanBar(F.P[c].q, lo, hi)}<span class="v tn">${eur(F.P[c].q[2])}</span></div>`;
    return `<button class="lnk" data-go="#/analyse?b=profil">← alle Länder</button><h2 class="ovh"><span class="flg">${flag(cc)}</span> ${esc(cnD(cc))} <small>${nf(r.n)} Produkte</small></h2>
      <p class="prs">Ein Produkt kostet im Mittel <b>${eur(r.q[2])}</b>, ${u5(cc)} % kosten unter 5 €${cc === "de" ? "" : ` (Deutschland ${eur(de)} und ${u5("de")} %)`}. Preisniveau bei gleichen Artikeln: <b>${lvT(r)}</b>${/Mittel/.test(lvT(r)) ? "" : " als das Mittel aller Länder"}.</p>
      <div class="cols2"><div class="sec"><div class="h"><h2>Preisspanne</h2></div>${row(cc)}${cc === "de" ? "" : row("de")}<p class="kd">Von ${eur(r.q[0])} bis ${eur(r.q[4])} reichen die mittleren 80 %.</p>
        <div class="h" style="margin-top:22px"><h2>Ähnlichstes Sortiment</h2></div><p class="prn">${sm.slice(0, 5).map(([c, v]) => `<button data-go="#/analyse?b=profil&cc=${c}">${flag(c)} ${esc(cnD(c))} <small>${Math.round(v * 100)} % gemeinsam</small></button>`).join("")}</p>${cc === "de" ? "" : `<button class="lnk" data-go="#/sortiment?land=${cc}">Ganzes Sortiment ansehen</button>`}</div>
      <div class="sec"><div class="h"><h2>Schwerpunkte</h2><span class="kd">Anteil am Sortiment, Abstand zum Mittel aller Länder in Prozentpunkten</span></div><div class="foc">${r.foc.map(([h, v]) => `<div><span>${esc(hfbLbl(h))}</span><span class="b"><i class="${v >= 0 ? "p" : "n"}" style="width:${(Math.abs(v) / mx * 50).toFixed(1)}%"></i></span><span class="tn">${(r.sh[h] * 100).toFixed(1).replace(".", ",")} % <small>${pp(v)}</small></span></div>`).join("")}</div></div></div>
      ${own.length ? `<div class="sec"><div class="h"><h2>${cc === "de" ? "Nur in Deutschland" : "Nur dort"}</h2><span class="kd">${nf(own.length)} ${own.length === 1 ? "Produkt" : "Produkte"}</span></div><div class="imgs ovi">${own.slice(0, S.more.prown ? S.shown : 24).map((p) => ovTile({ go: p.go, no: p.id.replace(/^s/, ""), name: p.name, kind: p.kind, img: wImg(p, "s"), price: p.y, fact: esc(hfbLbl(p.h)) })).join("")}</div>${!S.more.prown && own.length > 24 ? `<p><button class="btn" data-more="prown">weitere zeigen (${nf(own.length - 24)} übrig)</button></p>` : moreBtn(own.length)}</div>` : ""}`;
  }
  // Analyse „Kaufkraft“: Preisniveau zum Wechselkurs und im Verhältnis zum Einkommen; IKEA-Index mit festem Warenkorb
  // Warenkorb: Klassiker mit derselben Artikelnummer in (fast) allen Ländern
  const KORB = ["20275814", "30449908", "20611108", "40399314", "20540663", "50531252", "40400478", "50413526", "80316067", "00600870"];
  function kaufkraft() {
    const I = S.intl; if (!I) return noIntl;
    const W = I.wb || {}, wde = W.de, H = S.kkH || "", inc = (w) => (w?.gdp && w?.ppp ? w.gdp * w.ppp : null);   // BIP je Einwohner in Landeswährung
    const rate = (c) => (c.cur === "EUR" ? 1 : I.rates?.[c.cur] || null);
    const rows = I.countries.map((c) => { const col = I.p[c.cc] || [], rs = [];
      I.ids.forEach((id, i) => { if (col[i] == null || id[0] === "s") return; if (H && hfbAt(i) !== H) return; const a = S.kat.byId.get(id); if (!a || a.stub || a.gone) return; const e = toEur(c, col[i]); if (cmpOk(e, a.price)) rs.push(e / a.price); });
      const Lv = rs.length >= 30 ? qn(rs, 0.5) : null, w = W[c.cc], A = Lv != null && rate(c) && inc(w) && inc(wde) ? Lv * rate(c) * inc(wde) / inc(w) : null;
      return { c, land: CN(c.cc), L: Lv, A, n: rs.length, gdp: w?.gdp ?? null }; });
    rows.push({ c: { cc: "de", cur: "EUR" }, land: "Deutschland", L: 1, A: inc(wde) ? 1 : null, n: null, gdp: wde?.gdp ?? null, de: true });
    const hasA = rows.some((r) => r.A != null && !r.de), sorted = rows.filter((r) => r.L != null).sort((x, y) => (hasA ? (y.A ?? -1) - (x.A ?? -1) : y.L - x.L));
    const vals = sorted.flatMap((r) => [r.L, r.A]).filter((v) => v != null), lo = Math.log(Math.min(...vals, 0.9)), hi = Math.log(Math.max(...vals, 1.1)), xp = (v) => ((Math.log(v) - lo) / (hi - lo || 1) * 100).toFixed(1);
    const yr = Object.values(W).map((w) => w.gdp_y).filter(Boolean).sort().pop() || "";
    const db = `<div class="dbl">${sorted.map((r) => `<div class="dbr${r.de ? " de" : ""}" ${r.de ? "" : `data-go="#/land?cc=${r.c.cc}"`}><span class="dl">${esc(r.land)}</span><span class="dt"><i class="d1" style="left:${xp(1)}%"></i>${r.A != null ? `<i class="dln" style="left:${Math.min(xp(r.L), xp(r.A))}%;width:${Math.abs(xp(r.A) - xp(r.L))}%"></i><i class="dA ${r.A > 1.03 ? "up" : r.A < 0.97 ? "dn" : ""}" style="left:${xp(r.A)}%"></i>` : ""}<i class="dL" style="left:${xp(r.L)}%"></i></span><span class="dv tn">${Math.round(r.L * 100)}${r.A != null ? ` · <b class="${r.A > 1.03 ? "up" : r.A < 0.97 ? "dn" : ""}">${nf(Math.round(r.A * 100))}</b>` : ""}</span></div>`).join("")}</div>`;
    // IKEA-Index: fester Warenkorb, nur Artikel, die im Land mit plausiblem Preis gelistet sind
    const korb = KORB.map((id) => S.kat.byId.get(id)).filter((a) => a && !a.stub && !a.gone);
    const noRate = I.countries.filter((c) => !rate(c)), kRows = I.countries.filter((c) => rate(c)).map((c) => { const col = I.p[c.cc] || []; let sLoc = 0, sE = 0, lg = 0, n = 0;
      for (const a of korb) { const i = I.pos.get(a.id); if (i == null || col[i] == null) continue; const e = toEur(c, col[i]); if (!cmpOk(e, a.price)) continue; sLoc += col[i]; sE += e; lg += Math.log(e / a.price); n++; }
      const full = n === korb.length, w = W[c.cc], idx = n ? Math.exp(lg / n) * 100 : null;
      return { c, land: CN(c.cc), n, loc: full && c.cur !== "EUR" ? sLoc : null, e: full ? sE : null, idx, impl: idx != null && c.cur !== "EUR" ? idx / 100 * rate(c) : null, act: c.cur !== "EUR" ? rate(c) : null, tage: full && inc(w) ? sLoc / inc(w) * 365 : null }; });
    const deSum = korb.reduce((s, a) => s + a.price, 0);
    kRows.push({ c: { cc: "de", cur: "EUR" }, land: "Deutschland", n: korb.length, loc: null, e: deSum, idx: 100, impl: null, act: null, tage: inc(wde) ? deSum / inc(wde) * 365 : null, de: true });
    const fk = (v) => (v == null ? "–" : v >= 100 ? nf(Math.round(v)) : String(Math.round(v * 100) / 100).replace(".", ","));
    return `<div class="exk"><p class="sub" style="font-size:14px;color:var(--ink2);max-width:80ch">Grau: Preisniveau zum Wechselkurs – was dieselben Artikel (gleiche Artikelnummer) umgerechnet in Euro kosten, Deutschland = 100. Farbig: dasselbe im Verhältnis zum Einkommen – geteilt durch das BIP je Einwohner in Landeswährung (Weltbank: BIP je Kopf in Kaufkraftparitäten × Umrechnungsfaktor${yr ? `, Jahr ${esc(yr)}` : ""}). 300 heißt: Gemessen am Einkommen kostet IKEA dort dreimal so viel wie in Deutschland. Je Land ab 30 plausiblen Vergleichen.</p>
      ${catChips("kkH", H, countBy(I.ids.map((id, i) => i).filter((i) => I.ids[i][0] !== "s" && S.kat.byId.get(I.ids[i]) && !S.kat.byId.get(I.ids[i]).gone), hfbAt))}
      <div class="sec"><div class="h"><h2>Preisniveau und Kaufkraft${H ? `: ${esc(hfbLbl(H))}` : ""}</h2><span class="kd">${hasA ? "sortiert nach Kaufkraft, teuerste zuerst · Land antippen öffnet es" : "Kaufkraftdaten erscheinen nach dem nächsten Länder-Lauf"}</span></div>
      <p class="kd mnote"><span><i class="rdot" style="background:#a9adb3"></i>zum Wechselkurs</span>${hasA ? `<span><i class="rdot" style="background:#c8323c"></i>im Verhältnis zum Einkommen teurer</span><span><i class="rdot" style="background:#2f8a4e"></i>günstiger</span>` : ""}<span>senkrechte Linie = Deutschland (100), Achse logarithmisch</span></p>${db}</div>
      <div class="sec"><div class="h"><h2>IKEA-Index</h2><span class="kd">wie der Big-Mac-Index: derselbe Warenkorb aus ${korb.length} Klassikern in jedem Land</span></div>
      <p class="kd" style="max-width:80ch">„Kurs laut Index“: bei diesem Wechselkurs kostete der Warenkorb dort genau so viel wie in Deutschland; liegt er über dem EZB-Kurs, ist der Warenkorb dort teurer. „Tage“ = wie viele Tage des durchschnittlichen Einkommens (BIP je Einwohner) der Warenkorb kostet. Jeder Artikel zählt gleich viel (geometrisches Mittel der Preisverhältnisse), damit das Sofa nicht alles bestimmt. Fehlt ein Artikel oder ist sein Preis nicht vergleichbar, zählt das Land nur mit den übrigen (Spalte Artikel); Summen und Tage nur bei vollständigem Warenkorb. Es gelten die aktuellen Preise, auch Aktionspreise${korb.some((a) => a.prev) ? ` (in Deutschland gerade reduziert: ${korb.filter((a) => a.prev).map((a) => esc(a.name)).join(", ")})` : ""}.</p>
      <div class="band">${korb.map((a) => cellA(a, `in ${kRows.filter((r) => !r.de && (I.p[r.c.cc] || [])[I.pos.get(a.id)] != null).length + 1} Ländern`)).join("")}</div>
      ${stab("ikidx", [{ k: "land", l: "Land", fmt: (v, r) => `${r.de ? "<b>" : ""}${esc(v)}${r.de ? "</b>" : ""}` }, { k: "n", l: "Artikel", num: 1, fmt: (v) => `${v} von ${korb.length}` , cls: "hide" }, { k: "loc", l: "in Landeswährung", num: 1, cls: "hide", fmt: (v, r) => (v == null ? "–" : local(r.c, v)) }, { k: "e", l: "in €", num: 1, fmt: (v) => (v == null ? "–" : eur(v)) }, { k: "idx", l: "DE = 100", num: 1, bar: 1, fmt: (v) => (v == null ? "–" : `<span class="${v < 97 ? "dn" : v > 103 ? "up" : ""}">${Math.round(v)}</span>`) }, { k: "impl", l: "Kurs laut Index", num: 1, cls: "hide", fmt: (v, r) => (v == null ? "–" : `1 € = ${fk(v)} ${esc(r.c.cur)}`) }, { k: "act", l: "EZB-Kurs", num: 1, cls: "hide", fmt: (v, r) => (v == null ? "–" : `${fk(v)} ${esc(r.c.cur)}`) }, { k: "tage", l: "Tage Einkommen", num: 1, fmt: (v) => (v == null ? "–" : String(Math.round(v * 10) / 10).replace(".", ",")) }], kRows, { def: "idx", lim: 50, ra: (r) => (r.de ? "" : `data-go="#/land?cc=${esc(r.c.cc)}" style="cursor:pointer"`), hl: (r) => r.de })}
      <p class="kd">${noRate.length ? `Ohne Wechselkurs noch nicht dabei: ${noRate.map((c) => esc(CN(c.cc))).join(", ")}. ` : ""}Restaurant- und Bistropreise sind noch nicht erfasst.</p></div></div>`;
  }
  const moreBtn = (n) => (n > S.shown ? `<p><button class="btn" data-showmore>${nf(Math.min(150, n - S.shown))} weitere zeigen (${nf(n - S.shown)} übrig)</button></p>` : "");

  /* ================= Seiten ================= */
  // Eigene Seite Merkliste: alle gemerkten Artikel, auch aus anderen Ländern, filterbar nach Erhältlichkeit, Land, Neuheit
  function pageMerk() {
    const I = S.intl, nos = [...FAVS()], rule = new Map(favRules().map((r) => [ZC.normArticle(r.article_numbers[0]), r]));
    const t36 = (r) => (r?.id && /^r[0-9a-z]{8,}/.test(r.id) ? parseInt(r.id.slice(1, 9), 36) || 0 : 0);
    const rows = nos.map((n) => {
      const a = S.kat.byNo.get(n) || null, id = a ? a.id : n, i = I ? I.pos.get(id) ?? I.pos.get("s" + n) : null, x = I?.x?.[id] || [];
      const ab = i != null ? I.countries.map((c) => ({ cc: c.cc, e: eurAt(c, i) })).filter((y) => (I.p[y.cc] || [])[i] != null) : [];
      const mk = deMk(id), lv = !a && i != null && clsOf(I.ids[i]) === "var", inDe = !!(a && !a.gone) || !!mk || lv, isNew = (a && a.first && day(a.first) >= dIso(30)) || Object.values(I?.fs?.[id] || {}).some((d) => d >= dIso(30)) || !!I?.nw?.[id];
      const st = inDe ? "de" : ab.length ? "ausl" : "weg", es = ab.map((y) => y.e).filter((e) => e != null);
      const price = a && !a.gone ? a.price : es.length ? Math.min(...es) : a ? a.price : null;
      return { n, a, id, x, ab, st, mk, lv, isNew, price, name: a ? a.name : latin(x[0]) || (rule.get(n)?.name || "").replace(/\s*\d{3}\.\d{3}\.\d{2}\s*$/, "").trim() || fNo(n), kind: a ? a.kind : x[8] || latin(x[1]) || "", img: a ? a.thumb : x[2] ? `${x[2]}?f=xs` : "", go: a && !a.gone ? `#/artikel?id=${encodeURIComponent(a.id)}` : (() => { const tw = !a && i != null ? deTwinItem(I.ids[i]) : null; return tw ? `#/artikel?id=${encodeURIComponent(tw.id)}` : a ? `#/artikel?id=${encodeURIComponent(a.id)}` : i != null ? `#/ausland?id=${encodeURIComponent(id)}` : `#/produkt?art=${n}`; })(), fg: (fundNow().get(n) || []).length, t: t36(rule.get(n)) };
    });
    const F = S.mkF === "alarm" ? "" : S.mkF || "", W = S.mkW || "", C = W[0] === "c" ? W.slice(2) : "", T = S.mkT || "", so = S.mkS || "neu", MK = W[0] === "m" ? W.slice(2) : "", R = S.rng;
    const inMk = (r, sid) => { const ri = R?.idx.get(r.id); return ri != null && carries({ ri }, sid) === true; };
    const okM = (r) => !MK || (MK === "mine" ? MINE().some((m) => inMk(r, m)) : inMk(r, MK));
    const okF = (r) => (F === "de" ? r.st === "de" : F === "ausl" ? r.st === "ausl" : F === "weg" ? r.st === "weg" : F === "neu" ? r.isNew : F === "fg" ? r.fg > 0 : true);
    const okC = (r) => !C || (C === "de" ? r.st === "de" : r.ab.some((y) => y.cc === C));
    const l0 = rows.filter((r) => okF(r) && okC(r) && okM(r) && flagOk(r.id, T));
    // gemerkte Namen, die es noch nirgends gibt (Alarme): eine Reihe über der Liste
    const l = so === "preis" ? l0.sort((x, y) => (x.price ?? 1e9) - (y.price ?? 1e9)) : so === "teuer" ? l0.sort((x, y) => (y.price ?? -1) - (x.price ?? -1)) : so === "name" ? l0.sort((x, y) => x.name.localeCompare(y.name, "de")) : so === "fg" ? l0.sort((x, y) => y.fg - x.fg || (x.price ?? 1e9) - (y.price ?? 1e9)) : l0.sort((x, y) => y.t - x.t);
    const ccCnt = new Map(); for (const r of rows.filter(okF)) for (const y of r.ab) ccCnt.set(y.cc, (ccCnt.get(y.cc) || 0) + 1);
    const cc1 = (r) => (C && C !== "de" ? r.ab.find((y) => y.cc === C) : null);
    const pr = (r) => { const y = cc1(r); return y?.e != null ? `${eur(y.e)} <span class="kd">in ${esc(C.toUpperCase())}</span>` : r.price != null ? `${!(r.a && !r.a.gone) && r.ab.length > 1 ? "ab " : ""}${eur(r.price)}` : "–"; };
    const pill = (key, v, cur, l, n) => `<button data-set="${key}|${esc(cur === v ? "" : v)}" aria-pressed="${cur === v}">${esc(l)} <small>${nf(n)}</small></button>`;
    const cnt = (f) => rows.filter((r) => (f === "de" || f === "ausl" || f === "weg" ? r.st === f : f === "neu" ? r.isNew : f === "fg" ? r.fg > 0 : true)).length, bs = rows.filter(okF);
    const tabs = [["", "Alle"], ["de", "In Deutschland"], ["ausl", "Nur im Ausland"], ["fg", "Fundgrube"], ["neu", "Neu"], ["weg", "Nicht mehr erhältlich"]].map(([v, l]) => [v, l, cnt(v)]).filter(([v, , n]) => !v || n || F === v);
    const tech = [["elektro", "Elektro"], ...FLAGS].map(([k, l]) => [k, l, bs.filter((r) => flagOk(r.id, k)).length]).filter(([k, , n]) => n || T === k);
    // Wo: erst die eigenen Märkte, dann Länder, dann die übrigen Märkte, in einer Reihe
    const mN = (sid) => bs.filter((r) => (sid === "mine" ? MINE().some((x) => inMk(r, x)) : inMk(r, sid))).length, mP = (sid) => [`m:${sid}`, sid === "mine" ? "Meine Märkte" : nameOf(sid), mN(sid)];
    const wo = [...(R && MINE().length ? [mP("mine"), ...MINE().filter((x) => R.byId[x]).map(mP)] : []), null, ...[...ccCnt].filter(([cc]) => cc !== "de").sort((x, y) => CN(x[0]).localeCompare(CN(y[0]), "de")).map(([cc, n]) => [`c:${cc}`, CN(cc), n]), null, ...(R ? R.st.map((x) => x.id).filter((id) => !MINE().includes(id)).sort((x, y) => nameOf(x).localeCompare(nameOf(y), "de")).map(mP) : [])].filter((x) => !x || x[2] || x[0] === W);
    const info = (r) => { const e = r.ab.map((y) => y.e).filter((v) => v != null), lo = Math.min(...e), hi = Math.max(...e);
      return r.st === "de" ? (!r.a || r.a.gone ? (r.lv ? "in DE als andere Ausführung" : `in DE nur in ${r.mk} ${r.mk === 1 ? "Markt" : "Märkten"}`) : e.length ? `Ausland ${eur(lo)}${lo === hi ? "" : ` bis ${eur(hi)}`}` : "") : r.st === "ausl" ? (r.ab.length === 1 ? `nur in ${CN(r.ab[0].cc)}` : `nicht in DE, in ${r.ab.length} Ländern`) : "nicht mehr erhältlich"; };
    const f2 = (r) => `<div class="f">${r.fg ? `<b class="dn">${nf(r.fg)} in der Fundgrube</b>` : ""}${r.fg && info(r) ? "<br>" : ""}${esc(info(r))}</div>`;
    const tile = (r) => `<div data-go="${esc(r.go)}">${favBtn(r.n, r.name)}${img(bigT(r.img))}<div class="n">${esc(r.name)}${r.isNew ? ` <span class="chip">neu</span>` : ""}</div><div class="k">${esc(r.kind)}</div><div class="p">${pr(r)}</div>${f2(r)}</div>`;
    const line = (r) => `<tr data-go="${esc(r.go)}"><td class="im">${img(r.img)}</td><td><div class="nm">${esc(r.name)} <span style="font-weight:400">${esc(r.kind)}</span>${r.isNew ? ` <span class="chip">neu</span>` : ""}</div><div class="kd">${f2(r)}</div></td><td class="r tn nw">${pr(r)}</td><td class="r">${favBtn(r.n, r.name)}</td></tr>`;
    return `<h1 class="ovh">Merkliste <small>${l.length < rows.length ? `${nf(l.length)} von ` : ""}${nf(rows.length)} Artikel</small></h1><div class="ov mk2">
      ${alarmBar()}
      <div class="chips1 ovq" role="group" aria-label="Erhältlich">${tabs.map(([v, t, n]) => `<button data-set="mkF|${v}" aria-pressed="${F === v}">${t} <small>${nf(n)}</small></button>`).join("")}</div>
      ${tech.length || wo.some(Boolean) ? `<div class="chips1" role="group" aria-label="Merkmal, Markt oder Land">${tech.map(([k, t, n]) => pill("mkT", k, T, t, n)).join("")}${tech.length && wo.some(Boolean) ? `<span class="sep"></span>` : ""}${wo.map((x, i) => (x ? pill("mkW", x[0], W, x[1], x[2]) : wo.slice(0, i).some(Boolean) && wo[i + 1] ? `<span class="sep"></span>` : "")).join("")}</div>` : ""}
      <div class="mks"><span role="group" aria-label="Sortieren">${[["neu", "Zuletzt"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["name", "Name"]].map(([v, t]) => `<button data-set="mkS|${v}" aria-pressed="${so === v}">${t}</button>`).join("")}</span>${vsw("merk")}</div>
      ${!rows.length ? `<div class="empty">Noch nichts gemerkt. Das Herz an einem Artikel merkt ihn hier.</div>` : !l.length ? `<div class="empty">Nichts passt. <button class="lnk" data-mkreset>Auswahl aufheben</button></div>` : VK("merk") ? `<div class="imgs ovi">${l.map(tile).join("")}</div>` : `<div class="tw ltab"><table class="mkl"><tbody>${l.map(line).join("")}</tbody></table></div>`}
      <p class="kd" style="margin-top:18px"><button class="lnk" data-go="#/einstellungen">Merkliste und Suchen verwalten</button></p></div>`;
  }
  /* ================= Benachrichtigungen: was Telegram gemeldet hat und was beim Ausfall des Hilfsdienstes fehlte ================= */
  const NOTE_BELL = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.4a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  // Ausfall: In dieser Zeit kannte Telegram nur Einträge, die vorher angelegt waren. Neuere erkennt man am Zeitstempel in ihrer Kennung.
  const OUTAGE = [Date.parse("2026-11-23T15:00:00Z"), Date.parse("2026-12-25T16:22:00Z")];
  const ruleTime = (r) => (/^r[0-9a-z]{11}$/.test(r.id || "") ? parseInt(r.id.slice(1, 9), 36) : 0);
  async function loadState() { if (S.state === undefined) { const d = await soft(getBin("state.bin", S.repo.meta?.updated)); if (d) S.state = d; } return S.state || null; }
  // Folgen (Designer, Serie, Kollektion): Zuordnung über das Sortiment, genau wie beim Abruf (tracker/subs.py)
  const subHit = (sub, o) => (o.article_numbers?.length ? o.article_numbers : [o.no]).some((n) => { const a = S.kat.byNo.get(ZC.normArticle(n)); return !!a && !a.stub && (sub.k === "des" ? (sub.raw || [sub.v]).includes(S.facets?.by.get(a.id)) : a.name === sub.v); });
  const noteHits = (r) => (r.sub ? FALL().filter((o) => subHit(r.sub, o) && (!(r.stores || []).length || r.stores.map(String).includes(String(o.mid)))) : ruleHits(r, FALL()));
  function noteList() {
    const k = "notes" + !!S.repo.archive; if (memo.has(k)) return memo.get(k);
    const byNo = new Map(FALL().map((o) => [String(o.offer_number), o])), told = new Set(), out = [];
    for (const m of S.state?.sent || []) {
      const h = /^<b>(?:[^\wÄÖÜ<]*)([^·<]+?) · (.*?)<\/b>/.exec(m.text), nos = [...new Set([...m.text.matchAll(/buy-from-ikea\/#\/[^/"]+\/(\d+)/g)].map((x) => x[1]))]; nos.forEach((n) => told.add(n));
      if (!h) { out.push({ ts: m.ts, kind: "", rule: "", text: m.text.replace(/<[^>]+>/g, ""), os: [] }); continue; }
      const doc = new DOMParser().parseFromString(m.text, "text/html"), prices = [...m.text.matchAll(/<b>([\d.]+,\d\d) €<\/b>/g)].map((x) => parseFloat(x[1].replace(/\./g, "").replace(",", ".")));
      out.push({ ts: m.ts, kind: h[1].trim(), rule: doc.querySelector("b").textContent.split(" · ").slice(1).join(", "), name: doc.querySelector("a")?.textContent || "", os: nos.map((n) => byNo.get(n)).filter(Boolean), price: prices.length ? Math.min(...prices) : null, many: prices.length > 1 });
    }
    const miss = new Map();
    for (const r of allRules()) { const t = ruleTime(r); if (r.notify === false || r.enabled === false || r.ui || t < OUTAGE[0] || t > OUTAGE[1]) continue;
      for (const o of noteHits(r)) { const f = Date.parse(o.first_seen); if (o.base || f < t || f > OUTAGE[1] || told.has(String(o.offer_number))) continue; const e = miss.get(o.id) || { ts: o.first_seen, kind: "Nicht gemeldet", missed: true, rules: [], os: [o], price: o.price }; e.rules.push(r.sub ? subLabel(r.sub) : r.alarm ? r.alarm.v : r.name); miss.set(o.id, e); } }
    for (const e of miss.values()) { e.rule = e.rules.join(", "); out.push(e); }
    out.sort((x, y) => String(y.ts).localeCompare(String(x.ts))); memo.set(k, out); return out;
  }
  const noteNew = () => { const last = lsGet(LS.notes, null); return last ? (S.state?.sent || []).filter((m) => m.ts > last).length : 0; };
  function pageNotes() {
    const all = noteList(), F = S.ntF || "", R = S.ntR || "", alive = (x) => x.os.some((o) => o.active), since = S.ntSince ||= lsGet(LS.notes, null) || "9999";
    const okF = (x) => (F === "da" ? alive(x) : F === "miss" ? x.missed : F === "sent" ? !x.missed : true), okR = (x) => !R || x.rule === R, l = all.filter((x) => okF(x) && okR(x));
    const rn = new Map(); for (const x of all.filter(okF)) if (x.rule) rn.set(x.rule, (rn.get(x.rule) || 0) + 1); if (R && !rn.has(R)) rn.set(R, 0);
    const word = new Map(allRules().map((r) => [r.name, ruleWord(r)])), warum = (k) => (word.get(k) && fold(word.get(k)) !== fold(k) ? `, Suchwort „${esc(word.get(k))}“` : "");
    const row = (x) => { const o = x.os.find((y) => y.active) || x.os[0], act = x.os.filter((y) => y.active).length, nm = o ? offerName(o) : esc(x.name || x.text), mk = [...new Set(x.os.map((y) => y.market))];
      const go = !o ? "" : x.os.length > 1 && o.art ? `data-go="#/artikel?id=${encodeURIComponent(o.art.id)}"` : `data-go="#/angebot?id=${encodeURIComponent(o.id)}"`;
      const st = !o ? "" : act ? `<span class="dn">noch da${x.os.length > 1 ? `: ${act} von ${x.os.length}` : ""}</span>` : `<span class="kd">weg seit ${fS(x.os.map((y) => y.end).filter(Boolean).sort().pop())}</span>`;
      return `<tr ${go}><td class="im">${img(o?.thumb || "")}</td><td><div class="nm">${nm}${x.ts > since && !x.missed ? ` <span class="chip">ungelesen</span>` : ""}</div><div class="kd">${[mk.slice(0, 3).map(esc).join(", ") + (mk.length > 3 ? ` und ${mk.length - 3} weitere` : ""), x.rule ? `für „${esc(x.rule)}“${warum(x.rule)}` : ""].filter(Boolean).join(" · ")}</div></td><td class="ntk"><div>${x.price != null ? `${x.many ? `<span class="kd">ab</span> ` : ""}<b class="tn">${eur(x.price)}</b>` : ""}</div><div class="${x.missed ? "up" : "kd"}">${esc(x.kind)}</div><div>${st}</div></td></tr>`; };
    const days = new Map(); for (const x of l.slice(0, S.shown)) { const d = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date(x.ts)); if (!days.has(d)) days.set(d, []); days.get(d).push(x); }
    const n = (f) => all.filter(f).length, last = (S.state?.sent || []).at(-1);
    if (S.state) lsSet(LS.notes, last?.ts || new Date().toISOString());
    return `<h1 style="margin:14px 0 2px">Benachrichtigungen</h1><p class="kd" style="margin:0 0 10px">${last ? `Treffer in den Fundgruben, die Telegram geschickt hat, zuletzt am ${fDT(last.ts)}. ` : ""}<button class="lnk" data-go="#/einstellungen">einstellen</button></p>
      <div class="bar2">${segB("data-set", "ntF|" + F, [["ntF|", `alle ${nf(all.length)}`], ["ntF|da", `noch da ${nf(n(alive))}`], ["ntF|sent", `gesendet ${nf(n((x) => !x.missed))}`], ["ntF|miss", `nicht gemeldet ${nf(n((x) => x.missed))}`]])}</div>
      <div class="chips1" role="group" aria-label="Eintrag"><span class="chl">Eintrag</span><button data-set="ntR|" aria-pressed="${!R}">alle</button>${[...rn].sort((x, y) => y[1] - x[1]).map(([k, c]) => `<button data-set="ntR|${esc(k)}" aria-pressed="${R === k}">${esc(k)} <span>${nf(c)}</span></button>`).join("")}</div>
      ${F === "miss" && l.length ? `<p class="kd">Bis 25.12.2026 lehnte der Hilfsdienst das Passwort ab. Einträge, die du ab dem 23.11. angelegt hast, kannte Telegram deshalb nicht. Hier stehen die passenden Angebote, die danach neu eingestellt wurden.</p>` : ""}
      ${!S.state ? `<div class="err">Die Benachrichtigungen konnten nicht geladen werden (Verbindung?). <button class="lnk" data-retry>Erneut versuchen</button></div>` : ""}
      ${[...days].map(([d, xs]) => `<h2 class="ntd">${d === TODAY ? "Heute" : fD(d)}</h2><div class="tw ltab"><table class="ntt"><tbody>${xs.map(row).join("")}</tbody></table></div>`).join("") || (S.state ? `<div class="empty">Nichts passt.</div>` : "")}${moreBtn(l.length)}${S.repo.archive ? "" : `<p class="kd">Archiv lädt …</p>`}`;
  }
  function pageStart() {
    const fa = FA(), searches = searchRules(), favNos = [...FAVS()], mine = MINE(), learning = !S.kat.meta?.baseline_until;
    const items = S.kat.items.filter((a) => !a.stub && a.type !== "SPR"), act = items.filter((a) => !a.gone);
    const onePer = (l) => { const m = new Map(); for (const x of l) if (!m.has(x.pk)) m.set(x.pk, x); return [...m.values()]; };
    const chgTxt = (x) => { const c = lastChg(x); return `<span class="${c.to < c.from ? "dn" : "up"}">${c.to < c.from ? "−" : "+"}${Math.abs(Math.round((c.to / c.from - 1) * 100))} %</span> am ${fS(c.d)}`; };
    // 1) Merkliste: Angebote zu gemerkten Artikeln und gemerkten Suchen, gleiche Artikel gebündelt
    const hits = [...new Set([...fa.filter((o) => FAVS().has(o.no)), ...searches.filter((r) => r.enabled !== false).flatMap((r) => ruleHits(r))])];
    const prioOf = (no) => Math.min(3, ...favRules().filter((r) => ZC.normArticle(r.article_numbers[0]) === ZC.normArticle(no)).map((r) => r.prio || 3));
    const hg = groupsOf(hits.sort((x, y) => prioOf(x.no) - prioOf(y.no) || x.price - y.price));
    const favChg = onePer(items.filter((a) => FAVS().has(a.no) && lastChg(a)?.d >= dIso(30)));
    const merk = hg.length || favChg.length ? band("Merkliste", `${nf(hits.length)} Angebote zu ${nf(favNos.length)} gemerkten Artikeln und ${nf(searches.length)} Suchen`, [...favChg.map((x) => cellA(x, chgTxt(x))), ...hg.map(cellO)], `data-go="#/merkliste"`)
      : `<section class="sec bandsec"><div class="sh"><h2>Merkliste</h2></div><p class="kd">${favNos.length || searches.length ? "Gerade passt kein Angebot zu deiner Merkliste." : "Noch nichts gemerkt: Herz an einem Artikel oder eine Suche in der Fundgrube merken."}</p></section>`;
    // 2) Neu in der Fundgrube (meine Märkte; ohne Märkte: alle)
    const fresh = (o) => !o.base && (S.prevVisit ? isNewV(o) : o.age < 1), newF = fa.filter((o) => (!mine.length || isMine(o.mid)) && fresh(o)).sort(SORTS.fund.neu), gF = groupsOf(newF);
    const bNewF = !gF.length ? `<section class="sec bandsec"><div class="sh"><h2>Neu in der Fundgrube${mine.length ? " meiner Märkte" : ""}</h2><span class="kd">${S.prevVisit ? `seit ${fDT(S.prevVisit)}` : "letzte 24 Stunden"} kein neues Angebot</span><button class="lnk alle" data-go="#/fundgrube">alle →</button></div></section>` : band(`Neu in der Fundgrube${mine.length ? " meiner Märkte" : ""}`, `${S.prevVisit ? `seit ${fDT(S.prevVisit)}` : "letzte 24 Stunden"} · ${nf(newF.length)} Angebote`, gF.map(cellO), `data-go="#/fundgrube" data-pre="newmine"`);
    // 3) Preisänderungen und 4) Neu im Sortiment, je Produkt einmal
    const temp = isTemp;
    const tempL = onePer(items.filter((a) => !a.gone && temp(a) && a.prev).sort((x, y) => (FAVS().has(y.no) - FAVS().has(x.no)) || redPct(y) - redPct(x)));
    const chgL = onePer(items.filter((a) => lastChg(a)?.d >= dIso(30) && !temp(a)).sort((x, y) => (FAVS().has(y.no) - FAVS().has(x.no)) || lastChg(y).d.localeCompare(lastChg(x).d)));
    const newS = learning ? [] : onePer(act.filter((a) => a.first && day(a.first) >= dIso(30)).sort((x, y) => y.first.localeCompare(x.first)));
    // 5) Kurz aus der Analyse: je eine Zahl und ein Beispiel, Link zu mehr
    const d30 = items.filter((a) => { const c = lastChg(a); return c && c.d >= dIso(30) && c.to < c.from; }).sort((x, y) => chgPct(x) - chgPct(y));
    const u30 = items.filter((a) => { const c = lastChg(a); return c && c.d >= dIso(30) && c.to > c.from; }).sort((x, y) => chgPct(y) - chgPct(x));
    const last = act.filter((a) => a.last), gone = items.filter((a) => a.gone && day(a.gone) >= dIso(30));
    const offs = fa.filter((o) => (!mine.length || isMine(o.mid)) && o.disc != null).sort((x, y) => y.disc - x.disc);
    const cheapAb = S.intl ? act.map((a) => { const e = abroad(a).filter((x) => x.eur != null && a.price).map((x) => ({ ...x, d: (x.eur / a.price - 1) * 100 })).sort((p2, q) => p2.d - q.d)[0]; return e ? { a, e } : null; }).filter((x) => x && x.e.d <= -25 && x.a.price >= 20).sort((p2, q) => (p2.e.eur - p2.a.price) - (q.e.eur - q.a.price)) : [];
    const nmA = (a) => `${esc(a.name)} ${esc(a.kind)}`;
    const rows = [
      d30.length && hintRow("Preis gesenkt", `<b>${nf(d30.length)} Artikel</b> in 30 Tagen · am stärksten ${nmA(d30[0])} <span class="dn">−${Math.abs(Math.round(chgPct(d30[0])))} %</span>`, "ansehen", "#/analyse?b=preise"),
      u30.length && hintRow("Preis erhöht", `<b>${nf(u30.length)} Artikel</b> in 30 Tagen · am stärksten ${nmA(u30[0])} <span class="up">+${Math.round(chgPct(u30[0]))} %</span>`, "ansehen", "#/analyse?b=preise"),
      offs.length && hintRow("Höchster Rabatt", `<b>−${offs[0].disc} %</b> auf ${esc(offerName(offs[0]).replace(/<[^>]+>/g, ""))} in ${esc(offs[0].market)}`, "ansehen", `#/angebot?id=${encodeURIComponent(offs[0].id)}`),
      cheapAb.length && hintRow("Im Ausland günstiger", `<b>${nf(cheapAb.length)} Artikel</b> mind. 25 % · z. B. ${nmA(cheapAb[0].a)} in ${esc(CN(cheapAb[0].e.c.cc))} ${eur(cheapAb[0].e.eur)} statt ${eur(cheapAb[0].a.price)}`, "ansehen", "#/analyse?b=laender"),
      last.length && hintRow("Letzte Chance", `<b>${nf(last.length)} Artikel</b> laufen aus`, "ansehen", "#/analyse?b=sortiment"),
      gone.length && hintRow("Ausgelistet", `<b>${nf(gone.length)} Artikel</b> in 30 Tagen`, "ansehen", "#/analyse?b=sortiment"),
    ].filter(Boolean);
    // Merkliste-Hinweise: im Ausland günstiger, und wo sich eine Fahrt lohnt (Treffer je Stadt)
    const favArts = onePer(items.filter((a) => FAVS().has(a.no) && !a.gone));
    const ab = S.intl ? favArts.map((a) => { const e = abroad(a).filter((x) => x.eur != null).sort((x, y) => x.eur - y.eur)[0]; return e && a.price && e.eur <= a.price * 0.9 ? { a, e } : null; }).filter(Boolean).sort((x, y) => (y.a.price - y.e.eur) - (x.a.price - x.e.eur)) : [];
    const city = (mid) => nameOf(mid).split("-")[0].trim(), byCity = new Map();
    for (const l of hg) { const best = l.slice().sort((x, y) => x.price - y.price); const seen = new Set(); for (const o of best) { const c = city(o.mid); if (seen.has(c)) continue; seen.add(c); const e = byCity.get(c) || { n: 0, urg: 0, save: 0, mids: new Set() }; e.n++; e.urg += prioOf(o.no) === 1 ? 1 : 0; e.save += Math.max(0, (o.orig || o.price) - o.price); e.mids.add(o.mid); byCity.set(c, e); } }
    const trips = [...byCity].sort((x, y) => y[1].urg - x[1].urg || y[1].n - x[1].n || y[1].save - x[1].save).slice(0, 3);
    const merkHints = [
      ab.length && hintRow("Im Ausland günstiger", `<b>${nf(ab.length)} gemerkte ${ab.length === 1 ? "Artikel" : "Artikel"}</b> mind. 10 % · z. B. ${esc(ab[0].a.name)} in ${esc(CN(ab[0].e.c.cc))} ${eur(ab[0].e.eur)} statt ${eur(ab[0].a.price)}`, "ansehen", `#/artikel?id=${encodeURIComponent(ab[0].a.id)}`),
      ...trips.map(([c, e]) => hintRow(trips.length > 1 ? `Fahrt nach ${esc(c)}` : "Fahrt", `<b>${nf(e.n)} ${e.n === 1 ? "Treffer" : "Treffer"}</b>${e.urg ? `, davon ${e.urg} dringend` : ""} in ${esc([...e.mids].map(nameOf).join(", "))} · zusammen ${eur(e.save)} unter dem regulären Preis`, "ansehen", "#/fundgrube").replace('data-go="#/fundgrube"', `data-go="#/fundgrube" data-pre="mkts:${esc([...e.mids].join(","))}"`)),
    ].filter(Boolean);
    // Neu in Europa, noch nicht in Deutschland: weder online noch in deutschen Märkten noch als Länder-Ausführung eines deutschen Produkts; je Produkt einmal, ganz Neues vor neuen Farben/Größen
    const EUR_CC = new Set(REG.filter(([k]) => ["nord", "west", "sued", "ost"].includes(k)).flatMap((r) => r[2]));
    const euNew = (() => { const I = S.intl; if (!I) return []; const seen = new Map();
      const add = (id, cc, d) => { if (!EUR_CC.has(cc) || cc === "de" || id[0] === "s") return; const a = S.kat.byId.get(id); if ((a && !a.stub && !a.gone) || deMk(id) || clsOf(id) === "var") return; const x = I.x[id]; if (!x) return; const nk = nameKey(x[0]), k = x[7] ? nk + "|" + x[7] : [...seen.keys()].find((q) => q.startsWith(nk + "|")) || nk + "|" + x[1]; const e = seen.get(k) || { id, x, d: "", w: new Set(), r: CLS_RANK[clsOf(id)] }; e.w.add(cc); if ((d || "") > e.d) e.d = d || ""; seen.set(k, e); };
      for (const [id, m] of Object.entries(I.nw || {})) for (const [cc, d] of Object.entries(m)) add(id, cc, d);
      for (const [id, m] of Object.entries(I.fs || {})) for (const [cc, d] of Object.entries(m)) if (d >= dIso(30)) add(id, cc, d);
      return [...seen.values()].sort((p1, p2) => p1.r - p2.r || p2.d.localeCompare(p1.d) || p2.w.size - p1.w.size); })();
    const euCell = (e) => `<div class="t" ${ausGo(e.id)}>${favBtn(e.id.replace(/^s/, ""), latin(e.x[0]))}${img(e.x[2] ? `${e.x[2]}?f=s` : "")}<div class="n">${esc(latin(e.x[0]))}</div><div class="k">${esc(e.x[8] || latin(e.x[1]) || hfbLbl(e.x[6]))}</div><div class="f">neu in ${esc(ccs([...e.w]))}</div>${flagTags(e.id, true)}</div>`;
    const bEu = euNew.length ? band("Neu in Europa, noch nicht in Deutschland", `${nf(euNew.length)} Produkte · von IKEA als neu markiert oder erstmals erfasst in den letzten 30 Tagen`, euNew.map(euCell), `data-go="#/analyse?b=exklusiv" data-set2="exV|neu"`) : "";
    const myChg = chgL.filter((x) => FAVS().has(x.no)), genChg = chgL.filter((x) => !FAVS().has(x.no));
    const bAl = alarmRules().length ? `<div class="full"><div class="ov mk2">${alarmBar()}</div></div>` : "";
    // Preise und Auslaufendes in einer Reihe mit direkt wählbarer Auswahl statt drei untereinander
    const lcL = onePer(act.filter((a) => a.last && a.type !== "SPR").sort((x, y) => (FAVS().has(y.no) - FAVS().has(x.no)) || x.price - y.price));
    const pcN = myChg.length + genChg.length, tabsP = [["pc", "Preisänderungen", pcN], ["tm", "befristete Aktionen", tempL.length], ["lc", "letzte Chance", lcL.length]].filter((x) => x[2]);
    const sP = tabsP.some((x) => x[0] === S.stP) ? S.stP : tabsP[0]?.[0];
    const pCells = sP === "pc" ? [...myChg, ...genChg].map((x) => cellA(x, chgTxt(x))) : sP === "tm" ? tempL.map((x) => cellA(x)) : lcL.map((x) => cellA(x));
    const pGo = { pc: { chg: "any" }, tm: { chg: "red" }, lc: { stand: "letzte" } }[sP], pSub = { pc: `letzte 30 Tage · ohne befristete Aktionen · gemerkte zuerst`, tm: `Preis gilt höchstens noch 90 Tage · gemerkte zuerst`, lc: `laufen aus · gemerkte zuerst` }[sP];
    const bP = tabsP.length ? `<section class="sec bandsec"><div class="sh"><h2>Preise und Auslaufendes</h2><button class="lnk alle" data-go="#/sortiment" data-pre="${esc(JSON.stringify(pGo))}">alle →</button><span class="kd">${pSub}</span></div><div class="bar2" style="margin:0 0 8px">${segB("data-set", "stP|" + sP, tabsP.map(([k, l, n]) => ["stP|" + k, `${l} ${nf(n)}`]))}</div><div class="band">${pCells.slice(0, 16).join("")}</div></section>` : "";
    return `<div class="start2">${bAl}<div class="full">${bNewF}</div>
      ${newS.length ? band("Neu im Sortiment", `letzte 30 Tage · ${nf(newS.length)} Produkte`, newS.map((x) => cellA(x, `neu am ${fS(day(x.first))}`)), `data-go="#/sortiment" data-pre="${esc(JSON.stringify({ stand: "neu" }))}"`) : learning ? `<p class="kd" style="margin-top:18px">Neu im Sortiment: erscheint nach der Anlernphase.</p>` : "<div></div>"}
      ${bEu || "<div></div>"}
      ${merk}${bP}
      ${merkHints.length ? `<section class="mhint full"><h3>Zu deiner Merkliste</h3><div class="hrows">${merkHints.join("")}</div></section>` : ""}
      ${rows.length ? `<section class="sec full"><div class="sh"><h2>Kurz aus der Analyse</h2><button class="lnk alle" data-go="#/analyse">alle →</button></div><div class="hrows">${rows.join("")}</div></section>` : ""}</div>`;
  }
  const geo = () => { try { return S.geo || (S.geo = JSON.parse(localStorage.getItem("zc.geo") || "null")); } catch { return null; } };
  const distKm = (mid) => { const g = geo(), st = S.rng?.byId[mid]; if (!g || !st?.lat) return null; const R = 6371, r = Math.PI / 180, dLa = (st.lat - g.lat) * r, dLo = (st.lng - g.lng) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(g.lat * r) * Math.cos(st.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const SORTS = {
    fund: { nah: (a, b) => (distKm(a.mid) ?? 1e9) - (distKm(b.mid) ?? 1e9) || a.price - b.price, neu: (a, b) => (b.base ? "" : b.first_seen || "").localeCompare(a.base ? "" : a.first_seen || ""), preis: (a, b) => a.price - b.price, teuer: (a, b) => b.price - a.price, rabatt: (a, b) => (b.disc ?? -1) - (a.disc ?? -1), spar: (a, b) => ((b.orig || 0) - b.price) - ((a.orig || 0) - a.price), zust: (a, b) => condRank(a) - condRank(b) || a.price - b.price, markt: (a, b) => (isMine(b.mid) - isMine(a.mid)) || a.market.localeCompare(b.market, "de") },
    sort: { senk: (a, b) => chgPct(a) - chgPct(b), red: (a, b) => redPct(b) - redPct(a), bewn: (a, b) => b.rcount - a.rcount, chg: (a, b) => (lastChg(b)?.d || day(b.first) || "").localeCompare(lastChg(a)?.d || day(a.first) || ""), preis: (a, b) => a.price - b.price, teuer: (a, b) => b.price - a.price, neu: (a, b) => (day(b.first) || "").localeCompare(day(a.first) || ""), verb: (a, b) => (a.nMk ?? 999) - (b.nMk ?? 999), bew: (a, b) => b.rating - a.rating || b.rcount - a.rcount, name: (a, b) => a.name.localeCompare(b.name, "de") || a.kind.localeCompare(b.kind, "de") },
  };
  const condRank = (o) => { const c = fold(o.condition || ""); return /neu|new/.test(c) ? 0 : /sehr gut/.test(c) ? 1 : /gut/.test(c) ? 2 : /ordnung|akzept/.test(c) ? 3 : 4; };
  const chgPct = (a) => { const c = lastChg(a); return c && c.from ? (c.to / c.from - 1) * 100 : 0; };
  const redPct = (a) => (a.prev ? (1 - a.price / a.prev) * 100 : 0);
  const SORT_L = { fund: [["neu", "neueste zuerst"], ["preis", "günstigste zuerst"], ["teuer", "teuerste zuerst"], ["rabatt", "höchster Rabatt in % zuerst"], ["spar", "größte Ersparnis in € zuerst"], ["zust", "bester Zustand zuerst"], ["markt", "nach Markt, meine zuerst"]], sort: [["chg", "letzte Änderung zuerst"], ["neu", "neueste zuerst"], ["senk", "größte Preissenkung zuerst"], ["red", "höchste Reduzierung zuerst"], ["preis", "günstigste zuerst"], ["teuer", "teuerste zuerst"], ["bew", "beste Bewertung zuerst"], ["bewn", "meiste Bewertungen zuerst"], ["verb", "seltenste zuerst (Märkte)"], ["name", "Name A–Z"]] };
  /* ================= Fundgrube und Sortiment, schlicht (2.38) ================= */
  // weitere aktive Angaben (z. B. aus Links: Designer, Kategorie) als entfernbare Marken
  function extraToks(tab, f, skip) {
    const t = f.q && !skip.includes("q!") ? [["q", "", `Suche: „${f.q}“`]] : [];
    for (const d of DEF[tab]) { if (skip.includes(d.k)) continue; const v = f[d.k]; if (!on(v)) continue; if (d.t === "multi") v.forEach((x) => t.push([d.k, x, `${d.l}: ${d.lab ? d.lab(x) : x}`])); else t.push([d.k, "", `${d.l}: ${valTxt(d, v)}`]); }
    return t.length ? `<div class="toks">${t.map(([k, v, l]) => `<button data-untok="${k}" data-v="${esc(v)}" title="entfernen">${esc(l)} <span aria-hidden="true">×</span></button>`).join("")}</div>` : "";
  }
  const segB = (attr, cur, opts) => `<span class="seg2" role="group">${opts.map(([v, l]) => `<button ${attr}="${esc(v)}" aria-pressed="${cur === v}">${esc(l)}</button>`).join("")}</span>`;
  const SORT3 = [["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["name", "Name"]];
  const sortBy = (l, k, price, name) => l.slice().sort(k === "preis" ? (x, y) => (price(x) ?? 1e9) - (price(y) ?? 1e9) : k === "teuer" ? (x, y) => (price(y) ?? -1) - (price(x) ?? -1) : k === "name" ? (x, y) => name(x).localeCompare(name(y), "de") : () => 0);
  const qBox = (tab, f) => `<input class="q2" type="search" id="q-${tab}" data-q="${tab}" placeholder="Suchen: Name oder Artikelnummer" value="${esc(f.q || "")}" aria-label="Suchen">`;
  // Globale Suche: Treffer im Sortiment und in der Fundgrube getrennt
  const intlSearch = (q) => {         // Produkte, die es in Deutschland nicht gibt, nach Name, Art (auch Landessprache), Kategorie oder Artikelnummer
    const I = S.intl; if (!I) return []; const terms = fold(q).split(/\s+/).filter(Boolean), num = q.replace(/\D/g, "");
    return fProdsAll().filter((p) => { if (!p._h) p._h = fold(p.ids.map((id) => { const x = I.x[id] || []; return `${x[0] || ""} ${x[1] || ""} ${x[8] || ""} ${x[9] || ""} ${x[5] || ""} ${x[7] || ""} ${id}`; }).join(" ")); return (num.length >= 6 && p.ids.some((id) => id.replace(/^s/, "").includes(num))) || terms.every((t) => p._h.includes(t)); });
  };
  function searchBody(q) {
    const has = q.trim().length >= 2;
    if (!has) return `<p class="kd" style="margin-top:18px">Oben ins Suchfeld tippen: sucht im deutschen Sortiment, in der Fundgrube und in den 42 Ländern, nach Name, Art oder Artikelnummer (z. B. BILLY oder 002.638.50).</p>`;
    const T = S.sqT || "", arts = S.kat.items.filter((a) => !a.stub && !a.gone && a.type !== "SPR" && qok(a, q) && flagOk(a.id, T)), sets = S.kat.items.filter((a) => !a.stub && !a.gone && a.type === "SPR" && qok(a, q)).length;
    const qso = S.qSo || "", ab0 = intlSearch(q), ab = ab0.filter((p) => !T || p.ids.some((id) => flagOk(id, T))), hasAl = alarmRules().some((r) => fold(r.alarm.v) === fold(q.trim()));
    const alBox = !hasAl && !arts.length && !FA().some((o) => qok(o, q)) && !ab.length ? `<div class="alr"><div class="alt"><b>Nichts gefunden zu „${esc(q.trim())}“</b><div class="kd">Weder im Sortiment noch in der Fundgrube noch in den 42 Ländern.</div></div><button class="btn" data-alarm="${esc(q.trim())}">Alarm anlegen</button></div>` : hasAl ? `<p class="kd">Für „${esc(q.trim())}“ ist ein Alarm aktiv.</p>` : "";
    const offs = FA().filter((o) => qok(o, q) && (!T || techOfOffer(o).includes(techLbl(T)) || (T === "elektro" && techOfOffer(o).includes("Elektro")))).sort(qso === "teuer" ? (x, y) => y.price - x.price : qso === "preis" ? (x, y) => x.price - y.price : (x, y) => (isMine(y.mid) - isMine(x.mid)) || x.price - y.price), gs = groupsOf(offs), mineN = offs.filter((o) => isMine(o.mid)).length;
    const prods = (() => { const m = new Map(); for (const a of (qso ? sortBy(arts, qso, (a) => a.price, (a) => a.name) : arts)) if (!m.has(a.pk)) m.set(a.pk, a); return [...m.values()]; })();
    const fRow = (l) => { const o = l[0], a = o.art; return `<div class="fr" data-go="${l.length > 1 && a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/angebot?id=${encodeURIComponent(o.id)}`}">${img(o.thumb)}<div><b>${esc(a ? a.name : o.title)}</b> <span class="kd">${esc(shortKind(o))}</span><div><span class="tn">${l.length > 1 ? "ab " : ""}${eur(Math.min(...l.map((x) => x.price)))}</span>${o.disc != null ? ` <span class="dn">−${Math.max(...l.map((x) => x.disc ?? 0))} %</span>` : ""} <span class="kd">${l.length > 1 ? `${l.length} Angebote` : esc(o.market)}</span></div></div></div>`; };
    return `${alBox}${flagChips("sqT", T, S.kat.items.filter((a) => !a.stub && !a.gone && a.type !== "SPR" && qok(a, q)).map((a) => a.id).concat(ab0.map((p) => p.ids)))}<div class="bar2" style="margin-top:14px"><b>„${esc(q)}“</b>${segB("data-qso", qso, [["", "deine Märkte zuerst"], ...SORT3])}</div>
      <div class="srch2"><section class="sec"><div class="h"><h2>Sortiment</h2><span class="kd">${nf(arts.length)} Einzelartikel${sets ? ` · dazu ${nf(sets)} Sets` : ""}</span>${arts.length ? `<button class="lnk alle" data-go="#/sortiment" data-pre="${esc(JSON.stringify({ q }))}">alle im Sortiment →</button>` : ""}</div>
        ${prods.length ? tilesGrouped(prods.slice(0, 12).flatMap((a) => arts.filter((x) => x.pk === a.pk)), "prod") : `<p class="kd">Kein Artikel im Sortiment.</p>`}</section>
      <aside class="sec"><div class="h"><h2>Fundgrube</h2><span class="kd">${nf(offs.length)} ${offs.length === 1 ? "Angebot" : "Angebote"}${MINE().length ? `, ${nf(mineN)} in deinen Märkten` : ""}</span></div>
        ${gs.length ? `<div class="frl">${gs.slice(0, 10).map(fRow).join("")}</div>${offs.length ? `<button class="lnk" data-go="#/fundgrube" data-pre="q:${esc(q)}">alle in der Fundgrube →</button>` : ""}` : `<p class="kd">Gerade kein Angebot.</p>`}</aside></div>
      ${ab.length ? `<section class="sec"><div class="h"><h2>Im Ausland</h2><span class="kd">${nf(ab.length)} Produkte ohne deutsche Artikelnummer im Online-Sortiment · 42 Länder</span>${vsw("sx")}</div>${fpView(ab.slice().sort((x, y) => CLS_RANK[x.cls] - CLS_RANK[y.cls] || y.w.length - x.w.length).slice(0, S.more.sx ? 120 : 24), "sx")}${ab.length > 24 ? `<button class="lnk" data-more="sx">${S.more.sx ? "weniger" : `mehr zeigen (${nf(Math.min(120, ab.length))})`}</button>` : ""}</section>` : ""}`;
  }
  function pageSearch() { return `<div id="sres">${searchBody(S.gq || "")}</div>`; }
  // Fundgrube: Märkte, Merkmale, Kategorien, Sortierung in je einer Reihe; Zahlen = Produkte, die nach dem Antippen übrig bleiben
  function pageFund() {
    const mine = MINE(); let f = (S.f.fund ||= {});
    if (!S.fmInit) { S.fmInit = true; if (mine.length && !on(f.markt)) f = S.f.fund = { ...f, markt: [...mine] }; }
    const mineOn = !!mine.length && sameSet(f.markt || [], mine), one = !mineOn && f.markt?.length === 1 ? f.markt[0] : "";
    const l = apply("fund", f).sort(SORTS.fund[S.sort.fund] || SORTS.fund.neu); if (S.rev.fund) l.reverse();
    const rep = (g) => g.reduce((x, y) => (y.price < x.price ? y : x), g[0]), so = S.sort.fund, gs = groupsOf(l);
    if (so === "preis" || so === "teuer" || so === "rabatt") gs.sort((x, y) => SORTS.fund[so](rep(x), rep(y)) * (S.rev.fund ? -1 : 1));   // nach dem Angebot, das die Kachel zeigt
    const num = (k, get) => { const m = new Map(); for (const o of apply("fund", f, k)) for (const v of get(o)) (m.get(v) || m.set(v, new Set()).get(v)).add(bk(o)); return (v) => m.get(v)?.size || 0; };
    const nM = num("markt", (o) => (mine.includes(o.mid) ? [o.mid, "mine", "all"] : [o.mid, "all"])), nH = num("hfb", (o) => [hfbO(o), "all"]), nT = num("tech", techOfOffer), nZ = num("zust", (o) => [o.condition || "ohne Angabe"]);
    const nS = num("seit", (o) => (!o.base && o.age < 3 ? ["3"] : [])), nR = num("rabatt", (o) => ((o.disc ?? 0) >= 50 ? ["50"] : [])), nG = num("regulaer", (o) => (o.art?.gone ? ["weg"] : []));
    const b = (at, cur, t, n) => `<button ${at} aria-pressed="${!!cur}">${esc(t)} <small>${nf(n)}</small></button>`, has = (k, v) => (Array.isArray(f[k]) ? f[k].includes(v) : f[k] === v);
    const pill = (k, v, t, n) => (n || has(k, v) ? b(`data-uf="fund|${k}|${esc(v)}"`, has(k, v), t, n) : ""), mk = (x) => b(`data-uf="fund|markt|${esc(x)}"`, one === x, nameOf(x), nM(x)), sep = `<i class="sep"></i>`;
    const rest = storeList().map((x) => x.id).filter((x) => !mine.includes(x) && (nM(x) || one === x)).sort((x, y) => nameOf(x).localeCompare(nameOf(y), "de"));
    const wo = `${mine.length ? b(`data-mkt="mine"`, mineOn, "Meine Märkte", nM("mine")) : ""}${b(`data-mkt="all"`, !on(f.markt), "Alle Märkte", nM("all"))}${mine.length > 1 || (mine.length && !mineOn) ? mine.map(mk).join("") : ""}${sep}${rest.map(mk).join("")}`;
    const was = [pill("seit", "3", "Neu", nS("3")) + pill("rabatt", "50", "Ab 50 % Rabatt", nR("50")) + pill("regulaer", "weg", "Ausgelistet", nG("weg")), TK.map((t) => pill("tech", t, t === "LED/Licht" ? "Licht" : t, nT(t))).join(""), [...new Set(FA().map((o) => o.condition || "ohne Angabe"))].sort((x, y) => nZ(y) - nZ(x)).map((z) => pill("zust", z, z === "ohne Angabe" ? "Zustand unbekannt" : z, nZ(z))).join("")].filter(Boolean).join(sep);
    const cats = b(`data-uf="fund|hfb|"`, !on(f.hfb), "Alle Kategorien", nH("all")) + ovCats().map((h) => pill("hfb", h, hfbLbl(h), nH(h))).join("");
    const T = (g) => { const o = rep(g), a = o.art, ms = [...new Set(g.map((x) => x.mid))].sort((x, y) => isMine(y) - isMine(x)), many = new Set(g.map((x) => x.no)).size > 1;
      return { o, a, name: a ? a.name : o.title, go: g.length === 1 ? `#/angebot?id=${encodeURIComponent(o.id)}` : many && a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/produkt?art=${encodeURIComponent(o.no)}`, ab: g.some((x) => x.price !== o.price),
        fact: `${g.length > 1 ? `<b>${g.length} Angebote</b> · ` : ""}${esc(ms.slice(0, 2).map(nameOf).join(", "))}${ms.length > 2 ? ` und ${ms.length - 2} weitere` : ""}`, det: g.length === 1 ? [o.condition, o.base ? "" : ago(o.age)].filter(Boolean).join(" · ") : "" }; };
    const cost = (t) => `${t.ab ? `<span class="kd">ab</span> ` : ""}${pr(t.o.price)}`, old = (o) => `${o.orig > o.price ? `<s class="kd">${eur(o.orig)}</s>` : ""}${o.disc != null ? ` <span class="dn tn">−${o.disc} %</span>` : ""}`;
    const tile = (g) => { const t = T(g); return `<div data-go="${esc(t.go)}">${favBtn(t.o.no, t.name)}${img(bigT(t.o.thumb))}<div class="n">${nv(t.o)}${esc(t.name)}</div><div class="k">${esc(shortKind(t.o))}</div><div class="p">${cost(t)}${old(t.o)}</div><div class="f">${t.fact}</div></div>`; };
    const line = (g) => { const t = T(g); return `<tr data-go="${esc(t.go)}"><td class="im">${img(t.o.thumb)}</td><td><div class="nm">${nv(t.o)}${esc(t.name)} <span style="font-weight:400">${esc(shortKind(t.o))}</span></div><div class="kd f">${t.fact}${t.det ? ` · ${esc(t.det)}` : ""}</div></td><td class="r tn">${cost(t)}<div class="kd">${old(t.o)}</div></td><td class="r">${favBtn(t.o.no, t.name)}</td></tr>`; };
    const part = gs.slice(0, S.shown), eig = Object.keys(f).some((k) => !["markt", "zeit"].includes(k) && on(f[k]));
    const save = S.editRule ? `<div class="hint">Gespeicherte Suche wird bearbeitet. <button class="btn pri" data-saveedit>Änderungen speichern</button> <button class="lnk" data-canceledit>abbrechen</button></div>` : eig ? `<p class="fus"><button class="lnk" data-savesearch>als Suche merken</button> <span class="kd">Telegram meldet neue Treffer</span></p>` : "";
    const skip = ["tech", "hfb", "zust", ...(mineOn || one ? ["markt"] : []), ...(f.seit === "3" ? ["seit"] : []), ...(f.rabatt === "50" ? ["rabatt"] : []), ...(f.regulaer === "weg" ? ["regulaer"] : [])];
    return `<h1 class="ovh">Fundgrube <small>${nf(gs.length)} ${gs.length === 1 ? "Produkt" : "Produkte"}, ${nf(l.length)} ${l.length === 1 ? "Angebot" : "Angebote"}</small></h1>${staleNote(f.markt)}
      <div class="ov mk2"><div class="chips1 ovq" role="group" aria-label="Markt">${wo}</div>
      <div class="ov fu"><aside><div class="chips1 ovc" role="group" aria-label="Kategorie">${cats}</div></aside><div class="ovr">
      <div class="chips1" role="group" aria-label="Merkmale">${was}</div>
      <div class="mks"><span role="group" aria-label="Sortieren">${[["neu", "Neueste"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["rabatt", "Rabatt"], ["nah", "Nähe"]].map(([v, t]) => `<button data-srtpick="${v}" aria-pressed="${(S.sort.fund || "neu") === v}">${t}</button>`).join("")}</span>${vsw("fund")}</div>
      ${extraToks("fund", f, skip)}${save}
      <div class="mainlist">${part.length ? (VK("fund") ? `<div class="imgs ovi">${part.map(tile).join("")}</div>` : `<div class="tw ltab"><table class="mkl"><tbody>${part.map(line).join("")}</tbody></table></div>`) : `<div class="empty">Dazu gibt es gerade nichts. Entferne eine Auswahl.</div>`}</div>${moreBtn(gs.length)}</div></div></div>`;
  }
  const landSel = (cur) => { const cs = S.intl?.countries || []; return cs.length ? `<select class="lsel" data-landsel aria-label="Land"><option value="">Deutschland</option>${cs.slice().sort((x, y) => CN(x.cc).localeCompare(CN(y.cc), "de")).map((c) => `<option value="${c.cc}" ${c.cc === cur ? "selected" : ""}>${esc(CN(c.cc))}</option>`).join("")}</select>` : ""; };
  /* ================= Übersicht: Deutschland, Ausland, Fundgrube und einzelne Länder in genau einer Form =================
     Überall gleich: oben die Merkmale, daneben (mobil darunter) die Kategorien, dann Sortierung. Eine Kachel = ein Produkt, ein Preis, eine Zeile. */
  const ovN = () => (innerWidth < 700 ? 40 : 100);
  const hfbO = (o) => { const a = o.art || (o.mid ? null : o); if (!a) return ""; const i = S.intl?.pos.get(a.id); return a.hfb || (i != null ? hfbAt(i) : "") || ""; };
  const ovCats = () => { if (!memo.has("ovcats")) memo.set("ovcats", countBy(S.kat.items.filter((a) => !a.stub && !a.gone && a.type !== "SPR"), hfbO).map((x) => x[0]).filter(Boolean)); return memo.get("ovcats"); };
  // neu im Ausland: alle Artikelnummern überall erstmals gesehen (sonst nur neue Farbe) oder von IKEA dort als neu markiert
  const abNeu = (p) => { const I = S.intl; if (p._neu !== undefined) return p._neu; let d = "", ok = true; for (const id of p.ids) { const i = I.pos.get(id); for (const cc of p.w) { if ((I.p[cc] || [])[i] == null) continue; const f = I.fs?.[id]?.[cc]; if (!f) { ok = false; break; } if (!d || f < d) d = f; } if (!ok) break; }
    if (ok && d) return (p._neu = d); const n = p.ids.flatMap((id) => Object.values(I.nw?.[id] || {})).sort()[0]; return (p._neu = n || ""); };
  const wo = (w) => (w.length === 1 ? CN(w[0]) : w.length === 2 ? `${CN(w[0])} und ${CN(w[1])}` : `${CN(w[0])} und ${w.length - 1} weitere Länder`);
  const ovTile = (t) => `<div data-go="${esc(t.go)}">${favBtn(t.no, t.name)}${img(t.img)}<div class="n">${t.nv || ""}${esc(t.name)}</div><div class="k">${esc(t.kind)}</div><div class="p">${t.ab ? `<span class="kd">ab</span> ` : ""}${t.price != null ? pr(t.price) : `<span class="kd">kein Preis</span>`}${t.old && t.old > t.price ? `<s class="kd">${eur(t.old)}</s>` : ""}</div><div class="f">${t.fact || ""}</div></div>`;
  const ovRow = (t) => `<tr data-go="${esc(t.go)}"><td class="im">${img(t.img)}</td><td><div class="nm">${esc(t.name)} <span style="font-weight:400">${esc(t.kind)}</span></div><div class="kd">${t.fact || ""}</div></td><td class="r tn">${t.ab ? "ab " : ""}${t.price != null ? eur(t.price) : "–"}${t.old && t.old > t.price ? `<br><s class="kd">${eur(t.old)}</s>` : ""}</td></tr>`;
  const TK = ["Elektro", "USB", "Bluetooth", "Matter", "Smart", "LED/Licht"], TKL = { Elektro: "Alle Technik", "LED/Licht": "Licht" };
  const techHit = (ids, v) => ids.some((id) => techOf(id).includes(v));
  function ovSort(l, k, price, neu) { return l.sort(k === "preis" ? (a, b) => (price(a) ?? 1e9) - (price(b) ?? 1e9) : k === "teuer" ? (a, b) => (price(b) ?? -1) - (price(a) ?? -1) : (a, b) => (neu(b) || "").localeCompare(neu(a) || "")); }

  // liefert je Quelle: Merkmale zum Anklicken, Produkte (gefiltert), Kacheln
  const OV = {
    de(f) {
      const l = apply("sort", f), s = S.sort.sort, m = new Map(), dN = (a) => [lastChg(a)?.d, day(a.first), day(a.gone)].filter(Boolean).sort().pop() || "";
      for (const a of ovSort(l.slice(), s, (a) => a.price, dN)) (m.get(a.pk) || m.set(a.pk, []).get(a.pk)).push(a);
      return { tb: "sort", ch: [["stand", "neu", "Neu"], ["chg", "d30", "Günstiger geworden"], ["stand", "letzte", "Letzte Chance"], ...(MINE().length ? [["wo", "mine", "In meinen Märkten"]] : []), ["stand", "weg", "Ausgelistet"]], l: [...m.values()], n: l.length, tile: (g) => {
        const a = g.reduce((x, y) => (y.price < x.price ? y : x), g[0]), c = lastChg(a), fn = g.flatMap((x) => fundNow().get(x.no) || []).length, nc = new Set(g.map((x) => x.price)).size > 1, neu = g.every((x) => x.first && day(x.first) >= dIso(30));
        const fact = a.gone ? `<span class="up">ausgelistet am ${fD(day(a.gone))}</span>` : neu ? `<b>neu</b> seit ${fD(day(a.first))}` : a.last ? "<b>letzte Chance</b>" : isTemp(a) && a.vto ? `befristet bis ${fD(a.vto)}` : c && c.d >= dIso(30) && c.to > c.from ? `<span class="up">teurer</span> seit ${fD(c.d)}` : fn ? `${fn} in der Fundgrube` : mkTxt(a) || (g.length > 1 ? `${g.length} Farben/Größen` : "");
        return { go: `#/artikel?id=${encodeURIComponent(a.id)}`, no: a.no, name: a.name, kind: a.kind, img: bigT(a.thumb), price: a.price, ab: nc, old: a.prev || (c && c.d >= dIso(30) && c.to < c.from ? c.from : null), fact }; } };
    },
    ausl(f) {
      const all = fProdsAll().filter((p) => !p.mk), kl = f.kl || "", q = f.q ? new Set(intlSearch(f.q)) : null, isK = (p) => (kl === "vfg" ? p.cls === "vfg" || p.cls === "var" : kl ? p.cls === kl : p.cls === "serie" || p.cls === "einzel");
      const l = all.filter((p) => isK(p) && (!q || q.has(p)) && (!f.hfb?.length || f.hfb.includes(p.hfb)) && (!f.tech?.length || techHit(p.ids, f.tech[0])) && (f.neu ? abNeu(p) >= dIso(30) : true));
      const lo = (p) => { if (p._lo === undefined) { const e = Object.values(ownPr(p.ids[0])).filter((x) => x != null).sort((x, y) => x - y); p._lo = e.length ? e[Math.floor(e.length / 2)] : null; } return p._lo; };
      return { tb: "ausl", ch: [["neu", "1", "Neu"]], seg: [["", "Gibt es hier nicht"], ["art", "Serie gibt es hier, Produkt nicht"], ["vfg", "Nur andere Farbe, Größe, Ausführung"], ["unk", "Nicht vergleichbar"]], cur: kl,
        note: { "": "Der Name kommt im deutschen Sortiment nicht vor, weder online noch in den gemessenen Märkten.", art: "Die Serie gibt es in Deutschland, dieses Produkt daraus nicht.", vfg: "Das Produkt gibt es in Deutschland, nur nicht genau so.", unk: "Die Serie gibt es in Deutschland. IKEA nennt die Art dieser Artikel nur in der Landessprache, deshalb ist offen, ob es das Produkt hier gibt." }[kl],
        l: ovSort(l.slice(), S.sort.sort, lo, abNeu), n: l.length, tile: (p) => { const nd = abNeu(p); return { go: `#/ausland?id=${encodeURIComponent(p.ids[0])}`, no: p.ids[0].replace(/^s/, ""), name: fpName(p), kind: p.x[8] || latin(p.x[1]) || hfbLbl(p.hfb), img: p.x[2] ? `${p.x[2]}?f=s` : "", price: lo(p), fact: `${nd && nd >= dIso(30) ? "<b>neu</b> · " : ""}${esc(wo(p.w))}` }; } };
    },
    fund(f) {
      const l = apply("fund", f).sort(SORTS.fund[S.sort.fund] || SORTS.fund.neu), mine = MINE();
      return { tb: "fund", ch: [["seit", "3", "Neu"], ["rabatt", "50", "Ab 50 % Rabatt"]], mine, l: groupsOf(l), n: l.length, unit: "Angebote", tile: (g) => {
        const o = g.reduce((x, y) => (y.price < x.price ? y : x), g[0]), a = o.art, ms_ = [...new Set(g.map((x) => x.mid))].sort((x, y) => isMine(y) - isMine(x));
        return { go: g.length > 1 && a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/angebot?id=${encodeURIComponent(o.id)}`, no: o.no, nv: nv(o), name: a ? a.name : o.title, kind: shortKind(o), img: bigT(o.thumb), price: o.price, ab: g.length > 1, old: o.orig, fact: `${esc(ms_.slice(0, 2).map(nameOf).join(", "))}${ms_.length > 2 ? ` und ${ms_.length - 2} weitere` : ""}` }; } };
    },
    land(f, cc) {
      const I = S.intl, c = I?.countries.find((x) => x.cc === cc), C = S.cty?.[cc]; if (!c || !C) return null;
      const deA = (id) => { const a = S.kat.byId.get(id); return a && !a.stub && !a.gone ? a : null; }, hOf = (o) => { const i = I.pos.get(o.id); return (i != null ? hfbAt(i) : "") || o.hfb || ""; }, pe = (o) => toEur(c, o.price), cmp = (o) => { const a = deA(o.id), e = pe(o); return a && cmpOk(e, a.price) ? e / a.price : null; };
      const st = (o) => (deA(o.id) || deMk(o.id) ? "hier" : clsOf(o.id)), nD = (o) => I.fs?.[o.id]?.[cc] || "";
      const all = [...C.values()].filter((o) => o.status === "active" && o.type !== "SPR"), l = all.filter((o) => qok(o, f.q || "") && (!f.hfb?.length || f.hfb.includes(hOf(o))) && (!f.tech?.length || techHit([o.id], f.tech[0])) && (!f.neu || nD(o)) && (!f.nur || NICHT.has(st(o))) && (!f.bill || (cmp(o) ?? 9) < 0.97));
      return { tb: "land", ch: [["neu", "1", "Neu"], ["nur", "1", "Nicht in Deutschland"], ["bill", "1", "Günstiger als hier"]], l: ovSort(l.slice(), S.sort.sort, pe, nD), n: l.length, upd: c.updated, tile: (o) => { const a = deA(o.id), r = cmp(o), s = st(o), d = r != null ? Math.round((r - 1) * 100) : 0, x = I.x[o.id];
        const fact = a ? (r == null ? "Preis nicht vergleichbar" : d === 0 ? "gleicher Preis wie hier" : `<span class="${d < 0 ? "dn" : "up"}">${Math.abs(d)} % ${d < 0 ? "günstiger" : "teurer"}</span> als hier`) : s === "hier" ? "hier nur im Markt" : s === "vfg" ? "hier in anderer Farbe oder Größe" : s === "var" ? "hier in anderer Ausführung" : s === "unk" ? "Vergleich mit Deutschland offen" : "<b>nicht in Deutschland</b>";
        return { go: a ? `#/artikel?id=${encodeURIComponent(o.id)}` : `#/ausland?id=${encodeURIComponent(o.id)}`, no: o.id.replace(/^s/, ""), name: a ? a.name : latin(o.name), kind: a ? a.kind : x?.[8] || latin(x?.[1]) || hfbLbl(hOf(o)), img: a?.thumb ? bigT(a.thumb) : o.img ? `${o.img}?f=s` : "", price: pe(o), fact }; } };
    },
  };
  const ownPr = (id) => { const I = S.intl, i = I.pos.get(id), o = {}; if (i != null) for (const c of I.countries) if ((I.p[c.cc] || [])[i] != null) o[c.cc] = eurAt(c, i); return o; };
  function ovMore(tab, f) {        // seltener gebrauchte Angaben, für Deutschland und Fundgrube
    const defs = defsOf(tab).filter((d) => !d.hide && !d.top && !["stand", "tech", "typ", "wo"].includes(d.k) && !(d.k === "bereich" && !on(f.bereich)) && (!d.show || d.show(f)));
    return `<div class="ovm">${defs.map((d) => `<div class="fg"><h4>${esc(d.l)}${on(f[d.k]) ? `<button class="on" data-reset="${d.k}">zurücksetzen</button>` : ""}</h4>${optList(d, tab, f, "side", 5)}</div>`).join("")}</div>`;
  }
  function ovPage(src) {
    const cc = src === "land" ? S.sortCc : null, fk = { de: "sort", fund: "fund", ausl: "ausl", land: "land" }[src]; let f = (S.f[fk] ||= {});
    if (src === "fund" && !S.fmInit) { S.fmInit = true; if (MINE().length && !on(f.markt)) f = S.f.fund = { ...f, markt: [...MINE()] }; }
    const R = OV[src](f, cc), srcs = src === "fund" ? "" : `<div class="ovs">${segB("data-src", cc ? "" : src, [["de", "Deutschland"], ["ausl", "Nur im Ausland"]])}${landSel(cc || "").replace('<option value="">Deutschland</option>', '<option value="">Land wählen</option>').replace('class="lsel"', `class="lsel ${cc ? "on" : ""}"`)}</div>`;
    const ti = src === "fund" ? "Fundgrube" : cc ? `<span class="flg">${flag(cc)}</span> ${esc(CN(cc))}` : src === "ausl" ? "Nur im Ausland" : "Sortiment";
    if (!R) return `${srcs}<h1 class="ovh">${ti}</h1><p class="kd">lädt …</p>`;
    const chip = (k, v, l) => { const c = f[k], onn = Array.isArray(c) ? c.includes(v) : c === v; return `<button data-uf="${R.tb}|${k}|${esc(v)}" aria-pressed="${onn}">${esc(l)}</button>`; }, mineOn = R.mine?.length && sameSet(f.markt || [], R.mine);
    const chips = `<div class="chips1 ovk" role="group" aria-label="Merkmale">${R.mine?.length ? `<button data-mkt="${mineOn ? "all" : "mine"}" aria-pressed="${!!mineOn}">Meine Märkte</button>` : ""}${R.ch.map((c) => chip(...c)).join("")}<i class="sep"></i>${TK.map((t) => chip("tech", t, TKL[t] || t)).join("")}</div>`;
    const cur = f.hfb?.[0] || "", cats = `<div class="chips1 ovc" role="group" aria-label="Kategorie"><button data-uf="${R.tb}|hfb|" aria-pressed="${!cur}">Alle Kategorien</button>${ovCats().map((h) => `<button data-uf="${R.tb}|hfb|${esc(h)}" aria-pressed="${cur === h}">${esc(hfbLbl(h))}</button>`).join("")}</div>`;
    const tab = src === "fund" ? "fund" : "sort", cs = S.sort[tab], srt = segB("data-srtpick", ["preis", "teuer", "nah"].includes(cs) ? cs : tab === "fund" ? "neu" : "chg", [[tab === "fund" ? "neu" : "chg", "Neueste"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ...(tab === "fund" ? [["nah", "Nächster Markt"]] : [])]);
    const can = src === "de" || src === "fund", more = can && S.view.sideSort === "an", nMore = can ? defsOf(tab).filter((d) => !d.hide && !["stand", "tech", "typ", "markt"].includes(d.k) && on(f[d.k]) && !(d.k === "chg" && f.chg === "d30") && !(d.k === "wo") && !["seit", "rabatt"].includes(d.k)).length : 0, skip = ["stand", "tech", "hfb", "typ", ...(f.chg === "d30" ? ["chg"] : []), ...(f.wo === "mine" ? ["wo"] : []), ...(f.seit === "3" ? ["seit"] : []), ...(f.rabatt === "50" ? ["rabatt"] : []), ...(mineOn ? ["markt"] : [])];
    const part = R.l.slice(0, S.shown).map(R.tile), save = src === "fund" ? (S.editRule ? `<div class="hint">Gespeicherte Suche wird bearbeitet. <button class="btn pri" data-saveedit>Änderungen speichern</button> <button class="lnk" data-canceledit>abbrechen</button></div>` : Object.keys(f).some((k) => !["markt", "zeit"].includes(k) && on(f[k])) ? `<button class="lnk" data-savesearch title="Telegram meldet neue Treffer">als Suche merken</button>` : "") : "";
    return `${srcs}<h1 class="ovh">${ti} <small>${nf(R.l.length)} ${cc ? "Artikel" : R.l.length === 1 ? "Produkt" : "Produkte"}${src === "fund" ? `, ${nf(R.n)} Angebote` : ""}</small></h1>
      ${src === "fund" ? staleNote(f.markt) : ""}${R.seg ? `<div class="ovg"><div class="chips1 ovq">${R.seg.map(([v, l]) => `<button data-uf="ausl|kl|${v}" aria-pressed="${R.cur === v}">${l}</button>`).join("")}</div><p class="kd">${R.note}</p></div>` : ""}
      <div class="ov"><aside>${cats}</aside><div class="ovr">${chips}
      <div class="ovt">${srt}<span class="ovx">${save}${can ? `<button class="lnk" data-sidetg aria-expanded="${!!more}">${more ? "weitere Filter schließen" : `weitere Filter${nMore ? ` (${nMore})` : ""}`}</button>` : ""}${vsw("ov")}</span></div>
      ${more ? ovMore(tab, f) : ""}${can ? extraToks(tab, f, skip) : f.q ? `<div class="toks"><button data-uf="${R.tb}|q|">Suche: „${esc(f.q)}“ ×</button></div>` : ""}
      <div class="mainlist">${part.length ? (VK("ov") ? `<div class="imgs ovi">${part.map(ovTile).join("")}</div>` : `<div class="tw ltab"><table><tbody>${part.map(ovRow).join("")}</tbody></table></div>`) : `<div class="empty">Dazu gibt es gerade nichts. Entferne eine Auswahl.</div>`}</div>${moreBtn(R.l.length)}</div></div>`;
  }
  function pageSort() { return ovPage(S.sortCc ? "land" : S.src === "ausl" ? "ausl" : "de"); }
  function pageList(tab, opts = {}) {
    if (S.grp === "prod") S.grp = "aus";
    const f = S.f[tab]; let list = apply(tab, f).sort(SORTS[tab][S.sort[tab]] || SORTS[tab][Object.keys(SORTS[tab])[0]]); if (S.rev[tab]) list.reverse();
    if (tab === "sort" && S.grp !== "aus") {          // Gruppen zusammenhalten, Reihenfolge nach erstem Auftreten in der gewählten Sortierung
      if (S.grp === "koll") list = list.filter((a) => a.coll);
      const key = (a) => (S.grp === "prod" ? a.pk : S.grp === "koll" ? a.coll : seriesOf(a)), first = new Map(), idx = new Map();
      list.forEach((a, i) => { idx.set(a, i); if (!first.has(key(a))) first.set(key(a), i); });
      list.sort((a, b) => first.get(key(a)) - first.get(key(b)) || idx.get(a) - idx.get(b));
    }
    const gs = tab === "fund" ? groupsOf(list) : null, nUnits = gs ? gs.length : list.length;
    const tmBar0 = `<div class="tm">${S.asof ? `<b>Zeitmaschine:</b> so war es am ${fD(S.asof)}. Preise, Erscheinen und Auslisten sind rekonstruiert${tab === "sort" && S.rng ? "; Verfügbarkeit je Markt zeigt die jüngste Messung" : ""}. <button class="lnk" data-asof-off>zurück zu heute</button>` : `<span class="kd">Stand am</span>`} <input type="date" id="asof-${tab}" data-asof min="${S.t0 || ""}" max="${TODAY}" value="${S.asof || ""}" aria-label="Stand an einem früheren Tag"></div>`;
    const cnt = `${nf(list.length)} ${tab === "fund" ? "Angebote" : "Artikel"}${tab === "fund" && nUnits < list.length ? ` · ${nf(nUnits)} Artikel` : ""}`;
    const viewSeg = tab === "fund" ? `<button data-view="liste" aria-pressed="${!VK("fund")}">Liste</button><button data-view="kacheln" aria-pressed="${VK("fund")}">Kacheln</button>`
      : `<span class="lab">Ansicht</span><button data-grp="aus" aria-pressed="${S.grp !== "serie" && S.grp !== "koll"}">einzeln</button><button data-grp="serie" aria-pressed="${S.grp === "serie"}">Serien</button><button data-grp="koll" aria-pressed="${S.grp === "koll"}">Kollektionen</button><span class="lab">·</span><button data-view="liste" aria-pressed="${!VK("sort")}">Liste</button><button data-view="kacheln" aria-pressed="${VK("sort")}">Kacheln</button>`;
    const isCustom = Object.keys(f).some((k) => on(f[k]));
    const g = tab === "fund" && isCustom ? goodPrice(f) : null;
    const part = gs ? gs.slice(0, S.shown).flat() : list.slice(0, S.shown);
    const body = !list.length ? `<div class="empty">Kein ${tab === "fund" ? "Angebot" : "Artikel"} passt zu diesem Satz. Entferne eine Angabe.</div>` : VK(tab) ? (tab === "sort" && S.grp !== "aus" ? tilesGrouped(part, S.grp) : tiles(part, tab === "fund", tab === "fund")) : tab === "fund" ? rowsFund(part, true, true) : rowsSort(part, S.grp);
    if (opts.embedded) return `<div class="lay2">${innerWidth >= 1000 ? sideFilters(tab, f) : ""}<div style="min-width:0"><div class="bar2">${segB("data-st", f.stand || "", [["", "im Sortiment"], ["neu", "neu"], ["letzte", "letzte Chance"], ["weg", "ausgelistet"]])}${segB("data-srtpick", S.sort.sort, [["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["chg", "Zuletzt geändert"]])}</div>${extraToks("sort", f, ["stand"])}<p class="cnt">${cnt} am ${fD(S.asof)}</p>${body}${moreBtn(nUnits)}</div></div>`;
    return `<div class="lay" style="margin-top:14px">${innerWidth >= 1000 && !opts.noSide ? sideFilters(tab, f) : ""}<div style="min-width:0">${filterBar(tab, f)}<p class="cnt">${cnt}${tab === "sort" ? ` · von ${nf(S.kat.items.filter((a) => !a.stub && !a.gone).length)} erfassten` : ""}</p>
      ${g ? `<div class="gp"><b>Was ist ein guter Preis?</b> ${g.full ? "Seit Beginn der Erfassung" : "Unter den aktuellen Angeboten"} passten ${nf(g.n)} Angebote zu dieser Suche. Das günstigste Viertel lag unter <b>${eur(g.q1)}</b>, das günstigste bei ${eur(g.lo)}.${g.dw != null ? ` Ein Angebot war meist nach ${g.dw} Tagen weg.` : ""}</div>` : ""}
      <div class="mainlist">${body}</div>${moreBtn(nUnits)}</div></div>`;
  }
  // Kern-Details eines Sortimentsartikels – auf jeder Artikel-, Angebots- und Produktseite gleich
  function coreFacts(a, extra = "") {
    if (!a) return extra ? `<dl class="kv">${extra}</dl>` : "";
    const D = S.details?.get(a.id), F = S.facets, dOk = D?.dv === "2", people = dOk ? F?.ppl.get(a.id) || (D.designer ? [D.designer] : []) : [];
    const missMine = S.rng ? MINE().filter((m) => carries(a, m) === false) : [];
    return `${D?.desc ? `<p class="kd" style="margin:12px 0 0;max-width:62ch;color:var(--ink2)">${esc(D.desc)}</p>` : ""}
      <dl class="kv">${extra}<dt>Design</dt><dd>${people.length && !IOS.test(people[0]) ? people.map((n) => `<button class="lnk" data-desfilter="${esc(n)}">${esc(n)}</button> ${followBtn("des", n)}`).join(", ") + (D?.designer && people.join("/") !== D.designer ? ` <span class="kd">(bei IKEA: ${esc(D.designer)})</span>` : "") : dOk ? "<span class='kd'>kein Name genannt (IKEA of Sweden)</span>" : D ? "<span class='kd'>wird neu geprüft</span>" : "<span class='kd'>noch nicht abgerufen</span>"}</dd>
        ${D?.material ? `<dt>Material</dt><dd>${esc(D.material)}</dd>` : ""}<dt>Farbe/Größe</dt><dd>${esc(ausOf(a) || "–")}${a.nvar > 1 ? ` <span class="kd">· ${a.nvar} Farben/Größen insgesamt</span>` : ""}</dd>${D && (D.w || D.h || D.d) ? `<dt>Maße</dt><dd>${esc([D.w && `B ${D.w}`, D.h && `H ${D.h}`, D.d && `T ${D.d}`].filter(Boolean).join(" · "))}</dd>` : ""}${D?.kg ? `<dt>Gewicht</dt><dd>${esc(D.kg.replace(".", ","))} kg verpackt${+D.pk > 1 ? ` <span class="kd">· ${D.pk} Pakete</span>` : ""}</dd>` : ""}
        
        <dt>${a.isSet ? "Set aus" : "Serie"}</dt><dd>${a.sers.map((n) => `<button class="lnk" data-go="#/gruppe?t=serie&n=${encodeURIComponent(n)}">${esc(n)}</button>`).join(" + ")}${a.isSet ? ` <span class="kd">· gemeinsames Angebot, keine eigene Serie</span>` : ""}</dd>
        ${a.colls.length ? `<dt>Kollektion</dt><dd>${a.colls.map((n) => `<button class="lnk" data-go="#/gruppe?t=koll&n=${encodeURIComponent(n)}">${esc(n)}</button>`).join(", ")}</dd>` : ""}
        <dt>Bewertung</dt><dd>${a.rcount ? `${String(a.rating).replace(".", ",")} von 5 · ${nf(a.rcount)} Stimmen` : "–"}</dd><dt>Im Sortiment</dt><dd>${a.first ? `seit ${fD(day(a.first))}` : "schon vor Beginn der Erfassung"}${a.gone ? ` · <span class="up">ausgelistet am ${fD(day(a.gone))}</span>` : ""}${a.last && !a.gone ? " · <b>letzte Chance</b>" : ""}</dd>
        </dl>`;
  }
  function pageArticle(a) {
    const prods = S.kat.items.filter((x) => !x.stub && x.pk === a.pk);
    const now = fundNow().get(a.no) || [], all = fundAll().get(a.no) || [], c = lastChg(a), D = S.details?.get(a.id), F = S.facets;
    const people = D?.dv === "2" ? F?.ppl.get(a.id) || (D.designer ? [D.designer] : []) : [];
    const missMine = S.rng ? MINE().filter((m) => carries(a, m) === false) : [];
    const gallery = [...new Set([a.img, a.ctx, ...((D?.imgs || "").split("|"))].filter(Boolean))].slice(0, 8);
    const yes = S.rng ? S.rng.st.filter((s) => carries(a, s.id)) : [], no = S.rng ? S.rng.st.filter((s) => carries(a, s.id) === false) : [];
    const show = !no.length ? ["", []] : yes.length <= no.length ? ["nur erhältlich in", yes] : ["nicht erhältlich in", no];
    const onePer = (l) => { const m = new Map(); for (const x of l) if (!m.has(x.pk) || (m.get(x.pk).gone && !x.gone)) m.set(x.pk, x); return [...m.values()]; };
    const serOther = onePer(S.kat.items.filter((x) => !x.stub && !x.gone && x.sers.includes(seriesOf(a)) && x.pk !== a.pk)).sort((x, y) => x.price - y.price);
    const bandSer = serOther.length ? band(`Serie ${esc(seriesOf(a))}`, `${nf(serOther.length)} weitere Produkte`, serOther.map((x) => cellA(x)), `data-go="#/gruppe?t=serie&n=${encodeURIComponent(seriesOf(a))}"`) : "";
    const dn = people.find((n) => !IOS.test(n)), desOther = dn ? onePer(S.kat.items.filter((x) => !x.stub && !x.gone && !x.sers.includes(seriesOf(a)) && (F.ppl.get(x.id) || []).includes(dn))).sort((x, y) => (y.rcount || 0) - (x.rcount || 0)) : [];
    const bandDes = desOther.length ? band(`Mehr von ${esc(dn)}`, `${nf(desOther.length)} Produkte aus anderen Serien · meist bewertet zuerst`, desOther.map((x) => cellA(x)), `data-go="#/gruppe?t=des&n=${encodeURIComponent(dn)}"`) : "";
    return `<button class="back" data-back>← zurück</button>
      <div class="art3 v2"><div class="a1"><div class="big" id="bigimg">${img(a.img ? `${K_IMG}${a.img}?f=s` : "")}</div>${gallery.length > 1 ? `<div class="alts" role="group" aria-label="Fotos">${gallery.map((g2, i) => `<button data-gal="${esc(`${K_IMG}${g2}?f=s`)}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}">${img(`${K_IMG}${g2}?f=xxs`)}</button>`).join("")}</div>` : ""}</div><div class="a2">
        <div class="crumb"><button class="lnk" data-crumb="">Sortiment</button> › <button class="lnk" data-crumb="${esc(JSON.stringify({ bereich: [a.top] }))}">${esc(a.top)}</button>${a.sub ? ` › <button class="lnk" data-crumb="${esc(JSON.stringify({ bereich: [a.top], sub: [a.sub] }))}">${esc(a.sub)}</button>` : ""}${a.sub2 ? ` › <button class="lnk" data-crumb="${esc(JSON.stringify({ bereich: [a.top], sub: [a.sub], sub2: [a.sub2] }))}">${esc(a.sub2)}</button>` : ""} · Art. ${fNo(a.no)}${a.coll ? ` · <button class="lnk" data-crumb="${esc(JSON.stringify({ coll: [a.coll], stand: "auch" }))}">Kollektion ${esc(a.coll)}</button>` : ""}</div><h1>${esc(a.name)} ${favBtn(a.no, a.name)}${bellBtn(a.no, a.name)}</h1><div class="kd2">${esc(a.kind)}${a.measure ? `, ${esc(a.measure)}` : ""}</div>
        <div class="bigpr">${pr(a.price)}</div>${ikTags(a).length ? `<div class="ikt">${ikTags(a).map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}${a.prev ? `<div class="dn">reduziert, vorher ${eur(a.prev)}${a.vto ? ` · gilt bis ${fD(a.vto)}` : ""}</div>` : c ? `<div class="${c.to < c.from ? "dn" : "up"}">${c.to < c.from ? "gesenkt" : "erhöht"} am ${fD(c.d)} von ${eur(c.from)}</div>` : `<div class="kd">Preis seit Beginn der Erfassung unverändert</div>`}
        ${prods.length > 1 ? `<div class="alts" role="group" aria-label="Farben und Größen">${prods.map((x) => `<button data-go="#/artikel?id=${encodeURIComponent(x.id)}" aria-pressed="${x.id === a.id}" title="${esc(ausOf(x))}">${img(x.thumb, ausOf(x))}</button>`).join("")}</div><div class="kd">${esc(ausOf(a))} · ${prods.length} von ${Math.max(prods.length, a.nvar || 0)} Farben/Größen erfasst</div>` : ""}
        ${now.length ? `<div class="hint"><b>Gerade ${now.length} ${now.length === 1 ? "Angebot" : "Angebote"} in der Fundgrube</b> ab ${eur(Math.min(...now.map((o) => o.price)))}${now.some((o) => isMine(o.mid)) ? `, davon ${now.filter((o) => isMine(o.mid)).length} in deinen Märkten` : ""}. <button data-scroll="fg">ansehen</button></div>` : ""}
        ${intlHint(a)}
        <div class="btns"><a class="btn" href="${K_P}${esc(a.slug)}/" target="_blank" rel="noopener">Bei IKEA ansehen ↗</a></div></div><div class="a3"><div class="adet"><div class="h"><h2>Details</h2></div>${coreFacts(a)}</div><div class="h"><h2>Preis und Fundgrube</h2><span class="kd">${a.ph.length - 1} Preisänderung${a.ph.length === 2 ? "" : "en"} · ${all.length} ${all.length === 1 ? "Fundgrube-Angebot" : "Fundgrube-Angebote"}${S.repo.archive ? "" : " (Archiv lädt)"}</span></div>${timeline(a, all)}</div></div>
      <div class="artlo1"><div class="sec"><div class="two"><div><div class="h2"><h2>Wo es den Artikel gibt</h2><span class="kd">${S.rng && a.nMk != null ? "" : "noch nicht gemessen"}</span></div>${S.rng && a.nMk != null ? `${avPick(a)}${show[0] ? `<p style="margin:6px 0 0;line-height:1.7"><span class="kd">${show[0]}:</span> ${show[1].map((s) => `<button class="${isMine(s.id) ? "lnk" : ""}" data-go="#/markt?id=${encodeURIComponent(s.id)}" style="${isMine(s.id) ? "" : "color:var(--ink2)"}">${esc(s.name)}</button>`).join(", ")}</p>` : `<p class="kd" style="margin:6px 0 0">in allen gemessenen Märkten erhältlich</p>`}` : ""}</div>
        <div id="fg"><div class="h2"><h2>In der Fundgrube</h2></div><p class="sub">${now.length ? "aktuell, deine Märkte und günstigste zuerst" : "gerade kein Angebot"}</p>${now.length ? `${sortCtl("art-now", "fund", "markt")}${rowsFund(ssort(now, "art-now", "fund", "markt"), false)}` : ""}${all.length > now.length ? `<p class="kd" style="margin-top:8px">Früher: ${all.length - now.length} ${all.length - now.length === 1 ? "Angebot" : "Angebote"}, ${eur(Math.min(...all.map((o) => o.price)))} bis ${eur(Math.max(...all.map((o) => o.price)))}, meist in ${[...all.reduce((m, o) => m.set(o.market, (m.get(o.market) || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => esc(x[0])).join(" und ")}. <button class="lnk" data-go="#/produkt?art=${a.no}">alle ansehen</button></p>` : ""}</div></div></div></div>
      ${worldMap(a)}${bandSer}${bandDes}`;
  }
  function pageProduct(no) {   // Artikelnummer aus der Fundgrube, auch ohne Eintrag im Sortiment
    const a = S.kat.byNo.get(no), all = (fundAll().get(no) || []).slice().sort((x, y) => (x.active === y.active ? (y.first_seen || "").localeCompare(x.first_seen || "") : y.active - x.active)), ref = all[0];
    if (!ref && !a) return `<button class="back" data-back>← zurück</button><h1>Nichts gefunden</h1><p class="kd">Zur Artikelnummer ${fNo(no)} gibt es weder einen Sortimentseintrag noch ein Fundgrube-Angebot.</p>`;
    const nm = a ? a.name : ref.title, kd = a ? a.kind : ref.product_description;
    return `<button class="back" data-back>← zurück</button><div class="top2"><div class="big">${img(a ? `${K_IMG}${a.img}?f=s` : ref?.image ? `${ref.image}?f=s` : "")}</div><div><div class="crumb">${a ? "Sortiment" : "in den Sortimentsdaten noch nicht erfasst"} · Art. ${fNo(no)}</div><h1>${esc(nm)} ${favBtn(no, nm)}</h1><div class="kd2">${esc(kd || "")}</div>
      ${intlHint(a)}${coreFacts(a, "")}<dl class="kv"><dt>Fundgrube</dt><dd>${all.filter((o) => o.active).length} aktuell · ${all.length} insgesamt${S.repo.archive ? "" : " (Archiv lädt)"}</dd>${all.length ? `<dt>Preise</dt><dd>${eur(Math.min(...all.map((o) => o.price)))} bis ${eur(Math.max(...all.map((o) => o.price)))}</dd><dt>Märkte</dt><dd>${new Set(all.map((o) => o.mid)).size}</dd>` : ""}</dl>${a ? `<div class="btns"><button class="btn pri" data-go="#/artikel?id=${encodeURIComponent(a.id)}">Artikel im Sortiment</button></div>` : ""}</div></div>
      <div class="sec"><div class="h"><h2>Alle Angebote dieses Artikels</h2>${sortCtl("art-off", "fund")}${vsw("art")}</div>${timeline(a, all)}${offList(ssort(all, "art-off", "fund"), "art", false)}</div>`;
  }
  function pageOffer(o) {
    const a = o.art, all = (fundAll().get(o.no) || []).filter((x) => x.id !== o.id).sort((x, y) => (y.first_seen || "").localeCompare(x.first_seen || ""));
    const nm = a ? a.name : o.title;
    return `<button class="back" data-back>← zurück</button>
      <div class="top2"><div class="big">${img(o.image ? `${o.image}?f=s` : a ? `${K_IMG}${a.img}?f=s` : "")}</div><div>
        <div class="crumb">Fundgrube › <button class="lnk" data-go="#/markt?id=${encodeURIComponent(o.mid)}">${esc(o.market)}</button> · ${o.active ? (o.base ? "seit Beginn der Erfassung" : `eingestellt ${ago(o.age)}`) : `${o.base ? "seit Beginn" : fD(o.start)} bis ${fD(o.end)}, nicht mehr da`}</div><h1>${esc(nm)} ${favBtn(o.no, nm)}</h1><div class="kd2">${esc(a ? a.kind : o.product_description || "")}${a ? ` · ${esc(ausOf(a))}` : ""}</div>
        ${o.active ? staleNote([o.mid]) : ""}<div class="bigpr">${pr(o.price)}</div><div>regulär ${eur(o.orig)}${o.disc != null ? ` · <span class="dn">−${o.disc} %</span>` : ""}${a && Math.abs(a.price - (o.orig || 0)) > 0.01 ? ` · heute im Sortiment ${eur(a.price)}` : ""}</div>${intlHint(a)}
        <dl class="kv"><dt>Markt</dt><dd><button class="lnk" data-go="#/markt?id=${encodeURIComponent(o.mid)}">${esc(o.market)}</button>${isMine(o.mid) ? " · einer deiner Märkte" : ""}</dd><dt>Zustand</dt><dd>${esc(o.condition || "–")}${o.condition_description ? `<div class="kd">${esc(o.condition_description)}</div>` : ""}</dd><dt>Grund</dt><dd>${esc(o.reason_discount || "–")}</dd>${o.offer_description ? `<dt>Beschreibung</dt><dd>${esc(o.offer_description)}</dd>` : ""}${o.additional_info ? `<dt>Hinweis</dt><dd>${esc(o.additional_info)}</dd>` : ""}<dt>Artikel</dt><dd>${fNo(o.no)}${!a ? ` · <span class="kd">${S.kat?.failed ? "Sortiment nicht geladen" : "in den Sortimentsdaten noch nicht erfasst"}</span>` : a.gone ? " · <span class='up'>ausgelistet</span>" : ""}</dd><dt>Angebot</dt><dd class="tn">${esc(o.offer_number || "")}</dd></dl>${a ? `<h2 style="margin-top:18px">Zum Artikel</h2>${coreFacts(a)}` : ""}
        <div class="btns">${a ? `<button class="btn pri" data-go="#/artikel?id=${encodeURIComponent(a.id)}">Artikel im Sortiment</button>` : ""}${o.link ? `<a class="btn" href="${esc(o.link)}" target="_blank" rel="noopener">Bei IKEA ansehen ↗</a>` : ""}</div></div></div>
      <div class="sec"><div class="h"><h2>Dieser Artikel in der Fundgrube</h2><span class="kd">${all.length + 1} Angebote · ${new Set([o, ...all].map((x) => x.mid)).size} Märkte${S.repo.archive ? "" : " · Archiv lädt"}</span>${all.length ? sortCtl("art-off", "fund") + vsw("art") : ""}</div>${timeline(a, [o, ...all])}${all.length ? offList(ssort(all, "art-off", "fund"), "art", false) : ""}</div>`;
  }
  function pageMarket(id) {
    const name = nameOf(id), fa = FA().filter((o) => o.mid === id), fh = () => `<div style="max-width:640px;margin-top:6px">${hintRow("Fundgrube", fa.length ? `<b>${nf(fa.length)} Angebote</b> hier` : "gerade kein Angebot", fa.length ? "ansehen" : "", "#/fundgrube").replace(`data-go="#/fundgrube"`, `data-go="#/fundgrube" data-pre="markt:${esc(id)}"`)}</div>`, items = S.kat.items.filter((a) => !a.stub && !a.gone), R = S.rng, s = R?.byId[id];
    let top = "";
    if (s) {
      const carr = items.filter((a) => carries(a, id)), share = carr.length / Math.max(1, items.filter((a) => carries(a, id) !== null).length);
      const ranks = R.st.map((x) => [x.id, items.filter((a) => carries(a, x.id)).length]).sort((a, b) => b[1] - a[1]), rank = ranks.findIndex((r) => r[0] === id) + 1;
      const missing = items.filter((a) => carries(a, id) === false && a.nKn >= 10 && a.nMk / a.nKn >= 0.8).sort((a, b) => b.nMk - a.nMk), rare = items.filter((a) => carries(a, id) && a.nMk <= 3).sort((a, b) => a.nMk - b.nMk);
      const cmp = S.cmp && S.cmp !== id && R.byId[S.cmp] ? S.cmp : R.st.find((x) => x.id !== id)?.id;
      const onlyHere = items.filter((a) => carries(a, id) && carries(a, cmp) === false), onlyThere = items.filter((a) => carries(a, id) === false && carries(a, cmp));
      const tops = [...new Set(items.map((a) => a.top))];
      top = `<div class="nums"><div><b class="tn">${Math.round(share * 100)} %</b><span>des Sortiments (${nf(carr.length)} Artikel)</span></div><div><b class="tn">Platz ${rank}</b><span>von ${R.st.length} Märkten nach Zahl der geführten Artikel</span></div><div><b class="tn">${nf(fa.length)}</b><span>Angebote in der Fundgrube</span></div><div><b class="tn">${nf(fa.filter((o) => !o.base && o.age < 7).length)}</b><span>neue Angebote in 7 Tagen</span></div></div>
        ${fh()}<div class="sec"><div class="h"><h2>Bereiche</h2><span class="kd">Anteil der Artikel, die dieser Markt führt · Fundgrube aktuell</span></div>${stab("mkb", [{ k: "t", l: "Bereich" }, { k: "p", l: "führt", num: 1, bar: 1, fmt: (v) => `${v} %` }, { k: "n", l: "Artikel hier", num: 1, fmt: (v, r) => `${nf(v)} von ${nf(r.of)}`, cls: "hide" }, { k: "f", l: "Fundgrube", num: 1, fmt: nf }], tops.map((t) => { const l = items.filter((a) => a.top === t && carries(a, id) !== null), h = l.filter((a) => carries(a, id)).length; return { t, p: l.length ? Math.round(h / l.length * 100) : 0, n: h, of: l.length, f: fa.filter((o) => o.top === t).length }; }).filter((r) => r.of || r.f), { def: "p" })}</div>
        <div class="cols2"><div class="sec"><div class="h"><h2>Fehlt hier, gibt es fast überall</h2><span class="kd">${nf(missing.length)} Artikel · in mind. 80 % der Märkte</span>${sortCtl("mk-miss", "sort", "verb")}${vsw("markt")}</div>${missing.length ? artList(ssort(missing, "mk-miss", "sort").slice(0, S.more["mk-miss"] ? 60 : 12), "markt") + (missing.length > 12 ? `<button class="lnk" data-more="mk-miss">${S.more["mk-miss"] ? "weniger" : `mehr zeigen (${nf(Math.min(60, missing.length))})`}</button>` : "") : `<p class="kd">Nichts.</p>`}</div>
        <div class="sec"><div class="h"><h2>Gibt es hier, aber kaum anderswo</h2><span class="kd">${nf(rare.length)} Artikel · höchstens 3 Märkte</span>${sortCtl("mk-rare", "sort", "verb")}${vsw("markt")}</div>${rare.length ? artList(ssort(rare, "mk-rare", "sort").slice(0, S.more["mk-rare"] ? 60 : 12), "markt") + (rare.length > 12 ? `<button class="lnk" data-more="mk-rare">${S.more["mk-rare"] ? "weniger" : `mehr zeigen (${nf(Math.min(60, rare.length))})`}</button>` : "") : `<p class="kd">Nichts.</p>`}</div></div>
        <div class="sec"><div class="h"><h2>Vergleich mit <select id="cmp" data-cmp style="font:inherit;font-weight:700;border:0;border-bottom:2px solid var(--blue);color:var(--blue);background:none">${R.st.filter((x) => x.id !== id).sort((a, b) => a.name.localeCompare(b.name, "de")).map((x) => `<option value="${esc(x.id)}" ${x.id === cmp ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></h2><span class="kd">${nf(onlyHere.length)} nur hier · ${nf(onlyThere.length)} nur dort</span>${sortCtl("mk-cmp", "sort", "name")}${vsw("markt")}</div><div class="two"><div><p class="sub">nur in ${esc(name)}</p>${onlyHere.length ? (VK("markt") ? tiles(ssort(onlyHere, "mk-cmp", "sort").slice(0, 40), false) : mini(ssort(onlyHere, "mk-cmp", "sort").slice(0, 40))) : "<p class='kd'>–</p>"}</div><div><p class="sub">nur in ${esc(nameOf(cmp))}</p>${onlyThere.length ? (VK("markt") ? tiles(ssort(onlyThere, "mk-cmp", "sort").slice(0, 40), false) : mini(ssort(onlyThere, "mk-cmp", "sort").slice(0, 40))) : "<p class='kd'>–</p>"}</div></div></div>`;
    } else top = `<p class="kd">Sortiment dieses Markts noch nicht gemessen.</p>${fh()}`;
    return `<button class="back" data-back>← zurück</button><div class="crumb">Markt</div><h1 style="margin:2px 0 14px">${esc(name)}${isMine(id) ? `<small>einer deiner Märkte</small>` : ""}</h1>${staleNote([id])}${top}
      <div class="sec"><div class="h"><h2>Fundgrube hier</h2><button data-go="#/fundgrube" data-pre="markt:${esc(id)}">alle mit Filter öffnen</button>${sortCtl("mk-fund", "fund", "neu")}${vsw("markt")}</div>${offList(groupsOf(ssort(fa, "mk-fund", "fund", "neu")).slice(0, S.more["mk-fund"] ? 60 : 12).flat(), "markt")}${groupsOf(fa).length > 12 ? `<button class="lnk" data-more="mk-fund">${S.more["mk-fund"] ? "weniger" : `mehr zeigen (${nf(Math.min(60, groupsOf(fa).length))})`}</button>` : ""}</div>`;
  }
  // Designer-Netzwerk: Personen als Punkte, Linie = gemeinsame Artikel (dicker = mehr). Anordnung einmal berechnet (Kräfte-Simulation).
  function netData() {
    if (memo.has("net")) return memo.get("net");
    const F = S.facets, pairs = new Map(), arts = new Map();
    for (const a of S.kat.items) { if (a.stub || a.gone) continue; const ps = F.ppl.get(a.id) || []; for (const n of ps) arts.set(n, (arts.get(n) || 0) + 1); if (ps.length < 2) continue;
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const [x, y] = [ps[i], ps[j]].sort(), k = x + "\u0001" + y, e = pairs.get(k) || { a: x, b: y, n: 0, series: new Set(), colls: new Set(), ids: [] }; e.n++; e.series.add(a.name); if (a.coll) e.colls.add(a.coll); e.ids.push(a.id); pairs.set(k, e); } }
    const edges = [...pairs.values()].sort((p, q) => q.n - p.n), names = [...new Set(edges.flatMap((e) => [e.a, e.b]))];
    // Kräfte-Simulation, deterministisch
    const N = names.length, ix = new Map(names.map((n, i) => [n, i])), P = names.map((_, i) => ({ x: Math.cos(i * 2.399) * (50 + i * 3), y: Math.sin(i * 2.399) * (50 + i * 3), vx: 0, vy: 0 }));
    for (let it = 0; it < 320; it++) {
      const al = 1 - it / 320;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) { const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = Math.max(dx * dx + dy * dy, 25), f = 2600 / d2 * al; P[i].vx += dx * f / Math.sqrt(d2); P[i].vy += dy * f / Math.sqrt(d2); P[j].vx -= dx * f / Math.sqrt(d2); P[j].vy -= dy * f / Math.sqrt(d2); }
      for (const e of edges) { const i = ix.get(e.a), j = ix.get(e.b), dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, d = Math.sqrt(dx * dx + dy * dy) || 1, f = (d - 110) * 0.02 * al * Math.min(3, 1 + Math.log(e.n)); P[i].vx += dx / d * f; P[i].vy += dy / d * f; P[j].vx -= dx / d * f; P[j].vy -= dy / d * f; }
      for (const q of P) { q.vx -= q.x * 0.004 * al; q.vy -= q.y * 0.004 * al; q.x += q.vx; q.y += q.vy; q.vx *= 0.55; q.vy *= 0.55; }
    }
    // Namen dürfen sich nicht überlagern: Textflächen so lange auseinanderschieben, bis keine sich mehr überschneiden
    const mxA = Math.max(1, ...names.map((n) => arts.get(n) || 1)), FS = (n) => 13 + 17 * Math.sqrt((arts.get(n) || 1) / mxA);
    const box = names.map((n) => ({ w: n.length * FS(n) * 0.58 + 8, h: FS(n) * 1.35 }));
    for (let it = 0; it < 400; it++) {
      let moved = false;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const dx = P[j].x - P[i].x, dy = P[j].y - P[i].y, ox = (box[i].w + box[j].w) / 2 - Math.abs(dx), oy = (box[i].h + box[j].h) / 2 - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        if (ox / box[i].w < oy / box[i].h) { const m = (ox / 2 + 0.5) * (dx < 0 ? -1 : 1); P[i].x -= m; P[j].x += m; } else { const m = (oy / 2 + 0.5) * (dy < 0 ? -1 : 1); P[i].y -= m; P[j].y += m; }
      }
      if (!moved) break;
    }
    const out = { names, edges, P, ix, arts, FS }; memo.set("net", out); return out;
  }
  // Namenswolke: Namen statt Punkte (größer = mehr Artikel), Linien = gemeinsame Artikel. Ziehen verschiebt, Mausrad/zwei Finger zoomen.
  function netSvg() {
    const D = netData(); if (!D.names.length) return `<p class="kd">Noch keine gemeinsamen Artikel erfasst.</p>`;
    const xs = D.P.map((q) => q.x), ys = D.P.map((q) => q.y), pad = 90;
    const vb = S.netVB || [Math.min(...xs) - pad, Math.min(...ys) - 40, Math.max(...xs) - Math.min(...xs) + 2 * pad, Math.max(...ys) - Math.min(...ys) + 80];
    const sel = S.netSel && D.ix.has(S.netSel) ? S.netSel : null, nb = new Set(sel ? D.edges.filter((e) => e.a === sel || e.b === sel).flatMap((e) => [e.a, e.b]) : []);
    const ed = S.netEdge != null ? D.edges[S.netEdge] : null;
    const mx = Math.max(...D.edges.map((e) => e.n)), w = (n) => 0.8 + 5 * Math.sqrt(n / mx), fs = D.FS;
    const on = (e) => (ed ? e === ed : sel ? e.a === sel || e.b === sel : false);
    const lines = D.edges.map((e, k) => { const p = D.P[D.ix.get(e.a)], q = D.P[D.ix.get(e.b)], hl = on(e), dim = (sel || ed) && !hl;
      return `<line x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}" stroke="${hl ? "var(--blue)" : "var(--ink)"}" stroke-opacity="${dim ? 0.06 : hl ? 0.9 : 0.22}" stroke-width="${w(e.n).toFixed(2)}"/><line class="hit" data-edge="${k}" x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${q.x.toFixed(1)}" y2="${q.y.toFixed(1)}"><title>${esc(e.a)} und ${esc(e.b)}: ${e.n} gemeinsame Artikel</title></line>`; }).join("");
    const names = D.names.map((n) => { const q = D.P[D.ix.get(n)], act = n === sel || (ed && (ed.a === n || ed.b === n)), dim = (sel && !nb.has(n)) || (ed && !act);
      return `<text data-net="${esc(n)}" x="${q.x.toFixed(1)}" y="${(q.y + fs(n) / 3).toFixed(1)}" text-anchor="middle" font-size="${fs(n).toFixed(1)}" class="${act ? "on" : ""}" opacity="${dim ? 0.25 : 1}">${esc(n)}<title>${esc(n)}: ${D.arts.get(n) || 0} Artikel</title></text>`; }).join("");
    let panel = `<p class="kd">Name antippen: Partner hervorheben. Linie antippen: gemeinsame Artikel zeigen. Ziehen verschiebt, zwei Finger oder Mausrad zoomen.${S.netVB ? ` <button class="lnk" data-netreset>Ansicht zurücksetzen</button>` : ""}</p>`;
    if (ed) {
      const its = ed.ids.map((id) => S.kat.byId.get(id)).filter(Boolean);
      panel = `<div class="netp"><b>${esc(ed.a)} und ${esc(ed.b)}</b> <span class="kd">${ed.n} gemeinsame Artikel</span> <button class="lnk" data-edge="">schließen</button>${tiles(its.slice(0, 60), false)}</div>`;
    } else if (sel) {
      const es = D.edges.filter((e) => e.a === sel || e.b === sel);
      panel = `<div class="netp"><b>${esc(sel)}</b> <span class="kd">${nf(D.arts.get(sel) || 0)} Artikel · ${es.length} Partner</span> <button class="lnk" data-desfilter="${esc(sel)}">Seite öffnen</button> ${followBtn("des", sel)} <button class="lnk" data-net="">Auswahl aufheben</button>
        <div class="tw"><table><tbody>${es.map((e) => { const o = e.a === sel ? e.b : e.a; return `<tr><td><button class="lnk" data-net="${esc(o)}">${esc(o)}</button></td><td class="r tn"><button class="lnk" data-edge="${D.edges.indexOf(e)}">${e.n} gemeinsame Artikel</button></td><td class="kd">${[...e.series].slice(0, 4).map(esc).join(", ")}</td></tr>`; }).join("")}</tbody></table></div></div>`;
    }
    return `<div class="net"><svg id="netsvg" viewBox="${vb.map((v) => v.toFixed(1)).join(" ")}" width="100%" role="img" aria-label="Designer und ihre Zusammenarbeiten">${lines}${names}</svg></div>${panel}`;
  }
  // Verschieben und Zoomen der Namenswolke ohne Neuzeichnen
  (() => {
    const pts = new Map(); let start = null, moved = false;
    const svgOf = (e) => e.target.closest && e.target.closest("#netsvg");
    const vbOf = (svg) => svg.getAttribute("viewBox").split(" ").map(Number);
    const setVB = (svg, vb) => { svg.setAttribute("viewBox", vb.map((v) => v.toFixed(1)).join(" ")); S.netVB = vb; };
    const zoomAt = (svg, f, cx, cy) => { const r = svg.getBoundingClientRect(), vb = vbOf(svg), px = vb[0] + (cx - r.left) / r.width * vb[2], py = vb[1] + (cy - r.top) / r.height * vb[3], w = Math.min(6000, Math.max(120, vb[2] * f)), h = vb[3] * (w / vb[2]); setVB(svg, [px - (px - vb[0]) * (w / vb[2]), py - (py - vb[1]) * (h / vb[3]), w, h]); };
    document.addEventListener("pointerdown", (e) => { const svg = svgOf(e); if (!svg) return; pts.set(e.pointerId, [e.clientX, e.clientY]); start = { vb: vbOf(svg), x: e.clientX, y: e.clientY, d: null }; moved = false; });
    document.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) return; const svg = $("#netsvg"); if (!svg) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const r = svg.getBoundingClientRect();
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (start.d == null) start.d = d; else { zoomAt(svg, start.d / d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); start.d = d; } moved = true; e.preventDefault(); return; }
      const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.abs(dx) + Math.abs(dy) > 4) moved = true; if (!moved) return;
      setVB(svg, [start.vb[0] - dx / r.width * start.vb[2], start.vb[1] - dy / r.height * start.vb[3], start.vb[2], start.vb[3]]); e.preventDefault(); }, { passive: false });
    const end = (e) => { pts.delete(e.pointerId); if (pts.size < 2 && start) start.d = null; };
    document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
    document.addEventListener("click", (e) => { if (moved && svgOf(e)) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    document.addEventListener("wheel", (e) => { const svg = svgOf(e); if (!svg) return; e.preventDefault(); zoomAt(svg, e.deltaY > 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY); }, { passive: false });
  })();
  // Kompakte Erkenntnis-Karte: Titel, wenige konkrete Artikel, Link zu allen
  const card = (title, kd, rows, more) => (!rows.length ? "" : `<div class="card"><div class="ch"><b>${title}</b><span class="kd">${kd}</span></div>${rows.length ? rows.map((r) => `<div class="cr" data-go="${esc(r.go)}">${r.img ? img(r.img) : "<span></span>"}<span class="cn">${r.l}</span><span class="cv tn">${r.v}</span></div>`).join("") : `<p class="kd">Keine.</p>`}${more ? `<button class="lnk" ${more}>alle zeigen</button>` : ""}</div>`);
  function pageAna(b) {
    const items = S.kat.items.filter((a) => !a.stub && a.type !== "SPR"), act = items.filter((a) => !a.gone), tops = [...new Set(items.map((a) => a.top))];
    const nav = [["wolke", "Produktwolke"], ["profil", "Länderprofile"], ["sortiment", "Sortiment"], ["preise", "Preise"], ["serien", "Serien"], ["kollektionen", "Kollektionen"], ["designer", "Designer"], ["maerkte", "Märkte"], ["fundgrube", "Fundgrube"], ["laender", "Länder"], ["exklusiv", "Nur dort, nur hier"], ["regionen", "Regionen"], ["spannen", "Preisspannen"], ["kaufkraft", "Kaufkraft & IKEA-Index"], ["neuwelt", "Neu weltweit"], ["farben", "Farben"]];
    const weeks = Array.from({ length: 26 }, (_, i) => dIso((25 - i) * 7)), wl = weeks.map(fS), inWeek = (d, i) => d && day(d) > (i ? weeks[i - 1] : dIso(26 * 7)) && day(d) <= weeks[i];
    const learning = !S.kat.meta?.baseline_until, aGo = (a) => `#/artikel?id=${encodeURIComponent(a.id)}`, nm = (a) => `<b>${esc(a.name)}</b> ${esc(a.kind)}`;
    const chg30 = (dir) => items.filter((a) => { const c = lastChg(a); return c && c.d >= dIso(30) && (dir < 0 ? c.to < c.from : c.to > c.from); }).sort((x, y) => dir * (chgPct(y) - chgPct(x)));
    const pct = (v) => `${v > 0 ? "+" : "−"}${Math.abs(Math.round(v))} %`;
    let body = "";
    let ovTree = "";
    if (b === "sortiment") {
      const down = chg30(-1).reverse().sort((x, y) => chgPct(x) - chgPct(y)), up = chg30(1).sort((x, y) => chgPct(y) - chgPct(x)), last = act.filter((a) => a.last), gone = items.filter((a) => a.gone && day(a.gone) >= dIso(30)).sort((x, y) => y.gone.localeCompare(x.gone));
      const offs = FA().filter((o) => (!MINE().length || isMine(o.mid)) && o.disc != null).sort((x, y) => y.disc - x.disc), og = groupsOf(offs).slice(0, 5);
      const cheapAb = S.intl ? act.map((a) => { const e = abroad(a).map((x) => ({ ...x, d: x.eur != null && a.price ? (x.eur / a.price - 1) * 100 : null })).filter((x) => x.d != null).sort((p, q) => p.d - q.d)[0]; return e ? { a, e } : null; }).filter((x) => x && x.e.d <= -25 && x.a.price >= 20).sort((p, q) => (p.e.eur - p.a.price) - (q.e.eur - q.a.price)) : [];
      const newA = learning ? [] : act.filter((a) => a.first && day(a.first) >= dIso(30)).sort((x, y) => y.first.localeCompare(x.first));
      const useIkea = S.ovIkea && act.some((a) => a.hfb), lvl1 = (a) => (useIkea ? a.hfb || "ohne Angabe" : a.top), lvl2 = (a) => (useIkea ? a.pa || "ohne Angabe" : a.sub || "ohne Unterkategorie");
      const groups = [...act.reduce((m, a) => m.set(lvl1(a), [...(m.get(lvl1(a)) || []), a]), new Map())].sort((x, y) => y[1].length - x[1].length);
      const famChips = (l) => { const m = l.reduce((mm, a) => mm.set(a.name, (mm.get(a.name) || 0) + 1), new Map()); return [...m].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([n, c]) => `<button class="pill2" data-crumb="${esc(JSON.stringify({ q: n }))}">${esc(n)} <small>${c}</small></button>`).join("") + (m.size > 12 ? ` <span class="kd">+${m.size - 12}</span>` : ""); };
      ovTree = `
        <div class="sec"><div class="h"><h2>Das Sortiment im Überblick</h2><span class="kd">${nf(act.length)} Artikel · ${nf(nSer(act))} Serien · antippen öffnet das Sortiment</span>${act.some((a) => a.hfb) ? `<span class="seg"><button data-ov="0" aria-pressed="${!useIkea}">Website</button><button data-ov="1" aria-pressed="${useIkea}">IKEA-Bereiche</button></span>` : ""}</div>
        <div class="cols">${groups.map(([g1, l]) => { const subs = [...l.reduce((m, a) => m.set(lvl2(a), [...(m.get(lvl2(a)) || []), a]), new Map())].sort((x, y) => y[1].length - x[1].length);
          return `<details class="ovd"><summary><b>${esc(g1)}</b> <span class="kd">${nf(l.length)} Artikel · ${nf(nSer(l))} Serien · ${eur0(qn(l.map((a) => a.price), 0.5))} im Median</span></summary><table class="ov"><tbody>${subs.map(([g2, l2]) => `<tr><td class="n"><button class="lnk" data-crumb="${esc(JSON.stringify(useIkea ? { q: "" } : { bereich: [g1], sub: [g2] }))}">${esc(g2)}</button><div class="kd">${nf(l2.length)} Artikel</div></td><td>${famChips(l2)}</td></tr>`).join("")}</tbody></table></details>`; }).join("")}</div></div>`;
    }
    if (b === "sortiment") {
      const up = weeks.map((_, i) => items.filter((a) => inWeek(a.first, i)).length), down = weeks.map((_, i) => items.filter((a) => inWeek(a.gone, i)).length);
      const rows = tops.map((t) => { const l = items.filter((a) => a.top === t), la = l.filter((a) => !a.gone); return { t, n: la.length, ser: new Set(la.map((a) => a.name)).size, neu: learning ? null : l.filter((a) => a.first && day(a.first) >= dIso(90)).length, weg: l.filter((a) => a.gone).length, med: qn(la.map((a) => a.price), 0.5), sets: la.filter((a) => a.type === "SPR").length, last: la.filter((a) => a.last).length }; }).filter((r) => r.n);
      body = `<div class="nums"><div><b class="tn">${nf(act.length)}</b><span>Artikel im Sortiment</span></div><div><b class="tn">${nf(nSer(act))}</b><span>Serien</span></div><div><b class="tn">${learning ? "–" : "+" + nf(items.filter((a) => a.first).length)}</b><span>${learning ? "neu: erst nach der Anlernphase" : "neu seit Ende der Anlernphase"}</span></div><div><b class="tn">${nf(items.filter((a) => a.gone).length)}</b><span>ausgelistet seit Beginn</span></div></div>
        <div class="cols2"><div class="sec"><div class="h"><h2>Bereiche</h2><span class="kd">Spalte antippen sortiert, nochmal antippen kehrt um</span></div>${stab("bereiche", [{ k: "t", l: "Bereich" }, { k: "n", l: "Artikel", num: 1, bar: 1, fmt: nf }, { k: "ser", l: "Serien", num: 1, fmt: nf }, { k: "med", l: "Median-Preis", num: 1, fmt: (v) => eur0(v), cls: "hide" }, { k: "neu", l: "neu (90 T.)", num: 1, fmt: (v) => (v == null ? "–" : nf(v)), cls: "hide" }, { k: "weg", l: "ausgelistet", num: 1, fmt: nf, cls: "hide" }, { k: "last", l: "letzte Chance", num: 1, fmt: nf, cls: "hide" }, { k: "sets", l: "Sets", num: 1, fmt: nf, cls: "hide" }], rows, { def: "n", go: (r) => `#/sortiment?bereich=${encodeURIComponent(r.t)}` })}</div>
        <div class="sec"><h2>Zu- und Abgänge je Woche</h2><p class="sub">oben neu erschienene, unten ausgelistete Artikel${learning ? " · neu erst nach der Anlernphase" : ""}</p>${weekBars(up, down, wl)}</div></div>`;
      body += ovTree;
    } else if (b === "preise") {
      const cuts = chg30(-1).filter((a) => lastChg(a).d >= dIso(14));
      const rows = tops.map((t) => { const ps = act.filter((a) => a.top === t).map((a) => a.price); return { t, n: ps.length, lo: ps.length ? Math.min(...ps) : null, q1: qn(ps, 0.25), med: qn(ps, 0.5), q3: qn(ps, 0.75), hi: ps.length ? Math.max(...ps) : null, d: items.filter((a) => a.top === t && lastChg(a)?.d >= dIso(30) && lastChg(a).to < lastChg(a).from).length, u: items.filter((a) => a.top === t && lastChg(a)?.d >= dIso(30) && lastChg(a).to > lastChg(a).from).length }; }).filter((r) => r.n);
      body = `<div class="nums"><div><b class="tn">${eur0(qn(act.map((a) => a.price), 0.5))}</b><span>Median-Preis aller Artikel</span></div><div><b class="tn">${nf(act.filter((a) => a.prev).length)}</b><span>mit Vorher-Preis (reduziert)</span></div><div><b class="tn">${nf(chg30(-1).length)}</b><span>Preissenkungen in 30 Tagen</span></div><div><b class="tn">${nf(chg30(1).length)}</b><span>Preiserhöhungen in 30 Tagen</span></div></div>
        <div class="cols2"><div class="sec"><h2>Preise je Bereich</h2><p class="sub">jeder Punkt ein Artikel · Strich = Median · rechts Median und Spanne in Euro</p>${strip(tops.map((t) => ({ l: t, items: act.filter((a) => a.top === t) })).filter((g) => g.items.length).sort((a, b2) => qn(b2.items.map((x) => x.price), 0.5) - qn(a.items.map((x) => x.price), 0.5)))}</div>
        <div class="sec"><div class="h"><h2>Preisstufen je Bereich</h2><span class="kd">„unteres Viertel“: so viel kostet höchstens ein Viertel der Artikel</span></div>${stab("preise", [{ k: "t", l: "Bereich" }, { k: "n", l: "Artikel", num: 1, fmt: nf, cls: "hide" }, { k: "lo", l: "ab", num: 1, fmt: eur0 }, { k: "q1", l: "unteres Viertel", num: 1, fmt: eur0, cls: "hide" }, { k: "med", l: "Median", num: 1, fmt: eur0 }, { k: "q3", l: "oberes Viertel", num: 1, fmt: eur0, cls: "hide" }, { k: "hi", l: "bis", num: 1, fmt: eur0 }, { k: "d", l: "gesenkt (30 T.)", num: 1, fmt: nf }, { k: "u", l: "erhöht (30 T.)", num: 1, fmt: nf }], rows, { def: "med", go: (r) => `#/sortiment?bereich=${encodeURIComponent(r.t)}` })}</div></div>
        <div class="cols2"><div class="sec"><h2>Preisänderungen je Woche</h2><p class="sub">oben gesenkt, unten erhöht · Zahl der Artikel</p>${weekBars(weeks.map((_, i) => items.filter((a) => a.ph.slice(1).some(([t, v], k) => inWeek(t, i) && v < a.ph[k][1])).length), weeks.map((_, i) => items.filter((a) => a.ph.slice(1).some(([t, v], k) => inWeek(t, i) && v > a.ph[k][1])).length), wl, { a: "gesenkt", b: "erhöht" })}</div>
        <div class="sec"><div class="h"><h2>Preissenkungen der letzten 14 Tage</h2><span class="kd">${nf(cuts.length)} Artikel</span>${sortCtl("an-cuts", "sort", "senk")}${vsw("ana")}</div>${cuts.length ? artList(ssort(cuts, "an-cuts", "sort", "senk").slice(0, S.more.cuts ? 200 : 24), "ana") + (cuts.length > 24 ? `<button class="lnk" data-more="cuts">${S.more.cuts ? "weniger" : `alle ${nf(cuts.length)} zeigen`}</button>` : "") : "<p class='kd'>Keine.</p>"}</div></div>`;
    } else if (b === "serien") {
      const m = items.reduce((mm, a) => { for (const n of a.sers) mm.set(n, [...(mm.get(n) || []), a]); return mm; }, new Map());
      const rows = [...m].map(([n, l]) => { const la = l.filter((a) => !a.gone), ps = la.map((a) => a.price); return { n, l, art: la.length, prod: new Set(la.map((a) => a.pk)).size, neu: l.filter((a) => a.first).length, weg: l.filter((a) => a.gone).length, lo: ps.length ? Math.min(...ps) : null, hi: ps.length ? Math.max(...ps) : null, top: la[0]?.top || l[0].top, img: (la.find((a) => a.thumb) || l[0]).thumb }; }).filter((r) => isSer(r.n) || r.l.length > 1);
      body = `<p class="sub" style="font-size:14px;color:var(--ink2);max-width:70ch">Eine Serie sind alle Artikel mit demselben IKEA-Namen, etwa STOCKHOLM, auch über mehrere Kollektionen hinweg. Als Serie zählt ein Name erst ab zwei Artikelnummern; Einzelstücke sind keine Serie.</p>
        <div class="sec"><div class="h"><h2>Alle Serien</h2><span class="kd">${nf(rows.length)} Serien · Spalte antippen sortiert</span>${vsw("ana")}</div>${VK("ana") ? gTiles(rows.slice().sort((a, b2) => b2.art - a.art).slice(0, 60).map((r) => ({ l: r.n, s: `${nf(r.art)} Artikel · ${r.prod} Produkte`, img: r.img, go: `#/gruppe?t=serie&n=${encodeURIComponent(r.n)}`, p: r.lo != null ? `${eur0(r.lo)}–${eur0(r.hi)}` : "" })))
          : stab("serien", [{ k: "n", l: "Serie", fmt: (v) => `<b>${esc(v)}</b>` }, { k: "art", l: "Artikel", num: 1, bar: 1, fmt: nf }, { k: "prod", l: "Produkte", num: 1, fmt: nf }, { k: "lo", l: "ab", num: 1, fmt: eur0 }, { k: "hi", l: "bis", num: 1, fmt: eur0, cls: "hide" }, { k: "neu", l: "neu", num: 1, fmt: nf, cls: "hide" }, { k: "weg", l: "ausgelistet", num: 1, fmt: nf, cls: "hide" }, { k: "top", l: "Bereich", cls: "hide" }], rows, { def: "art", lim: 40, go: (r) => `#/gruppe?t=serie&n=${encodeURIComponent(r.n)}` })}</div>
        `;
    } else if (b === "kollektionen") {
      const m = items.reduce((mm, a) => { for (const n of a.colls) mm.set(n, [...(mm.get(n) || []), a]); return mm; }, new Map()), ks = [...m].sort((a, b2) => b2[0].localeCompare(a[0], "de"));
      const rows = ks.map(([n, l]) => { const la = l.filter((a) => !a.gone), ps = l.map((a) => a.price); return { n, l, art: la.length, weg: l.length - la.length, prod: new Set(l.map((a) => a.kind)).size, lo: Math.min(...ps), hi: Math.max(...ps), ber: [...new Set(l.map((a) => a.top))].join(", "), img: (la.find((a) => a.thumb) || l[0]).thumb }; });
      body = `<p class="sub" style="font-size:14px;color:var(--ink2);max-width:72ch">Kollektionen laut IKEAs eigener Kollektionsübersicht${S.coll ? "" : " (wird ab dem nächsten Sortiment-Lauf eingelesen)"} sowie Reihen mit Jahr im Namen, etwa IKEA PS 2026 oder STOCKHOLM 2025. Sie mischen ganz verschiedene Produkte.</p>
        ${ks.length ? `<div class="sec"><div class="h"><h2>Kollektionen</h2><span class="kd">${ks.length}</span>${vsw("ana")}</div>${VK("ana") ? gTiles(rows.map((r) => ({ l: r.n, s: `${nf(r.art)} Artikel${r.weg ? ` · ${r.weg} ausgelistet` : ""}`, img: r.img, go: `#/gruppe?t=koll&n=${encodeURIComponent(r.n)}`, p: `${eur0(r.lo)}–${eur0(r.hi)}` })))
          : stab("koll", [{ k: "n", l: "Kollektion", fmt: (v) => `<b>${esc(v)}</b>` }, { k: "art", l: "im Sortiment", num: 1, bar: 1, fmt: nf }, { k: "weg", l: "ausgelistet", num: 1, fmt: nf }, { k: "prod", l: "Produkte", num: 1, fmt: nf, cls: "hide" }, { k: "lo", l: "ab", num: 1, fmt: eur0 }, { k: "hi", l: "bis", num: 1, fmt: eur0 }, { k: "ber", l: "Bereiche", cls: "hide" }, { k: "seit", l: "in IKEAs Übersicht erfasst seit", v: (r) => S.collInfo?.get(r.n)?.first || "", fmt: (v) => (v ? fD(v) : "–"), cls: "hide" }], rows, { def: "n", go: (r) => `#/gruppe?t=koll&n=${encodeURIComponent(r.n)}` })}</div>
        ` : "<p class='kd'>Keine Kollektion im Sortiment gefunden.</p>"}`;
    } else if (b === "laender") {
      const I = S.intl;
      if (!I) body = `<p class="kd">Noch keine Länderdaten. Die Messung läuft wöchentlich je Land.</p>`;
      else {
        const LH = S.lnH || "", hOf = I.ids.map((id, i) => (id[0] === "s" ? null : hfbAt(i)));
        const rows = I.countries.map((c) => { const col = I.p[c.cc] || [], common = [], cheaper = []; let n = 0, only = 0;
          I.ids.forEach((id, i) => { const v = col[i]; if (v == null || id[0] === "s" || (LH && hOf[i] !== LH)) return; n++; const a = S.kat.byId.get(id); if (!a || a.stub || a.gone) { if (!S.gapIds?.has(id) && !deMk(id)) only++; return; } const e = toEur(c, v); if (cmpOk(e, a.price)) { common.push(e / a.price); if (e < a.price * 0.95) cheaper.push(1); } });
          return { c, land: CN(c.cc), n, only, common: common.length, idx: qn(common, 0.5), cheaper: common.length ? Math.round(cheaper.length / common.length * 100) : null, upd: c.updated }; });
        const sel = "";
        body = `<p class="sub" style="font-size:14px;color:var(--ink2);max-width:72ch">Dieselben IKEA-Listen in anderen Ländern, je Land etwa täglich erfasst. Gezählt werden Einzelartikel (ohne Sets). Preise in Euro nach EZB-Kurs. Preisniveau: mittleres Verhältnis zum deutschen Preis bei Artikeln, die es in beiden Ländern gibt (100 % = gleich teuer).${learning ? " Artikel, die IKEA Deutschland führt, die hier aber noch nicht nachgeladen sind, zählen nicht als „nur dort“." : ""}</p>
          ${catChips("lnH", LH, countBy(hOf.filter((h) => h != null), (h) => h))}${catNote()}
          ${stab("laender", [{ k: "land", l: "Land", fmt: (v, r) => `<b>${esc(v)}</b> <span class="kd">${esc(r.c.cur)}</span>` }, { k: "n", l: "Artikel", num: 1, fmt: nf }, { k: "common", l: "auch in DE", num: 1, fmt: nf, cls: "hide" }, { k: "only", l: "nur dort", num: 1, fmt: nf }, { k: "idx", l: "Preisniveau", num: 1, fmt: (v) => (v == null ? "–" : `<span class="${v < 1 ? "dn" : "up"}">${Math.round(v * 100)} %</span>`) }, { k: "cheaper", l: "günstiger als DE", num: 1, fmt: (v) => (v == null ? "–" : `${v} % der Artikel`) }, { k: "upd", l: "Stand", cls: "hide", fmt: (v) => fD(day(v)) }], rows, { def: "idx", ra: (r) => `data-go="#/land?cc=${esc(r.c.cc)}" style="cursor:pointer"`, hl: (r) => r.c.cc === sel })}
          <p class="kd" style="margin-top:6px">Zeile antippen öffnet die Seite des Landes mit allen Artikeln, die es nur dort gibt.</p>`;
      }
    } else if (b === "designer") {
      const F = S.facets;
      if (!F) body = `<p class="kd">Details (Designer, Material) sind noch nicht abgerufen.</p>`;
      else {
        const withD = act.filter((a) => F.by.has(a.id)), named = withD.filter((a) => F.ppl.has(a.id)), unres = F.persons.filter((p) => !p.resolved), D = netData();
        const partners = new Map(); for (const e of D.edges) { partners.set(e.a, (partners.get(e.a) || 0) + 1); partners.set(e.b, (partners.get(e.b) || 0) + 1); }
        const rows = F.persons.map((p) => { const l = act.filter((a) => (F.ppl.get(a.id) || []).includes(p.name)), ps = l.map((a) => a.price), tc = [...l.reduce((m, a) => m.set(a.top, (m.get(a.top) || 0) + 1), new Map())].sort((x, y) => y[1] - x[1]); return { name: p.name, n: l.length, ser: new Set(l.map((a) => a.name)).size, med: qn(ps, 0.5), lo: ps.length ? Math.min(...ps) : null, hi: ps.length ? Math.max(...ps) : null, top: tc[0]?.[0] || "", par: partners.get(p.name) || 0, img: l.find((a) => a.thumb)?.thumb, res: p.resolved }; });
        body = `<div class="nums"><div><b class="tn">${nf(F.persons.length)}</b><span>Personen</span></div><div><b class="tn">${withD.length ? Math.round(named.length / withD.length * 100) : 0} %</b><span>der abgerufenen Produktseiten nennen eine Person</span></div><div><b class="tn">${nf(D.edges.length)}</b><span>Paare, die zusammengearbeitet haben</span></div><div><b class="tn">${nf(withD.length)}</b><span>Produktseiten von Einzelartikeln abgerufen</span></div></div>
          <div class="sec"><div class="h"><h2>Wer arbeitet mit wem?</h2><span class="kd">Netzwerk aus gemeinsamen Artikeln</span></div>${netSvg()}</div>
          <div class="cols2"><div class="sec"><div class="h"><h2>Personen</h2><span class="kd">Artikel im Sortiment · Preise in Euro · antippen öffnet die Seite</span></div>${stab("pers", [{ k: "name", l: "Person", fmt: (v) => `<b>${esc(v)}</b>` }, { k: "n", l: "Artikel", num: 1, bar: 1, fmt: nf }, { k: "ser", l: "Serien", num: 1, fmt: nf, cls: "hide" }, { k: "med", l: "Median-Preis", num: 1, fmt: eur0 }, { k: "lo", l: "ab", num: 1, fmt: eur0, cls: "hide" }, { k: "hi", l: "bis", num: 1, fmt: eur0, cls: "hide" }, { k: "par", l: "Partner", num: 1, fmt: nf }, { k: "top", l: "meist im Bereich", cls: "hide" }], rows, { def: "n", lim: 30, go: (r) => `#/gruppe?t=des&n=${encodeURIComponent(r.name)}` })}</div>
          
          <div class="sec"><div class="h"><h2>Häufigste Zusammenarbeiten</h2><span class="kd">gemeinsame Artikel im Sortiment</span></div>${stab("paare", [{ k: "a", l: "Person" }, { k: "b", l: "mit" }, { k: "n", l: "gemeinsame Artikel", num: 1, bar: 1, fmt: nf }, { k: "s", l: "Serien", v: (e) => [...e.series].slice(0, 4).join(", "), cls: "hide" }, { k: "c", l: "Kollektionen", v: (e) => [...e.colls].join(", "), cls: "hide" }], D.edges, { def: "n", lim: 15, ra: (e) => `data-net="${esc(e.a)}" style="cursor:pointer"` })}</div></div>
          ${unres.length ? `<p class="kd" style="margin-top:20px">Noch nicht ausgeschrieben (nur Kürzel bekannt): ${unres.map((p) => esc(p.name)).join(", ")}. Namen ergänzt die App, sobald ein Artikel sie ausgeschrieben nennt.</p>` : ""}`;
      }
    } else if (b === "maerkte") {
      const R = S.rng, fa = FA(), past = FALL().filter((o) => !o.base && !o.active);
      const mrows = storeList().map((s) => { const l = fa.filter((o) => o.mid === s.id), dw = past.filter((o) => o.mid === s.id).map((o) => daysBetween(o.start, o.end)), known = R ? act.filter((a) => carries(a, s.id) !== null) : []; return { id: s.id, m: s.name, n: l.length, neu: l.filter((o) => !o.base && o.age < 7).length, disc: qn(l.map((o) => o.disc).filter((x) => x != null), 0.5), dw: dw.length >= 5 ? qn(dw, 0.5) : null, share: known.length ? known.filter((a) => carries(a, s.id)).length / known.length : null }; });
      let heat = "";
      if (R) {
        const cats = tops.filter((t) => act.some((a) => a.top === t)), rows = R.st.map((s) => { const known = act.filter((a) => carries(a, s.id) !== null); return { id: s.id, m: s.name, all: known.length ? known.filter((a) => carries(a, s.id)).length / known.length : 0, c: cats.map((t) => { const l = known.filter((a) => a.top === t); return l.length ? l.filter((a) => carries(a, s.id)).length / l.length : 0; }) }; });
        rows.sort(S.heatSort === "name" ? (a, b2) => a.m.localeCompare(b2.m, "de") : (a, b2) => b2.all - a.all);
        const keepC = cats.map((_, i) => rows.some((r) => Math.round(r.c[i] * 100) > 0));     // Bereiche, die kein Markt führt (nur 0), weglassen
        cats.splice(0, cats.length, ...cats.filter((_, i) => keepC[i])); rows.forEach((r) => { r.c = r.c.filter((_, i) => keepC[i]); });
        const colr = (v) => `color-mix(in srgb, var(--ink) ${Math.round(v * 55)}%, #fff)`;
        heat = `<div class="sec"><div class="h"><h2>Welcher Markt führt wie viel?</h2><span class="kd">Anteil der Artikel je Bereich in % · dunkler = mehr</span><span class="seg"><button data-heat="anteil" aria-pressed="${S.heatSort !== "name"}">nach Anteil</button><button data-heat="name" aria-pressed="${S.heatSort === "name"}">nach Name</button></span></div>
          <div class="tw"><table class="heat"><thead><tr><th>Markt</th><th>gesamt</th>${cats.map((t) => `<th>${esc(t)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr data-go="#/markt?id=${encodeURIComponent(r.id)}" class="${isMine(r.id) ? "me" : ""}"><td class="n">${esc(r.m)}</td><td class="c" style="background:${colr(r.all)};color:${r.all > 0.75 ? "#fff" : "var(--ink2)"}">${Math.round(r.all * 100)}</td>${r.c.map((v) => `<td class="c" style="background:${colr(v)};color:${v > 0.75 ? "#fff" : "var(--ink2)"}">${Math.round(v * 100)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <p class="kd">Verbreitung: ${nf(act.filter((a) => a.nMk >= 1 && a.nMk <= 3).length)} Artikel nur in 1–3 Märkten · ${nf(act.filter((a) => a.nMk > 40).length)} in mehr als 40 · ${nf(act.filter((a) => a.nMk === 0).length)} in keinem gemessenen.</p></div>`;
      }
      body = `<div class="cols2"><div class="sec"><div class="h"><h2>Märkte</h2><span class="kd">Fundgrube aktuell · Sortimentsanteil laut letzter Messung</span></div>${stab("mk", [{ k: "m", l: "Markt", fmt: (v) => esc(v) }, { k: "n", l: "Angebote", num: 1, bar: 1, fmt: nf }, { k: "neu", l: "neu (7 T.)", num: 1, fmt: nf }, { k: "disc", l: "Rabatt Median", num: 1, fmt: (v) => (v == null ? "–" : `${Math.round(v)} %`), cls: "hide" }, { k: "dw", l: "Tage bis weg", num: 1, fmt: (v) => (v == null ? "–" : Math.round(v)), cls: "hide" }, { k: "share", l: "Sortiment", num: 1, fmt: (v) => (v == null ? "–" : `${Math.round(v * 100)} %`) }], mrows, { def: "n", go: (r) => `#/markt?id=${encodeURIComponent(r.id)}`, })}</div>${heat}</div>`;
    } else if (b === "exklusiv") { body = exklusiv();
    } else if (b === "regionen") { body = regionen();
    } else if (b === "wolke") { body = wolke();
    } else if (b === "profil") { body = profil(parseHash().p.get("cc"));
    } else if (b === "spannen") { body = spannen();
    } else if (b === "kaufkraft") { body = kaufkraft();
    } else if (b === "farben") { body = farben(items, learning);
    } else if (b === "neuwelt") { body = neuWelt();
    } else {
      const all = FALL().filter((o) => !o.base), past = all.filter((o) => !o.active), dw = past.map((o) => daysBetween(o.start, o.end)), every = FALL();
      const days = Array.from({ length: 60 }, (_, i) => dIso(59 - i));
      const live = days.map((d) => every.filter((o) => (o.base ? true : o.start <= d) && (!o.end || o.end >= d)).length);
      const newD = days.map((d) => all.filter((o) => o.start === d).length), goneD = days.map((d) => every.filter((o) => o.end === d).length);
      const by = (key) => [...every.reduce((m, o) => { const k = key(o); return m.set(k, [...(m.get(k) || []), o]); }, new Map())].map(([k, l]) => { const d = l.filter((o) => !o.base && !o.active).map((o) => daysBetween(o.start, o.end)); return { k, n: l.length, akt: l.filter((o) => o.active).length, disc: qn(l.map((o) => o.disc).filter((x) => x != null), 0.5), dw: d.length >= 3 ? qn(d, 0.5) : null }; });
      const cols = (l1) => [{ k: "k", l: l1 }, { k: "n", l: "Angebote seit Beginn", num: 1, bar: 1, fmt: nf }, { k: "akt", l: "aktuell", num: 1, fmt: nf, cls: "hide" }, { k: "disc", l: "Rabatt Median", num: 1, fmt: (v) => (v == null ? "–" : `${Math.round(v)} %`) }, { k: "dw", l: "Tage bis weg (Median)", num: 1, fmt: (v) => (v == null ? "–" : Math.round(v)) }];
      const most = [...every.reduce((m, o) => (o.no ? m.set(o.no, [...(m.get(o.no) || []), o]) : m), new Map())].sort((a, b2) => b2[1].length - a[1].length).slice(0, 12);
      body = `${S.repo.archive ? "" : `<p class="wait">Archiv lädt …</p>`}<div class="nums"><div><b class="tn">${nf(FA().length)}</b><span>Angebote gerade in allen Märkten</span></div><div><b class="tn">${nf(all.filter((o) => o.age < 7).length)}</b><span>neu eingestellt in 7 Tagen</span></div><div><b class="tn">${dw.length ? Math.round(qn(dw, 0.5)) + " Tage" : "–"}</b><span>bis ein Angebot weg ist (Median)</span></div><div><b class="tn">${Math.round(qn(every.map((o) => o.disc), 0.5) || 0)} %</b><span>Rabatt im Median</span></div></div>
        <div class="cols2"><div class="sec"><h2>Angebote in der Fundgrube, Tag für Tag</h2><p class="sub">alle Märkte · letzte 60 Tage · Zahl der Angebote</p>${areaDays(live, days.map(fS))}</div>
        <div class="sec"><h2>Neu eingestellt und weg, je Tag</h2><p class="sub">oben neu, unten verschwunden · ohne Startbestand</p>${weekBars(newD, goneD, days.map(fS), { a: "neu", b: "weg" })}</div></div>
        <div class="cols3"><div class="sec"><div class="h"><h2>Nach Zustand</h2></div>${stab("fz", cols("Zustand"), by((o) => o.condition || "ohne Angabe"), { def: "n", go: () => "#/fundgrube", ra: (r) => `data-pre="f:${esc(JSON.stringify({ zust: [r.k] }))}" style="cursor:pointer"` })}</div>
        <div class="sec"><div class="h"><h2>Nach Grund</h2><span class="kd">wie IKEA den Rabatt begründet</span></div>${stab("fg", cols("Grund"), by((o) => o.reason_discount || "ohne Angabe"), { def: "n", lim: 10, go: () => "#/fundgrube", ra: (r) => `data-pre="f:${esc(JSON.stringify({ grund: [r.k] }))}" style="cursor:pointer"` })}</div>
        <div class="sec"><div class="h"><h2>Nach Bereich</h2></div>${stab("fb", cols("Bereich"), by((o) => o.top || "ohne Kategorie"), { def: "n", lim: 12, go: () => "#/fundgrube", ra: (r) => `data-pre="f:${esc(JSON.stringify({ bereich: [r.k] }))}" style="cursor:pointer"` })}</div></div>
        <div class="sec"><div class="h"><h2>Am häufigsten in der Fundgrube</h2><span class="kd">Angebote je Artikel seit Beginn</span>${vsw("ana")}</div>${(() => { const rs = most.map(([no, l]) => { const a = S.kat.byNo.get(no); return { go: a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/produkt?art=${no}`, img: l[0].thumb, l: a ? `${a.name} ${a.kind}` : l[0].title, s: a ? colOf(a) : l[0].product_description, v: l.length }; }); return VK("ana") ? gTiles(rs.map((r) => ({ ...r, s: `${r.v} Angebote${r.s ? " · " + r.s : ""}` }))) : thumbs(rs); })()}</div>`;
    }
    return `<div class="anav" role="group" aria-label="Bereich">${nav.map(([k, l]) => `<button data-go="#/analyse?b=${k}" aria-pressed="${b === k}">${l}</button>`).join("")}</div>${body}`;
  }
  function md(text) {           // kleine Markdown-Darstellung (Überschriften, Listen, Tabellen, Fett, Code)
    const inl = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`(.+?)`/g, "<code>$1</code>");
    const lines = String(text || "").split("\n"), out = []; let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^\|/.test(l)) { const rows = []; while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[-| ]+\|$/.test(lines[i])) rows.push(lines[i].split("|").slice(1, -1).map((c) => c.trim())); i++; } out.push(`<div class="tw"><table>${rows.map((r, k) => `<tr>${r.map((c) => (k ? `<td>${inl(c)}</td>` : `<th>${inl(c)}</th>`)).join("")}</tr>`).join("")}</table></div>`); continue; }
      if (/^[-*] |^\d+\. /.test(l)) { const ol = /^\d/.test(l), it = []; while (i < lines.length && /^[-*] |^\d+\. /.test(lines[i])) { it.push(lines[i].replace(/^[-*] |^\d+\. /, "")); i++; } out.push(`<${ol ? "ol" : "ul"} class="mdl">${it.map((x) => `<li>${inl(x)}</li>`).join("")}</${ol ? "ol" : "ul"}>`); continue; }
      const h = l.match(/^(#{1,3}) (.*)/); if (h) out.push(`<h${h[1].length + 1} class="mdh">${inl(h[2])}</h${h[1].length + 1}>`); else if (l.trim()) out.push(`<p class="mdp">${inl(l)}</p>`);
      i++;
    }
    return out.join("");
  }
  // lange Dokumente: jede Überschrift (##) wird ein Abschnitt zum Aufklappen, der neueste (erste) ist offen
  function mdFold(html) {
    const parts = html.split(/(?=<h2 class="mdh">)/); if (parts.length < 4) return html;
    return parts.map((x, k) => { const m = x.match(/^<h2 class="mdh">(.*?)<\/h2>/); return m ? `<details class="mdd" ${k <= 1 ? "open" : ""}><summary>${m[1]}</summary>${x.slice(m[0].length)}</details>` : x; }).join("");
  }
  // Prüfbericht: Stichprobe gegen IKEA, Gegenproben, Time Machine gegen echte Tagesabdrucke, Auffälligkeiten
  async function pruefHtml() {
    if (S.check === undefined) S.check = (await tryLoad(getK("check.bin"))) || null;
    const months = [TODAY.slice(0, 7), dIso(31).slice(0, 7)].filter((m, i, l) => l.indexOf(m) === i);
    if (S.snaps === undefined) S.snaps = (await Promise.all(months.map((m) => tryLoad(getK(`snap-${m}.bin`))))).filter(Boolean);
    const items = S.kat.items.filter((a) => !a.stub), byId = S.kat.byId, runs = S.check?.runs || [], last = runs[runs.length - 1];
    const tm = [];
    for (const sn of S.snaps) for (const [d, col] of Object.entries(sn.days || {})) {
      const inSnap = new Set(); let price = 0, missing = 0, n = 0;
      col.forEach((v, i) => { if (v == null) return; n++; const id = sn.ids[i], a = byId.get(id); inSnap.add(id);
        if (!a || day(a.first_seen) > d || (a.gone && day(a.gone) <= d)) { missing++; return; }
        const rp = priceAt(a, d); if (rp != null && Math.abs(rp - v) > 0.011) price++; });
      const extra = items.filter((a) => day(a.first_seen) <= d && (!a.gone || day(a.gone) > d) && !inSnap.has(a.id)).length;
      tm.push({ d, n, missing, price, extra, ok: n ? Math.round((1 - (missing + price) / n) * 1000) / 10 : null });
    }
    tm.sort((x, y) => y.d.localeCompare(x.d));
    const back = items.filter((a) => (a.log || []).some((l) => l[1] === "back"));
    const jumps = items.filter((a) => a.ph.some(([, v], k) => k && v != null && a.ph[k - 1][1] && Math.abs(v / a.ph[k - 1][1] - 1) > 0.5));
    const nm = (id) => { const a = byId.get(id); return a ? `<button class="lnk" data-go="#/artikel?id=${encodeURIComponent(id)}">${esc(a.name)} ${esc(a.kind)}</button>` : esc(id); };
    const list = (l) => l.slice(0, 12).map((a) => nm(a.id || a)).join(", ") + (l.length > 12 ? ` <span class="kd">und ${l.length - 12} weitere</span>` : "");
    const pc = (n, of) => `<span style="white-space:nowrap">${nf(n)} Fehler (${of ? String(Math.round(n / of * 1000) / 10).replace(".", ",") : 0} %)</span>`;
    const tmErr = tm.reduce((n, r) => n + r.missing + r.price + r.extra, 0), tmAll = tm.reduce((n, r) => n + r.n, 0);
    return `<div class="sec"><div class="h"><h2>Prüfung</h2><span class="kd">täglich nach dem Sortimentslauf</span></div>
      ${last ? `<dl class="dl2"><dt>Preise geprüft</dt><dd>${fD(last.day)}: ${nf(last.sample)} zufällige Artikel mit IKEA verglichen · ${pc(last.mismatch.length, last.sample)}${last.mismatch.length ? `<details class="fx"><summary>anzeigen</summary>${last.mismatch.map(([id, ours, theirs]) => `${nm(id)} <span class="kd">(hier ${eur(ours)}, bei IKEA ${theirs == null ? "nicht gefunden" : eur(theirs)})</span>`).join("<br>")}</details>` : ""}</dd>
        <dt>Nicht ausgelistet</dt><dd>${nf(runs.reduce((n, r) => n + (r.kept || []).length, 0))} Artikel fehlten in den Listen, gibt es bei IKEA aber noch${last.kept?.length ? `<details class="fx"><summary>anzeigen</summary>${list(last.kept)}</details>` : ""}</dd>
        ${last.rest ? `<dt>Ohne Kategorie, reihum geprüft</dt><dd>${fD(last.day)}: ${nf(last.rest.n)} Artikel · ${nf(last.rest.miss.length)} bei IKEA nicht gefunden, davon ${nf(last.rest.gone.length)} ausgelistet (erst nach drei Tagen)${last.rest.miss.length ? `<details class="fx"><summary>anzeigen</summary>${list(last.rest.miss)}</details>` : ""}</dd>` : ""}
        <dt>Ausgelistet, aber in der Sitemap</dt><dd>${(last.gone_in_sitemap || []).length ? `${nf(last.gone_in_sitemap.length)}<details class="fx"><summary>anzeigen</summary>${list(last.gone_in_sitemap)}</details>` : "keine (geprüft sonntags)"}</dd>
        <dt>Time Machine geprüft</dt><dd>${tm.length ? `${tm.length} ${tm.length === 1 ? "Tag" : "Tage"} mit gespeichertem Stand verglichen · ${pc(tmErr, tmAll)}<details class="fx"><summary>je Tag</summary>${stab("tm-pruef", [{ k: "d", l: "Tag", fmt: (v) => fD(v) }, { k: "n", l: "Artikel", num: 1, fmt: nf }, { k: "missing", l: "fehlen", num: 1, fmt: nf }, { k: "price", l: "falscher Preis", num: 1, fmt: nf }, { k: "extra", l: "zu viel", num: 1, fmt: nf }], tm, { def: "d" })}</details>` : "ab dem nächsten Sortimentslauf"}</dd>
        <dt>Verschwunden und wieder da</dt><dd>${back.length ? `${nf(back.length)}<details class="fx"><summary>anzeigen</summary>${list(back)}</details>` : "keine"}</dd>
        <dt>Preissprung über 50 %</dt><dd>${jumps.length ? `${nf(jumps.length)}<details class="fx"><summary>anzeigen</summary>${list(jumps)}</details>` : "keiner"}</dd></dl>` : `<p class="kd">Noch kein Prüflauf.</p>`}</div>`;
  }
  // Liste zur Prüfung: IKEA-Designerangaben, aus denen einzelne Vornamen entstehen (z. B. „Petrus“), mit Vorschlag zur Aufteilung
  function designerListe() {
    const F = S.facets; if (!F?.raw) return "";
    const cnt = new Map(); for (const r of F.by.values()) cnt.set(r, (cnt.get(r) || 0) + 1); const n = (raw) => cnt.get(raw) || 0;
    const rows = F.raw.map((raw) => ({ raw, x: ZC.designerSingles(raw) })).filter((r) => r.x).map((r) => ({ ...r, n: n(r.raw) })).sort((a, b) => b.n - a.n);
    if (!rows.length) return "";
    return `<div class="sec"><div class="h"><h2>Designer-Angaben mit einzelnen Vornamen</h2><span class="kd">${rows.length} Angaben · noch nicht geändert</span></div>
      <div class="tw"><table><thead><tr><th>Angabe bei IKEA</th><th class="r">Artikel</th><th>bisher</th><th>Vorschlag</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r.raw)}</td><td class="r tn">${nf(r.n)}</td><td>${r.x.parts.map(esc).join(" · ")}</td><td>${r.x.proposal.map(esc).join(" · ")}</td></tr>`).join("")}</tbody></table></div></div>`;
  }
  const einstTabs = (cur) => `<div class="bar2" style="margin-top:14px">${segB("data-go", cur, [["#/einstellungen", "Einstellungen"], ["#/daten", "Stand der Daten"]])}</div>`;
  // Bestand: was genau erfasst ist, sauber getrennt
  function bestand(meta, km) {
    const it = S.kat.items, act = it.filter((a) => a.status === "active"), art = act.filter((a) => a.type !== "SPR"), sets = act.length - art.length;
    const gone = it.filter((a) => a.gone), stub = it.filter((a) => a.stub), cats = (l, n) => new Set(l.filter((a) => a.cat).map((a) => a.cat.split(" › ").slice(0, n).join(" › "))).size;
    const fa = FA(), I = S.intl;
    const row = (l, v, kd = "") => `<tr><td>${l}</td><td class="r tn"><b>${v}</b></td><td class="kd">${kd}</td></tr>`;
    return `<div class="sec"><div class="h"><h2>Bestand</h2></div><div class="tw"><table class="bst"><tbody>
      <tr class="grp"><td colspan="3">Sortiment Deutschland</td></tr>
      ${row("Einzelartikel im Sortiment", nf(art.length), "das, was im Sortiment als „Artikel“ zählt")}
      ${row("Sets im Sortiment", nf(sets), "von IKEA zusammengestellte Kombinationen aus Einzelartikeln")}
      ${row("ausgelistet seit Beginn", nf(gone.length), `${nf(gone.filter((a) => a.type !== "SPR").length)} Einzelartikel, ${nf(gone.filter((a) => a.type === "SPR").length)} Sets`)}
      ${row("Artikelnummern ohne Daten bei IKEA", nf(stub.length), "z. B. aus Fundgrube-Angeboten; zählen nirgends mit")}
      ${row("Bereiche · Unterkategorien · alle Kategorie-Ebenen", `${nf(cats(art, 1))} · ${nf(cats(art, 2))} · ${nf(cats(art, 9))}`, "mit mindestens einem Einzelartikel")}
      ${km ? row("Kategorieseiten, die der tägliche Lauf abfragt", nf(km.last_run?.categories), "Seiten bei IKEA, viele überschneiden sich") : ""}
      ${km?.gaps ? row("Artikel nur in IKEAs Sitemap, noch nicht erfasst", nf(km.gaps.only_sitemap), km.gaps.sitemap < 10000 ? `<span class="up">Sitemap zuletzt unvollständig gelesen (${nf(km.gaps.sitemap)} Einträge)</span>` : `Sitemap mit ${nf(km.gaps.sitemap)} Einträgen`) : ""}
      ${row("Anlernphase", km?.baseline_until ? `beendet am ${fD(km.baseline_until)}` : "läuft", km?.baseline_until ? "danach erfasste Artikel gelten als neu" : "solange gilt nichts als neu")}
      <tr class="grp"><td colspan="3">Fundgrube</td></tr>
      ${row("Angebote aktuell", nf(fa.length), `in ${nf(new Set(fa.map((o) => o.mid)).size)} Märkten`)}
      ${row("Angebote seit Beginn erfasst", meta ? nf(meta.total_offers) : "–", "aktuelle und vergangene")}
      <tr class="grp"><td colspan="3">Andere Länder</td></tr>
      ${row("Länder", I ? nf(I.countries.length) : "–", I ? `zuletzt erfasst am ${fD(day(I.updated))}` : "")}
      ${row("Artikel in anderen Ländern", I ? nf(I.ids.length) : "–", "alle Länder zusammen, jede Artikelnummer einmal")}
    </tbody></table></div></div>`;
  }
  async function pageDaten() {
    const meta = S.repo.meta, km = S.kat.meta;
    if (meta && !S.repo.runs) S.repo.runs = (await soft(getBin("runs.bin", meta.updated))) || [];
    if (S.state === undefined) S.state = await soft(getBin("state.bin", meta?.updated));
    const runs = (S.repo.runs || []).filter((r) => r.ts).slice(-25), gaps = runs.slice(1).map((r, i) => Math.round((new Date(r.ts) - new Date(runs[i].ts)) / 60000));
    const sent = (S.state?.sent || []).slice(-10).reverse();
    if (S.hb === undefined) S.hb = await soft(getBin("handbuch.bin"));
    const docs = S.hb?.docs || {}, names = Object.keys(docs), cur = names.includes(S.hbDoc) ? S.hbDoc : names[0];
    const hbHtml = `<div class="sec"><div class="h"><h2>Handbuch</h2><span class="kd">App-Version ${APP_VERSION}</span></div>${names.length ? `<div class="seg" style="margin:0 0 10px -12px">${names.map((n) => `<button data-hbdoc="${esc(n)}" aria-pressed="${n === cur}">${esc(n)}</button>`).join("")}</div><div class="md">${mdFold(md(docs[cur]))}</div>` : `<p class="kd">Noch nicht veröffentlicht.</p>`}</div>`;
    return `${einstTabs("#/daten")}
      <div class="nums small"><div><b class="tn">${meta ? fDT(meta.updated) : "–"}</b><span>letzter Fundgrube-Abruf${meta ? `, ${meta.last_run.stores_ok} von ${meta.last_run.stores_total} Märkten` : ""}</span></div><div><b class="tn">${km ? fDT(km.updated) : "–"}</b><span>Sortiment zuletzt aktualisiert</span></div><div><b class="tn">${S.rng ? fDT(S.rng.updated) : "–"}</b><span>Verfügbarkeit je Markt gemessen</span></div><div><b class="tn">${S.facets ? nf(S.facets.n) : "–"}</b><span>Produktseiten abgerufen (je Artikelnummer, Einzelartikel und Sets; Quelle für Designer, Text, Material, Bilder)</span></div></div>
      ${bestand(meta, km)}
      <div class="daten cols"><div class="two"><div><h2>Abruf-Takt</h2><p class="sub">Abstände der letzten Fundgrube-Abrufe in Minuten · rot: über 90</p><div class="runs">${gaps.map((v) => `<i class="${v > 90 ? "late" : ""}" style="height:${Math.min(34, Math.max(3, v / 4))}px" title="${v} Min."></i>`).join("")}</div>
        <dl class="dl2"><dt>Fundgrube</dt><dd>alle 15 Min. versucht, mind. 50 Min. Abstand${gaps.length ? ` · zuletzt im Median ${Math.round(qn(gaps, 0.5))} Min.` : ""}</dd><dt>Letzter Lauf</dt><dd>${meta ? `${nf(meta.last_run.new || 0)} neu · ${nf(meta.last_run.gone || 0)} weg · ${nf(meta.last_run.price_change || 0)} Preisänderungen` : "–"}</dd>${km?.last_run?.failed ? `<dt>Sortiment</dt><dd><span class="up">${km.last_run.failed} Kategorieseiten nicht abrufbar</span></dd>` : ""}
        ${meta?.last_run?.errors ? `<dt>Hinweise</dt><dd class="kd">${esc(meta.last_run.errors)}</dd>` : ""}</dl></div>
        <div><h2>Zuletzt per Telegram gemeldet</h2><p class="sub">die letzten 10 Nachrichten</p>${(() => { const one = (m) => `<div style="grid-template-columns:96px minmax(0,1fr);cursor:default"><span class="kd tn">${fDT(m.ts)}</span><span style="font-size:13px">${esc(String(m.text || "").replace(/<[^>]+>/g, "")).replace(/\n/g, "<br>")}</span></div>`; return !sent.length ? "<p class='kd'>Noch nichts gemeldet.</p>" : `<div class="feed">${sent.slice(0, 3).map(one).join("")}</div>${sent.length > 3 ? `<details class="mdd"><summary>${sent.length - 3} weitere Nachrichten</summary><div class="feed">${sent.slice(3).map(one).join("")}</div></details>` : ""}`; })()}${S.state?.outbox?.length ? `<p class="kd">${S.state.outbox.length} Nachrichten warten auf den Versand.</p>` : ""}</div></div>
      <details class="sec mdd"><summary><span style="font:700 18px var(--f)">Märkte</span> <span class="kd">${storeList().length} · Abruf je Markt</span></summary><div class="tw"><table><thead><tr><th>Markt</th><th class="r">aktiv</th><th>zuletzt ok</th><th class="hide">Fehler</th></tr></thead><tbody>${storeList().map((s) => `<tr data-go="#/markt?id=${encodeURIComponent(s.id)}"><td>${esc(s.name)}</td><td class="r tn">${nf(s.active)}</td><td class="tn">${rel(s.last_ok)}</td><td class="hide kd">${esc(s.error || s.last_error || "")}</td></tr>`).join("")}</tbody></table></div></details></div>
      <div class="sec"><div class="h"><h2>Begriffe</h2></div><dl class="dl2"><dt>Sortiment</dt><dd>alle Artikel, die IKEA Deutschland regulär verkauft</dd><dt>Bereich</dt><dd>oberste Kategorie, z. B. „Sofas & Sessel“</dd><dt>Serie</dt><dd>alle Artikel mit demselben IKEA-Namen, z. B. STOCKHOLM, über alle Jahre und Kollektionen</dd><dt>Kollektion</dt><dd>Reihe mit Jahr im Namen, z. B. STOCKHOLM 2025; kann mehrere Jahre laufen</dd><dt>Produkt</dt><dd>Serie plus Art, z. B. VIMLE 3er-Sofa</dd><dt>Farbe/Größe</dt><dd>ein Produkt in einer bestimmten Farbe oder Größe, mit eigener Artikelnummer</dd><dt>Set</dt><dd>mehrere Artikel, die IKEA unter einer Nummer zusammen verkauft</dd><dt>Angebot</dt><dd>ein einzelnes Teil in einer Fundgrube, mit eigenem Preis, Zustand und Markt</dd><dt>Startbestand</dt><dd>was beim Beginn der Erfassung schon da war; zählt nie als „neu“, hat kein Einstelldatum</dd><dt>Tage bis weg</dt><dd>vom ersten bis zum letzten Tag, an dem ein Angebot gelistet war</dd><dt>Verschwunden</dt><dd>erst wenn ein Angebot in zwei erfolgreichen Abrufen seines Markts fehlt</dd></dl>
        ${await pruefHtml()}
        ${designerListe()}
        ${hbHtml}
        <p class="kd" style="margin-top:12px">Alle Daten liegen verschlüsselt und werden erst in diesem Browser geöffnet. Nichts wird automatisch gelöscht. IKEA liefert kein Einstelldatum; alle Zeitangaben sind Beobachtungen der Abrufe. Die alte Ansicht bleibt unter <a class="lnk" href="alt.html">alt.html</a> erreichbar.</p></div>`;
  }
  const PRIO = [["1", "dringend"], ["2", "bald"], ["3", "irgendwann"]];
  // Worauf ein Eintrag wirklich achtet: Suchwort, Märkte und was es dazu gerade gibt
  const ruleWord = (r) => (r.sub || r.ui || r.alarm ? "" : (r.keywords || []).join(", "));
  const stName = (x) => { const n = nameOf(String(x)); return n && n !== String(x) ? n : String(x); };
  function ruleInfo(r) {
    const hits = (r.sub ? FA().filter((o) => subHit(r.sub, o) && (!(r.stores || []).length || r.stores.map(String).includes(String(o.mid)))) : ruleHits({ ...r, enabled: true })), w = ruleWord(r), no = r.article_numbers?.[0];
    const a = hits[0]?.art || (no && S.kat.byNo.get(ZC.normArticle(no))) || (w && S.kat.items.find((x) => !x.stub && !x.gone && qok(x, w))) || (r.sub && S.kat.items.find((x) => !x.stub && (r.sub.k === "des" ? (r.sub.raw || [r.sub.v]).includes(S.facets?.by.get(x.id)) : x.name === r.sub.v))) || null;
    const i = no ? S.intl?.x?.[ZC.normArticle(no)] : null;
    return { n: hits.length, thumb: hits[0]?.thumb || a?.thumb || (i?.[2] ? `${i[2]}?f=xs` : ""), a, i };
  }
  function ruleBox(r) {
    const own = S.rules.some((x) => x.id === r.id), fav = isFavRule(r), { n, thumb, a, i } = ruleInfo(r), w = ruleWord(r), st = r.ui ? [] : (r.stores || []), no = r.article_numbers?.[0];
    const onn = r.notify !== false && r.enabled !== false, ed = S.re === r.id, nm = fav ? a?.name || latin(i?.[0]) || r.name.replace(/\s*\d{3}\.\d{3}\.\d{2}\s*$/, "") : r.sub || r.ui ? ruleText(r) : r.name || "Suche";
    const sub = [fav ? esc(a?.kind || i?.[8] || "") : w ? `sucht „${esc(w)}“` : no ? `${esc(a?.name || "Artikel")} ${fNo(no)}` : "", fav || r.ui ? "" : st.length ? esc(st.length > 2 ? `${st.length} Märkte` : st.map(stName).join(", ")) : "alle Märkte", n ? `<b>${nf(n)} ${n === 1 ? "Angebot" : "Angebote"} da</b>` : "gerade kein Angebot"].filter(Boolean).join(" · ");
    const go = fav ? (a ? `#/artikel?id=${encodeURIComponent(a.id)}` : `#/produkt?art=${ZC.normArticle(no)}`) : "", opts = ed ? [...new Set([...MINE(), ...st.map(String)])] : [];
    return `<div class="rb"><div class="rbi" ${go ? `data-go="${esc(go)}"` : ""}>${img(thumb)}</div><div class="rbt"><div class="nm" ${go ? `data-go="${esc(go)}"` : ""}>${esc(nm)}</div><div class="kd">${sub}</div>
      ${own ? `<div class="rba">${fav ? `<span class="prio">${PRIO.map(([v, l]) => `<button data-prio="${esc(r.id)}|${v}" aria-pressed="${String(r.prio || "3") === v}">${l}</button>`).join("")}</span>` : r.sub ? "" : `<button class="lnk" ${r.ui ? `data-editrule="${esc(r.id)}"` : `data-ruleed="${esc(r.id)}" aria-expanded="${ed}"`}>bearbeiten</button>`}<button class="lnk rbx" data-delrule="${esc(r.id)}">entfernen</button></div>` : ""}</div>
      <button class="sw" role="switch" aria-checked="${onn}" data-notify="${esc(r.id)}" aria-label="Nachricht per Telegram zu ${esc(nm)}" title="Nachricht per Telegram"></button>
      ${ed ? `<form class="rbf" data-ruleform="${esc(r.id)}"><label>Name<input class="inp" name="name" value="${esc(r.name || "")}" required></label>${(r.keywords || []).length ? `<label>Suchwort<input class="inp" name="word" value="${esc(r.keywords[0])}" required></label>` : ""}<div class="rbm">${opts.map((x) => `<label class="opt"><input type="checkbox" name="st" value="${esc(x)}" ${st.map(String).includes(x) ? "checked" : ""}><span>${esc(stName(x))}</span></label>`).join("")}<span class="kd">Ohne Haken gelten alle Märkte.</span></div><span class="btns"><button class="btn pri" type="submit">Speichern</button><button class="lnk" type="button" data-ruleed="">abbrechen</button></span></form>` : ""}</div>`;
  }
  async function pageEinst() {
    let status = "";
    if (worker.url && AUTH.pw) { try { const st = await worker.call("GET", null, { path: "/api/status" }); const miss = Object.entries(st.config || {}).filter(([, v]) => !v).map(([k]) => k); const mt = miss.filter((k) => !["TG_SECRET", "TELEGRAM_CHAT_ID"].includes(k)); status = mt.length ? `<span class="up">Im Hilfsdienst fehlen: ${esc(mt.join(", "))}</span>` : miss.length ? `<span class="ok">Hilfsdienst verbunden</span> · Nachrichten kommen an` : `<span class="ok">Hilfsdienst verbunden</span>${st.telegram?.ts ? ` · Telegram zuletzt ${rel(st.telegram.ts)}` : ""}`; } catch (e) { status = `<span class="up">${workerErrText(e.message)}</span>`; } }
    else status = `<span class="up">Kein Hilfsdienst eingetragen</span>`;
    if (S.server.ok && !S.hist) S.hist = await worker.call("GET", null, { path: "/api/history" }).catch(() => []);
    const rs = allRules(), sq = S.sq.mk || "";
    const favs = rs.filter(isFavRule), sear = rs.filter((r) => !isFavRule(r) && !isAlarm(r)), offC = lsGet(LS.intlOff, []);
    const det = (title, hint, body, open) => `<details class="eb" data-eb="${esc(title)}" ${(S.eb?.[title] ?? open) ? "open" : ""}><summary><b>${title}</b> <span class="kd">${hint}</span></summary><div class="ebb">${body}</div></details>`;
    return `${einstTabs("#/einstellungen")}<div class="einst2"><div class="ecol">
      <section class="eb"><h2>Meine Märkte</h2><p class="sub">bestimmen Start, Fundgrube und die Hervorhebungen</p>
        <div class="mkc">${MINE().map((m) => `<button class="tokb" data-minedel="${esc(m)}" title="entfernen">${esc(nameOf(m))} <span aria-hidden="true">×</span></button>`).join("") || `<span class="kd">noch keiner gewählt</span>`}</div>
        <input class="inp" type="search" id="sq-einst-mk" data-sq="mk" placeholder="Markt hinzufügen: Name eingeben" value="${esc(sq)}" aria-label="Markt suchen" style="margin:8px 0 4px">
        ${sq ? `<div class="mkr">${storeList().filter((s2) => !isMine(s2.id) && fold(s2.name).includes(fold(sq))).slice(0, 8).map((s2) => `<button class="lnk" data-mineadd="${esc(s2.id)}">+ ${esc(s2.name)}</button>`).join("") || `<span class="kd">kein Markt gefunden</span>`}</div>` : ""}</section>
      ${S.intl ? det("Länder im Preisvergleich", `${S.intl.countries.length - offC.length} von ${S.intl.countries.length} aktiv · welche Länder auf den Artikelseiten erscheinen, die Analyse zeigt immer alle`, `<div class="cc3">${S.intl.countries.slice().sort((x, y) => CN(x.cc).localeCompare(CN(y.cc), "de")).map((c) => `<label class="opt"><input type="checkbox" data-intloff="${esc(c.cc)}" ${offC.includes(c.cc) ? "" : "checked"}><span>${esc(CN(c.cc))}</span></label>`).join("")}</div>`, false) : ""}
      ${det("Merkliste: frühere Stände", "jede Änderung bleibt erhalten · Wiederherstellen fragt zweimal nach", S.server.ok ? `<div class="feed">${(S.hist || []).slice(0, 12).map((h) => `<div style="grid-template-columns:120px minmax(0,1fr) auto;cursor:default"><span class="tn">${fDT(h.ts)}</span><span class="kd">${h.count ?? "?"} Einträge</span><button class="lnk" style="font-size:13px" data-restore="${esc(h.id)}">wiederherstellen</button></div>`).join("") || "<p class='kd'>Noch keine früheren Stände.</p>"}</div>` : `<p class="kd">Erst verfügbar, wenn der Hilfsdienst verbunden ist.</p>`, false)}
      <section class="eb"><h2>Backup und Export</h2><p class="sub">alle Rohdaten entschlüsselt als JSON, dazu Fundgrube, Sortiment und Preisverläufe als CSV und das Handbuch – eine ZIP-Datei</p><div class="btns" style="margin-top:0"><button class="btn pri" data-backup>Komplett-Backup herunterladen</button></div><p class="kd" id="bk" style="margin-top:8px"></p></section>
      <section class="eb"><h2>Zugang</h2><p class="sub">Passwort nur in diesem Browser gespeichert</p><div class="btns" style="margin-top:0"><button class="btn" data-logout>Abmelden</button><a class="btn" href="alt.html">Alte Ansicht</a></div></section>
    </div><div class="ecol">
      <section class="eb"><h2>Benachrichtigungen per Telegram</h2><p class="sub">${status} <button class="lnk" data-go="#/benachrichtigungen">bisherige ansehen</button></p><p class="kd" style="margin:0 0 8px">Gemeldet wird, wenn ein Angebot zu einem Eintrag neu erscheint, wieder auftaucht oder billiger wird.</p>
        <form id="wurl"><label class="kd" for="wurl-i">Adresse des Hilfsdienstes (nur nötig, wenn sie nicht automatisch ankommt)</label><input class="inp" id="wurl-i" name="u" placeholder="https://…workers.dev" value="${esc(lsGet(LS.workerUrl, "") || "")}"></form></section>
      ${det("Merkliste", `${favs.length} Artikel · Schalter an = Telegram meldet, sobald in einer Fundgrube`, favs.map(ruleBox).join("") || "<p class='kd'>Noch nichts gemerkt.</p>", favs.length <= 6)}
      <section class="eb"><h2>Alarme</h2><p class="sub">für Produktnamen, die es noch nicht gibt</p><div class="ov mk2">${alarmBar()}</div></section>
      ${det("Suchaufträge für die Fundgrube", `${sear.length} Einträge · Schalter an = Telegram meldet neue Treffer`, sear.map(ruleBox).join("") || "<p class='kd'>Noch keine Suche gemerkt: in der Fundgrube „als Suche merken“.</p>", sear.length <= 6)}
    </div></div>`;
  }

  /* ================= Komplett-Backup: alle Rohdaten (entschlüsselt) + lesbare Tabellen, als ZIP ================= */
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function deflateRaw(u8) { if (!window.CompressionStream) return null; try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()); } catch { return null; } }
  async function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    for (const [name, text] of files) {
      const data = enc.encode(text), nm = enc.encode(name), crc = crc32(data), comp = await deflateRaw(data), method = comp ? 8 : 0, body = comp || data;
      const lh = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, method, 2], [12, 0x21, 2], [14, crc, 4], [18, body.length, 4], [22, data.length, 4], [26, nm.length, 2]].forEach(([o, v, n]) => (n === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true)));
      const ch = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, method, 2], [14, 0x21, 2], [16, crc, 4], [20, body.length, 4], [24, data.length, 4], [28, nm.length, 2], [42, off, 4]].forEach(([o, v, n]) => (n === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true)));
      parts.push(new Uint8Array(lh.buffer), nm, body); central.push(new Uint8Array(ch.buffer), nm); off += 30 + nm.length + body.length;
    }
    const cd = central.reduce((a, b) => a + b.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cd, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  const csvOf = (rows, cols) => { const cell = (v) => { if (v == null) return ""; if (typeof v === "object") v = JSON.stringify(v); const t = String(v); return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }; return "\ufeff" + [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\n"); };
  const DERIVED = new Set(["art", "thumb", "top", "base", "active", "mid", "market", "start", "end", "age", "disc", "orig", "sub", "sub2", "cols", "first", "gone", "stub", "pk", "varsKnown", "ri", "nMk", "nKn", "coll"]);
  const rawCols = (list, skip = []) => { const set = new Set(); for (const o of list.slice(0, 2000)) for (const k of Object.keys(o)) if (!k.startsWith("_") && !DERIVED.has(k) && !skip.includes(k)) set.add(k); return [...set]; };
  async function backup() {
    const st = (t) => { const el = $("#bk"); if (el) el.textContent = t; };
    st("Lade Dateiverzeichnis …");
    let list = null; try { const r = await fetch("files.json", { cache: "no-cache" }); if (r.ok) list = (await r.json()).files; } catch { /* älterer Stand ohne Verzeichnis */ }
    if (!list) list = ["d/meta.bin", "d/current.bin", "d/runs.bin", "d/state.bin", "d/watchlist.bin", ...(S.repo.meta?.archive_months || []).map((m) => `d/a-${m}.bin`), "k/meta.bin", "k/items.bin", "k/gaps.bin", "k/range.bin", "k/details.bin", "k/facets.bin", "k/intl.bin", "k/intl-index.bin", "k/subsent.bin"];
    const files = [], ok = [], failed = [];
    for (let i = 0; i < list.length; i++) {
      st(`Rohdaten ${i + 1} von ${list.length}: ${list[i]}`);
      try { files.push([`rohdaten/${list[i].replace(/\.bin$/, ".json")}`, JSON.stringify(await openFile(list[i]))]); ok.push(list[i]); } catch (e) { if (e instanceof AuthError) throw e; failed.push(list[i]); }
    }
    st("Tabellen erstellen …");
    await loadArchive().catch(() => {});
    const offers = FALL(), items = S.kat?.items || [];
    files.push(["tabellen/fundgrube.csv", csvOf(offers, rawCols(offers, ["no"]))]);
    files.push(["tabellen/sortiment.csv", csvOf(items, rawCols(items))]);
    const ph = []; for (const a of items) for (const [t, v] of a.ph || []) ph.push({ id: a.id, artikelnummer: a.no, name: a.name, art: a.kind, datum: day(t), preis: v });
    files.push(["tabellen/preisverlauf.csv", csvOf(ph, ["id", "artikelnummer", "name", "art", "datum", "preis"])]);
    files.push(["tabellen/merkliste.json", JSON.stringify({ rules: allRules().map(({ _repo, ...r }) => r), maerkte_meine: MINE() }, null, 1)]);
    const hb = await soft(getBin("handbuch.bin"));
    for (const [n, t] of Object.entries(hb?.docs || {})) files.push([`handbuch/${n}.md`, t]);
    files.push(["LIESMICH.txt", `ÖVERBLICK Pro – Komplett-Backup vom ${new Date().toLocaleString("de-DE")}\n\nrohdaten/: jede Datendatei entschlüsselt als JSON, genau so, wie sie gespeichert ist (Quelle der Wahrheit).\ntabellen/: daraus abgeleitete, lesbare Tabellen (Auswertung, jederzeit neu erzeugbar).\nhandbuch/: Datenstandard, Changelog und Regeln.\n\nEnthalten: ${ok.length} Dateien${failed.length ? `\nNicht lesbar: ${failed.join(", ")}` : ""}\n`]);
    st("ZIP packen …");
    const blob = await makeZip(files), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `oeverblick-backup_${TODAY}.zip`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    st(`Fertig: ${ok.length} Dateien, ${Math.round(blob.size / 1e6)} MB${failed.length ? ` · nicht lesbar: ${failed.join(", ")}` : ""}`);
  }

  /* ================= Rahmen, Wege, Ereignisse ================= */
  const TABS = [["start", "Start"], ["merkliste", `<svg class="tabh" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M12 20.3C12 20.3 3 14.8 3 9.2 3 6.4 5.1 4.5 7.6 4.5c1.9 0 3.5 1.1 4.4 2.7.9-1.6 2.5-2.7 4.4-2.7 2.5 0 4.6 1.9 4.6 4.7 0 5.6-9 11.1-9 11.1z"/></svg>Merkliste`], ["fundgrube", "Fundgrube"], ["sortiment", "Sortiment"], ["timemachine", "Time Machine"], ["analyse", "Analyse"], ["einstellungen", "Einstellungen"]];
  // Time Machine: Tage mit Änderungen im Sortiment, je Tag die wichtigsten Änderungen, darunter das Sortiment an diesem Tag
  function tmDays() {
    if (memo.has("tmd")) return memo.get("tmd");
    const items = S.kat.items.filter((a) => !a.stub), m = new Map(), put = (d, k, a, x) => { d = day(d); if (!d || d > TODAY) return; const e = m.get(d) || { neu: [], var: [], down: [], up: [], gone: [] }; e[k].push(x ? { a, ...x } : { a }); m.set(d, e); };
    const firstOfPk = new Map(); for (const a of items) { const f0 = a.first ? day(a.first) : ""; const cur = firstOfPk.get(a.pk); if (cur === undefined || f0 < cur) firstOfPk.set(a.pk, f0); }
    for (const a of items) {
      if (a.first) put(a.first, firstOfPk.get(a.pk) < day(a.first) ? "var" : "neu", a);
      a.ph.forEach(([t, v], i) => { if (i && v != null && a.ph[i - 1][1] != null && v !== a.ph[i - 1][1]) put(t, v < a.ph[i - 1][1] ? "down" : "up", a, { from: a.ph[i - 1][1], to: v }); });
      if (a.gone) put(a.gone, "gone", a);
    }
    const out = [...m].map(([d, e]) => ({ d, e, n: e.neu.length + e.var.length + e.down.length + e.up.length + e.gone.length })).filter((x) => x.n).sort((x, y) => y.d.localeCompare(x.d));
    memo.set("tmd", out); return out;
  }
  function pageTM() {
    const days = tmDays();
    if (!days.length) return `<p class="kd">Noch keine Änderungen seit Beginn der Erfassung.</p>`;
    const sel = days.find((x) => x.d === S.tmDay) || days[0]; S.tmDay = sel.d; S.asof = sel.d < TODAY ? sel.d : null;
    const wd = (d) => ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][new Date(d + "T12:00:00Z").getUTCDay()];
    const strip_ = days.map((x) => { const pics = [...x.e.neu, ...x.e.var, ...x.e.down, ...x.e.up, ...x.e.gone].map((y) => y.a).filter((a) => a.thumb).slice(0, 4);
      const parts = [x.e.neu.length && `${x.e.neu.length} neu`, x.e.var.length && `${x.e.var.length} Varianten`, (x.e.down.length + x.e.up.length) && `${x.e.down.length + x.e.up.length} Preise`, x.e.gone.length && `${x.e.gone.length} weg`].filter(Boolean);
      return `<button class="tmd ${x.d === sel.d ? "on" : ""}" data-tmday="${x.d}"><span class="tmh">${wd(x.d)} ${fS(x.d)}</span><span class="tmp">${pics.map((a) => img(a.thumb)).join("")}</span><span class="tmc">${parts.join(" · ")}</span></button>`; }).join("");
    const block = (title, arr, fmt) => (arr.length ? `<div class="sec"><div class="h"><h2>${title}</h2><span class="kd">${arr.length}</span>${sortCtl("tm-s", "sort")}${vsw("tm")}</div>${(arr = S.ss["tm-s"]?.k ? (() => { const m = new Map(arr.map((y) => [y.a, y])); return ssort(arr.map((y) => y.a), "tm-s", "sort").map((a) => m.get(a)); })() : arr, "")}${VK("tm") ? tiles(arr.slice(0, S.more["tm" + title] ? 500 : 12).map((y) => y.a), false) : `<div class="tw"><table><tbody>${arr.slice(0, S.more["tm" + title] ? 500 : 12).map((y) => `<tr data-go="#/artikel?id=${encodeURIComponent(y.a.id)}"><td class="im">${img(y.a.thumb)}</td><td><div class="nm">${esc(y.a.name)} <span style="font-weight:400">${esc(y.a.kind)}</span></div><div class="kd vh">${esc(colOf(y.a))}</div></td><td class="r tn">${fmt(y)}</td><td>${favBtn(y.a.no, y.a.name)}</td></tr>`).join("")}</tbody></table></div>`}${arr.length > 12 ? `<button class="lnk" data-more="tm${esc(title)}">${S.more["tm" + title] ? "weniger" : `alle ${arr.length} zeigen`}</button>` : ""}</div>` : "");
    const e = sel.e, big = (y) => Math.abs((y.to / y.from - 1) * 100);
    return `<p class="kd" style="margin:0 0 10px">Jeder Tag, an dem sich im Sortiment etwas geändert hat. Seitlich wischen, Tag antippen.</p>
      <div class="tmstrip">${strip_}</div>
      <h2 style="margin-top:18px;font-size:15px;text-transform:none;letter-spacing:0">Änderungen am ${wd(sel.d)}, ${fD(sel.d)}</h2>
      <div class="cols tmb">${block("Neue Produkte", e.neu, (y) => pr(y.a.price))}
      ${block("Neue Farben und Größen", e.var, (y) => pr(y.a.price))}
      ${block("Preis gesenkt", e.down.slice().sort((x, y) => big(y) - big(x)), (y) => `<span class="dn">${eur(y.from)} → ${eur(y.to)}</span><div class="kd">−${Math.round(big(y))} %</div>`)}
      ${block("Preis erhöht", e.up.slice().sort((x, y) => big(y) - big(x)), (y) => `<span class="up">${eur(y.from)} → ${eur(y.to)}</span><div class="kd">+${Math.round(big(y))} %</div>`)}
      ${block("Ausgelistet", e.gone, (y) => pr(y.a.price))}</div>
      <div class="sec"><div class="h"><h2>Sortiment am ${fD(sel.d)}</h2><span class="kd">rekonstruiert aus Preisverlauf, Erscheinen und Auslisten</span></div>${pageList("sort", { embedded: true })}</div>`;
  }
  function parseHash() {
    let h = location.hash.replace(/^#\/?/, "") || "start"; const [name, qs] = h.split("?"); const p = new URLSearchParams(qs || "");
    const map = { aktuell: "fundgrube", archiv: "fundgrube", gemerkt: "merkliste", katalog: "sortiment", katalogstat: "analyse", statistik: "analyse", maerkte: "analyse" };
    return { name: map[name] || name, orig: name, p };
  }
  let rendering = false, again = false;
  async function render() {
    if (rendering) { again = true; return; }
    rendering = true;
    try {
      const { name, orig, p } = parseHash(), app = $("#app"), y = scrollY;
      const tab = ["start", "merkliste", "fundgrube", "sortiment", "timemachine", "analyse", "daten", "einstellungen"].includes(name) ? name : ["artikel", "produkt", "ausland"].includes(name) ? "sortiment" : ["angebot"].includes(name) ? "fundgrube" : name === "markt" ? "analyse" : ["suche", "benachrichtigungen"].includes(name) ? "" : "start";
      // alte Links übernehmen
      if (orig === "archiv") S.f.fund = { ...S.f.fund, zeit: "weg" };
      if ((orig === "aktuell" || orig === "archiv") && p.get("s")) S.f.fund = { ...S.f.fund, markt: [p.get("s")] };
      if (orig === "maerkte") p.set("b", "maerkte");
      if (orig === "sortiment" && p.get("markt")) { location.replace(`#/markt?id=${encodeURIComponent(p.get("markt"))}`); return; }
      if (name === "sortiment") { if (p.get("src")) { S.src = p.get("src"); S.sortCc = null; history.replaceState(null, "", "#/sortiment"); } if (p.get("land")) { S.sortCc = p.get("land"); history.replaceState(null, "", "#/sortiment"); } if (p.get("bereich")) { S.f.sort = { bereich: [p.get("bereich")] }; history.replaceState(null, "", "#/sortiment"); } if (p.get("des")) { S.f.sort = { des: [p.get("des")] }; history.replaceState(null, "", "#/sortiment"); } if (p.get("q")) { S.f.sort = { q: p.get("q") }; history.replaceState(null, "", "#/sortiment"); } if (p.get("coll")) { S.f.sort = { coll: [p.get("coll")], stand: "auch" }; S.grp = "prod"; history.replaceState(null, "", "#/sortiment"); } }
      if (!keepScroll) app.innerHTML = frame(tab, `<p class="wait">lädt …</p>`);
      const katNow = await loadKatalog();
      if (katNow.failed) { S.kat = katNow; for (const o of FALL()) linkOffer(o); } else if (S.kat?.failed) S.kat = katNow;
      const detailPage = ["artikel", "angebot", "produkt"].includes(name);
      const needR = ["sortiment", "timemachine", "markt", "analyse", "start", "gruppe", "suche", "fundgrube", "land", "ausland", "merkliste"].includes(name) || detailPage, needF = ["sortiment", "timemachine", "analyse", "start", "daten", "bausteine", "gruppe", "benachrichtigungen", "einstellungen"].includes(name) || detailPage;
      const needI = ["sortiment", "fundgrube", "artikel", "angebot", "produkt", "einstellungen", "land", "start", "daten", "ausland", "merkliste", "suche"].includes(name) || (name === "analyse" && ["laender", "exklusiv", "neuwelt", "regionen", "spannen", "kaufkraft", "wolke", "profil"].includes(p.get("b")));
      await Promise.all([loadColl(), needR ? loadRange() : null, needF ? loadFacets() : null, detailPage || name === "sortiment" || name === "fundgrube" ? loadDetails() : null, needI ? loadIntl().then(() => (name === "land" ? loadCountry(p.get("cc")) : name === "sortiment" && S.sortCc ? loadCountry(S.sortCc) : null)) : null]);
      const needArch = (name === "fundgrube" && S.f.fund.zeit) || ["artikel", "produkt", "angebot", "benachrichtigungen"].includes(name) || (name === "analyse" && p.get("b") === "fundgrube") || (name === "start" && !S.repo.archive);
      if (needArch && !S.repo.archive) loadArchive().then(() => { memo.clear(); for (const o of FALL()) linkOffer(o); render(); }).catch((e) => console.warn(e));
      let page;
      if (name === "artikel") { const a = S.kat.byId.get(p.get("id")); page = a ? pageArticle(a) : `<button class="back" data-back>← zurück</button><h1>Artikel nicht gefunden</h1>`; }
      else if (name === "produkt") page = pageProduct(ZC.normArticle(p.get("art")));
      else if (name === "angebot") { const o = FALL().find((x) => x.id === p.get("id")); page = o ? pageOffer(o) : S.repo.archive ? `<button class="back" data-back>← zurück</button><h1>Angebot nicht gefunden</h1>` : `<p class="wait">Archiv lädt …</p>`; }
      else if (name === "markt") page = pageMarket(p.get("id"));
      else if (name === "bausteine") page = pageBausteine();
      else if (name === "gruppe") page = pageGroup(p.get("t") || "des", p.get("n") || "");
      else if (name === "land") page = pageLand(p.get("cc") || "");
      else if (name === "ausland") page = pageAusland(p.get("id") || "");
      else if (name === "merkliste") page = pageMerk();
      else if (name === "suche") page = pageSearch();
      else if (name === "benachrichtigungen") { await loadState(); page = pageNotes(); }
      else if (tab === "start") page = pageStart();
      else if (tab === "fundgrube") { if (S.asof) { S.asof = null; memo.clear(); } page = pageFund(); }
      else if (tab === "sortiment") { if (S.asof) { S.asof = null; memo.clear(); } page = pageSort(); }
      else if (tab === "timemachine") page = pageTM();
      else if (tab === "analyse") page = pageAna(p.get("b") === "uebersicht" || !p.get("b") ? "sortiment" : p.get("b"));
      else if (tab === "daten") page = await pageDaten();
      else page = await pageEinst();
      S.msgs = [S.server?.err && worker.url ? `${workerErrText(S.server.err)} <button class="lnk" data-go="#/einstellungen">Einstellungen</button>` : "", S.katErr ? "Die Sortimentsdaten konnten nicht geladen werden (Verbindung?)." : ""].filter(Boolean);
      if (S.kat?.failed) page = `<div class="err">Die Sortimentsdaten konnten nicht geladen werden (Verbindung?). Ohne sie fehlen Sortiment, Artikeldetails und die Zuordnung der Fundgrube-Angebote. <button class="lnk" data-retry>Erneut versuchen</button></div>` + page;
      const keep = [".pop", ".side", ".fbar"].map((q) => { const el = $(q); return el ? [q, el.scrollTop, el.scrollLeft] : null; }).filter(Boolean);
      const keepH = keepScroll ? [...document.querySelectorAll("main .band, main .chips1, main .ppw, main .tw")].map((el) => [el.scrollLeft, el.scrollTop]) : [];   // seitliche Reihen bleiben, wo sie waren
      app.innerHTML = frame(tab === "daten" ? "einstellungen" : tab, page);
      for (const [q, t, l] of keep) { const el = $(q); if (el) { el.scrollTop = t; el.scrollLeft = l; } }
      if (!keepH.length) for (const b of document.querySelectorAll("main .chips1 button[aria-pressed=true]")) { const r = b.parentElement; if (b.offsetLeft + b.offsetWidth > r.clientWidth) r.scrollLeft = b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2; }   // gewählte Auswahl sichtbar
      if (keepH.length) document.querySelectorAll("main .band, main .chips1, main .ppw, main .tw").forEach((el, k) => { if (keepH[k]) { el.scrollLeft = keepH[k][0]; el.scrollTop = keepH[k][1]; } });
      if ($("#ppc")) drawClouds(); if ($("#woc")) drawWolke();
      for (const im of app.querySelectorAll("main [data-go] img, main [data-href] img")) { const host = im.closest("[data-go],[data-href]"); if (!host || im.closest("a") || host.tagName === "BUTTON") continue; const a = document.createElement("a"); a.className = "imgl"; a.href = host.dataset.go || host.dataset.href; if (host.dataset.href) { a.target = "_blank"; a.rel = "noopener"; } im.replaceWith(a); a.appendChild(im); }
      if (S.ppScroll) { S.ppScroll = false; setTimeout(() => { const el = $("#ppw"); if (el) scrollTo({ top: scrollY + el.getBoundingClientRect().top - 90, behavior: "smooth" }); }, 60); }
      if (S.netScroll) { S.netScroll = false; setTimeout(() => { const el = $(".netp"); if (el) scrollTo({ top: scrollY + el.getBoundingClientRect().top - 80, behavior: "smooth" }); }, 80); }
      document.title = { start: "Start", merkliste: "Merkliste", fundgrube: "Fundgrube", sortiment: "Sortiment", timemachine: "Time Machine", analyse: "Analyse", daten: "Aktueller Stand der Daten", einstellungen: "Einstellungen" }[tab] + " · Överblick";
      const want = keepScroll ? y : scrollMem.get(location.hash); scrollTo(0, want != null ? want : 0); if (keepScroll) requestAnimationFrame(() => scrollTo(0, y)); keepScroll = false;
    } catch (e) { console.error(e); $("#app").innerHTML = frame("start", `<div class="err"><b>Fehler beim Anzeigen:</b> ${esc(e.message || e)}</div>`); }
    finally { rendering = false; if (again) { again = false; keepScroll = true; render(); } }
  }
  const scrollMem = new Map(); let keepScroll = false;
  function frame(tab, page) {
    const meta = S.repo.meta, age = meta ? (Date.now() - new Date(meta.updated)) / 36e5 : 99;
    return `<header class="wx"><div class="hd"><a class="brand" href="#/start" data-go="#/start" aria-label="Startseite"><img src="icons/icon.svg?v=${APP_VERSION}" alt="" width="20" height="20">ÖVERBLICK <small>PRO</small><span class="ver">Entwurf 2</span></a><nav class="tabs" aria-label="Hauptnavigation">${TABS.map(([k, l]) => `<button data-go="#/${k}" ${tab === k ? 'aria-current="page"' : ""}>${l}</button>`).join("")}</nav><div class="mine"><form class="hsearch" role="search" onsubmit="return false"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="hq" type="search" size="1" data-gq value="${esc(S.gq || "")}" placeholder="${innerWidth < 1500 ? "Suchen" : "Sortiment und Fundgrube durchsuchen"}" aria-label="Suchen" autocomplete="off">${S.gq ? `<button type="button" class="hqx" data-qclear aria-label="Suche löschen">×</button>` : ""}</form><button class="hmsg hnote" data-go="#/benachrichtigungen" aria-label="Benachrichtigungen${noteNew() ? `, ${noteNew()} neue` : ""}" title="Benachrichtigungen">${NOTE_BELL}${noteNew() ? `<i>${noteNew()}</i>` : ""}</button>${(S.msgs || []).length ? `<button class="hmsg on" data-msgs aria-label="Meldungen der App" title="${(S.msgs || []).length ? `${S.msgs.length} Meldung${S.msgs.length === 1 ? "" : "en"} der App` : ""}"><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M12 3.5 22 20.5H2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10v5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.6" r="1.1" fill="currentColor"/></svg>${(S.msgs || []).length ? `<i>${S.msgs.length}</i>` : ""}</button>` : ""}${meta ? `<span class="${age > 3 || !navigator.onLine ? "up" : ""}">${navigator.onLine ? "" : "Offline · "}Stand ${rel(meta.updated)}</span>` : "keine Daten"}</div></div>${S.msgOpen && (S.msgs || []).length ? `<div class="msgp">${S.msgs.map((m) => `<p>${m}</p>`).join("")}</div>` : ""}</header><main class="wx">${page}</main>`;
  }
  const rerender = () => { keepScroll = true; render(); };
  let rzW = innerWidth, rzT; addEventListener("resize", () => { if (Math.abs(innerWidth - rzW) < 30) return; clearTimeout(rzT); rzT = setTimeout(() => { rzW = innerWidth; rerender(); }, 250); });
  const setF = (tab, k, v) => { S.f[tab] = { ...S.f[tab], [k]: v }; S.shown = innerWidth < 700 ? 40 : 150; };
  const tabKey = () => (["sortiment", "timemachine"].includes(parseHash().name) ? "sort" : "fund");
  function exportCSV(tab) {
    const list = apply(tab, S.f[tab]);
    const cols = tab === "fund" ? [["Artikel", (o) => o.art ? o.art.name : o.title], ["Beschreibung", (o) => o.product_description], ["Artikelnummer", (o) => fNo(o.no)], ["Markt", (o) => o.market], ["Zustand", (o) => o.condition], ["Grund", (o) => o.reason_discount], ["Preis", (o) => o.price], ["Regulär", (o) => o.orig], ["Rabatt %", (o) => o.disc], ["eingestellt", (o) => (o.base ? "" : o.start)], ["weg", (o) => o.end || ""]]
      : [["Name", (a) => a.name], ["Produkt", (a) => a.kind], ["Farbe/Größe", (a) => ausOf(a)], ["Artikelnummer", (a) => fNo(a.no)], ["Bereich", (a) => a.top], ["Preis", (a) => a.price], ["Vorher", (a) => a.prev || ""], ["neu seit", (a) => day(a.first) || ""], ["ausgelistet", (a) => day(a.gone) || ""], ["Märkte", (a) => a.nMk ?? ""], ["Bewertung", (a) => a.rating || ""]];
    const cell = (v) => { const s = String(v ?? ""); return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const text = "﻿" + [cols.map((c) => c[0]).join(";"), ...list.map((o) => cols.map((c) => cell(c[1](o))).join(";"))].join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); a.download = `zweite-chance_${tab === "fund" ? "fundgrube" : "sortiment"}_${TODAY}.csv`; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button,[data-go],[data-runsearch],th[data-sortby],th[data-ts],label[data-addk],[data-intl],[data-bund],[data-href],[data-net],[data-edge],[data-netreset],g[data-excc],[data-set]");
    if (S.open && !e.target.closest(".pop") && !(t && t.dataset.pop)) { S.open = null; S.sq = {}; if (!t) return rerender(); }
    if (!t || t.tagName === "A") return;
    const d = t.dataset, tab = tabKey();
    if (d.fav) { e.stopPropagation(); e.preventDefault(); return toggleFav(d.fav, d.label || d.fav); }
    if (d.go) {
      e.preventDefault();
      if (d.set2) { const j = d.set2.indexOf("|"); S[d.set2.slice(0, j)] = d.set2.slice(j + 1); }
      if (d.go === "#treffer") { $("#treffer")?.scrollIntoView({ behavior: "smooth" }); return; }
      if (d.pre === "newmine") S.f.fund = { markt: [...MINE()], besuch: true };
      if (d.pre === "favchg") S.f.sort = { gemerkt: true, chg: "any" };
      if (d.pre?.startsWith("markt:")) S.f.fund = { markt: [d.pre.slice(6)] };
      if (d.pre?.startsWith("des:")) S.f.fund = { des: [d.pre.slice(4)] };
      if (d.pre?.startsWith("q:")) S.f.fund = { q: d.pre.slice(2) };
      if (d.pre?.startsWith("mkts:")) { S.f.fund = { markt: d.pre.slice(5).split(",") }; S.fmInit = true; }
      if (d.pre === "rare") { S.f.fund = { regulaer: "weg" }; S.fmInit = true; scrollTo(0, 0); }
      if (d.pre?.startsWith("f:")) { S.f.fund = { ...JSON.parse(d.pre.slice(2)), ...(S.f.fund.markt ? { markt: S.f.fund.markt } : {}) }; S.fmInit = true; }
      if (d.pre?.startsWith("{")) { S.f.sort = JSON.parse(d.pre); if (S.f.sort.coll) S.grp = "prod"; }
      scrollMem.set(location.hash, scrollY);
      if (location.hash === d.go) return render();
      location.hash = d.go; return;
    }
    if (d.set !== undefined) { const j = d.set.indexOf("|"), k = d.set.slice(0, j); S[k] = d.set.slice(j + 1); if (k === "ppSel" && S.ppSel) S.ppScroll = !t.closest("#ppw"); return rerender(); }
    if (d.alarm) return addAlarm(d.alarm);
    if (d.mkreset !== undefined) { S.mkF = S.mkT = S.mkW = ""; return rerender(); }
    if (d.src) { const [k, cc] = d.src.split("|"); S.src = k; S.sortCc = cc || null; S.shown = ovN(); return rerender(); }
    if (d.uf) { const [tb, k, v] = d.uf.split("|"), D = DEF[tb]?.find((x) => x.k === k), cur = (S.f[tb] ||= {})[k]; setF(tb, k, ["hfb", "tech"].includes(k) || D?.t === "multi" ? (cur?.length === 1 && cur[0] === v || !v ? null : [v]) : cur === v || !v ? null : v); S.shown = ovN(); return rerender(); }
    if (d.techset) { const [tb, lb] = d.techset.split("|"), c0 = (S.f[tb].tech || [])[0]; setF(tb, "tech", c0 === lb ? null : [lb]); S.shown = innerWidth < 700 ? 40 : 150; return rerender(); }
    if (d.qclear !== undefined) { S.gq = ""; const i = $("#hq"), box = $("#sres"); if (i) i.value = ""; if (box) box.innerHTML = searchBody(""); else await render(); $(".hqx")?.remove(); (i || $("#hq"))?.focus(); return; }
    if (d.landgo !== undefined) { const [cc, h] = d.landgo.split("|"); S.sortCc = cc || null; S.slH = h || ""; S.slSt = ""; S.shown = innerWidth < 700 ? 40 : 150; if (location.hash.startsWith("#/sortiment")) return rerender(); location.hash = "#/sortiment"; return; }
    if (d.back !== undefined) { history.length > 1 ? history.back() : (location.hash = "#/start"); return; }
    if (d.runsearch) { const r = allRules().find((x) => x.id === d.runsearch); if (!r) return; S.f.fund = r.ui ? JSON.parse(JSON.stringify(r.ui)) : { q: (r.keywords || []).join(" ") || (r.article_numbers || []).join(" "), ...(r.stores?.length ? { markt: r.stores.filter((s) => storeList().some((x) => x.id === s)) } : {}), ...(r.max_price ? { preis: { max: String(r.max_price) } } : {}) }; location.hash = "#/fundgrube"; return; }
    if (d.sortby) { if (S.sort[tab] === d.sortby) S.rev[tab] = !S.rev[tab]; else { S.sort[tab] = d.sortby; S.rev[tab] = false; } return rerender(); }
    if (d.srev) { const c = S.ss[d.srev] || {}; S.ss[d.srev] = { ...c, rev: !c.rev }; return rerender(); }
    if (d.ts) { const [id, k] = d.ts.split("|"), c = S.ts[id] || {}; S.ts[id] = c.k === k ? { k, rev: !c.rev } : { k, rev: false }; return rerender(); }
    if (d.pop) { S.open = S.open === d.pop ? null : d.pop; S.sq = {}; return rerender(); }
    if (d.addk) { S.open = d.addk; return rerender(); }
    if (d.shut !== undefined) { S.open = null; return rerender(); }
    if (d.untok) { if (d.untok === "q") setF(tab, "q", ""); else { const cur = S.f[tab][d.untok]; setF(tab, d.untok, Array.isArray(cur) ? cur.filter((x) => x !== d.v) : null); } return rerender(); }
    if (d.reset) { setF(tab, d.reset, null); S.open = null; return rerender(); }
    if (d.more) { S.more[d.more] = !S.more[d.more]; return rerender(); }
    if (d.net !== undefined) { S.netSel = d.net || null; S.netEdge = null; S.netScroll = !!d.net; return rerender(); }
    if (d.edge !== undefined) { S.netEdge = d.edge === "" ? null : +d.edge; S.netScroll = d.edge !== ""; return rerender(); }
    if (d.netreset !== undefined) { S.netVB = null; return rerender(); }
    if (d.bund) { S.more["b" + d.bund] = !S.more["b" + d.bund]; return rerender(); }
    if (d.vk) { S.view[d.vk] = d.vv; lsSet(LS.view, S.view); return rerender(); }
    if (d.gal) { const b = $("#bigimg img"); if (b) b.src = d.gal; t.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === t)); return; }
    if (d.href) { e.preventDefault(); window.open(d.href, "_blank", "noopener"); return; }
    if (d.clear !== undefined) { S.f[tab] = {}; S.shown = 150; return rerender(); }
    if (d.showmore !== undefined) { S.shown += 150; return rerender(); }
    if (d.view) { S.view[tab] = d.view; lsSet(LS.view, S.view); return rerender(); }
    if (d.grp) { S.grp = d.grp; return rerender(); }
    if (d.ov) { S.ovIkea = d.ov === "1"; return rerender(); }
    if (d.hbdoc) { S.hbDoc = d.hbdoc; return rerender(); }
    if (d.tmday) { S.tmDay = d.tmday; memo.clear(); return rerender(); }
    if (d.intl) { S.intlCc = d.intl; return rerender(); }
    if (d.heat) { S.heatSort = d.heat; return rerender(); }
    if (d.scroll) { document.getElementById(d.scroll)?.scrollIntoView({ behavior: "smooth" }); return; }
    if (d.export) return exportCSV(d.export);
    if (d.follow) {
      const { k, v } = JSON.parse(d.follow), mine = S.rules.filter((r) => r.sub && r.sub.k === k && r.sub.v === v);
      if (allRules().some((r) => r.sub && r.sub.k === k && r.sub.v === v)) {
        if (!mine.length) { toast("Dieser Eintrag stammt aus der Sicherung und ist erst mit verbundenem Hilfsdienst änderbar."); return; }
        if (!confirmTwice(`${subLabel({ k, v })} nicht mehr folgen?`)) return;
        S.rules = S.rules.filter((r) => !mine.includes(r)); await persistRules(true); toast("Nicht mehr gefolgt. Früherer Stand bleibt wiederherstellbar.");
      } else {
        S.rules.push({ id: newId(), name: `Folgen: ${subLabel({ k, v })}`, enabled: true, notify: true, sub: { k, v, raw: k === "des" ? S.facets?.praw.get(v) || [v] : undefined }, stores: MINE() });
        if (await persistRules()) toast(`Du folgst ${esc(subLabel({ k, v }))}. Telegram meldet Neuheiten, Auslistungen, Preisänderungen und Fundgrube-Angebote in deinen Märkten.`);
      }
      memo.clear(); return rerender();
    }
    if (d.crumb !== undefined) { S.f.sort = d.crumb ? JSON.parse(d.crumb) : {}; S.grp = d.crumb && JSON.parse(d.crumb).coll ? "prod" : S.grp; location.hash = "#/sortiment"; return; }
    if (d.srtpick === "nah" && !geo()) { if (!navigator.geolocation) { toast("Dein Browser gibt keinen Standort heraus."); return; } toast("Standort wird ermittelt …"); navigator.geolocation.getCurrentPosition((pos) => { S.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude }; try { localStorage.setItem("zc.geo", JSON.stringify(S.geo)); } catch {} S.sort.fund = "nah"; rerender(); }, () => toast("Standort nicht freigegeben. Sortierung nach Entfernung geht nur mit Standortfreigabe."), { timeout: 15000, maximumAge: 3600e3 }); return; }
    if (d.srtpick && t.tagName === "BUTTON") { const tk = tabKey(); S.sort[tk] = d.srtpick; S.rev[tk] = false; return rerender(); }
    if (d.minedel) { lsSet(LS.mine, MINE().filter((x) => x !== d.minedel)); memo.clear(); return rerender(); }
    if (d.mineadd) { lsSet(LS.mine, [...new Set([...MINE(), d.mineadd])]); S.sq.mk = ""; memo.clear(); return rerender(); }
    if (d.ruleed !== undefined) { S.re = S.re === d.ruleed ? "" : d.ruleed; return rerender(); }
    if (d.prio) { const [id, v] = d.prio.split("|"), r = S.rules.find((x) => x.id === id); if (r) { r.prio = +v; await persistRules(); memo.clear(); } return rerender(); }
    if (d.msgs !== undefined) { S.msgOpen = !S.msgOpen; return rerender(); }
    if (d.sidetg !== undefined) { S.view.sideSort = S.view.sideSort === "an" ? "" : "an"; lsSet(LS.view, S.view); return rerender(); }
    if (d.exv) { S.exV = d.exv; S.more.exk = false; return rerender(); }
    if (d.nwv) { S.nwV = d.nwv; return rerender(); }
    if (d.excc !== undefined && t.tagName !== "SELECT") { S.exCc = d.excc; S.more.exk = false; return rerender(); }
    if (d.exso) { S.exSo = d.exso; return rerender(); }
    if (d.hiso) { S.hiSo = d.hiso; return rerender(); }
    if (d.nwso) { S.nwSo = d.nwso; return rerender(); }
    if (d.loso) { S.loSo = d.loso; return rerender(); }
    if (d.qso) { S.qSo = d.qso; return rerender(); }
    if (d.exs) { S.exS = d.exs; return rerender(); }
    if (d.exn) { S.exN = d.exn; return rerender(); }
    if (d.mkt) { setF("fund", "markt", d.mkt === "mine" ? [...MINE()] : []); return rerender(); }
    if (d.st !== undefined) { setF("sort", "stand", d.st); return rerender(); }
    if (d.zt !== undefined) { setF(tab, "zeit", d.zt); return rerender(); }
    if (d.desfilter) { location.hash = `#/gruppe?t=des&n=${encodeURIComponent(d.desfilter)}`; return; }
    if (d.savesearch !== undefined) {
      S.rules.push({ id: newId(), enabled: true, notify: true, ...ruleFields(S.f.fund) });
      if (await persistRules()) toast("Suche gemerkt. Telegram meldet neue Treffer."); memo.clear(); return rerender();
    }
    if (d.editrule) { const r = S.rules.find((x) => x.id === d.editrule); if (!r?.ui) return; S.f.fund = JSON.parse(JSON.stringify(r.ui)); S.fmInit = true; S.editRule = r.id; location.hash = "#/fundgrube"; return; }
    if (d.saveedit !== undefined) { const r = S.rules.find((x) => x.id === S.editRule); if (r) { Object.assign(r, ruleFields(S.f.fund)); if (await persistRules()) toast("Suche geändert."); } S.editRule = null; memo.clear(); location.hash = "#/einstellungen"; return; }
    if (d.canceledit !== undefined) { S.editRule = null; location.hash = "#/einstellungen"; return; }
    if (d.bell) { e.stopPropagation(); e.preventDefault(); return toggleBell(d.bell, d.label || d.bell); }
    if (d.notify) { const r = S.rules.find((x) => x.id === d.notify); if (!r) { toast("Dieser Eintrag stammt aus der Sicherung und ist erst mit verbundenem Hilfsdienst änderbar."); return; } const onNow = r.notify !== false && r.enabled !== false; r.notify = !onNow; r.enabled = true; await persistRules(); memo.clear(); return rerender(); }
    if (d.delrule) { const r = S.rules.find((x) => x.id === d.delrule); if (!r || !confirmTwice(`„${isFavRule(r) ? r.name : ruleText(r)}“ entfernen?`)) return; S.rules = S.rules.filter((x) => x.id !== r.id); await persistRules(true); memo.clear(); toast("Entfernt. Früherer Stand bleibt wiederherstellbar."); return rerender(); }
    if (d.restore) { if (!confirmTwice("Diesen früheren Stand der Merkliste wiederherstellen?")) return; try { const snap = await worker.call("GET", null, { path: `/api/history?id=${encodeURIComponent(d.restore)}` }); S.rules = ZC.dedupeRules(snap.rules || []).map(withId); S.hist = null; await persistRules(true); memo.clear(); toast("Früherer Stand wiederhergestellt."); rerender(); } catch (err) { toast(`Nicht möglich: ${esc(err.message)}`); } return; }
    if (d.asofOff !== undefined) { S.asof = null; memo.clear(); return rerender(); }
    if (d.retry !== undefined) { S.kat = null; memo.clear(); return render(); }
    if (d.backup !== undefined) { t.disabled = true; backup().catch((err) => { const el = $("#bk"); if (el) el.textContent = `Fehler: ${err.message || err}`; }).finally(() => { t.disabled = false; }); return; }
    if (d.logout !== undefined) { lsSet(LS.key, null); lsSet(LS.pw, null); location.reload(); }
  });
  document.addEventListener("change", (e) => {
    const t = e.target, d = t.dataset, tab = tabKey();
    if (d.k) { const def = DEF[tab].find((x) => x.k === d.k); if (def.t === "multi") { const cur = S.f[tab][d.k] || []; setF(tab, d.k, t.checked ? [...cur, d.v] : cur.filter((x) => x !== d.v)); } else { setF(tab, d.k, d.v); S.open = null; } return rerender(); }
    if (d.mine) { setF(tab, d.mine, t.checked ? [...MINE()] : []); return rerender(); }
    if (d.tg) { setF(tab, d.tg, t.checked); S.open = null; return rerender(); }
    if (d.range) { const cur = S.f[tab][d.range] || {}; setF(tab, d.range, { ...cur, [d.side]: t.value }); return rerender(); }
    if (d.asof !== undefined) { S.asof = t.value && t.value < TODAY ? t.value : null; memo.clear(); S.shown = 150; if (S.asof && !S.repo.archive) loadArchive().then(() => { memo.clear(); for (const o of FALL()) linkOffer(o); rerender(); }); return rerender(); }
    if (d.srt) { S.sort[d.srt] = t.value; return rerender(); }
    if (d.fab !== undefined) { S.faB = t.value; return rerender(); }
    if (d.excc !== undefined) { S.exCc = t.value; return rerender(); }
    if (d.avsel !== undefined) { S.avMk = t.value; return rerender(); }
    if (d.landsel !== undefined) { S.sortCc = t.value || null; S.src = "de"; S.shown = innerWidth < 700 ? 40 : 150; return rerender(); }
    if (d.srtpick) { S.sort[tab] = d.srtpick; S.rev[tab] = false; return rerender(); }
    if (d.srtdir) { S.rev[tab] = d.srtdir === "1"; S.open = null; return rerender(); }
    if (d.ssel) { S.ss[d.ssel] = { k: t.value, rev: false }; return rerender(); }
    if (d.grppick) { S.grp = d.grppick; return rerender(); }
    if (d.viewpick) { S.view[tab] = d.viewpick; lsSet(LS.view, S.view); return rerender(); }
    if (d.cmp !== undefined) { S.cmp = t.value; return rerender(); }
    if (d.intloff) { const off = lsGet(LS.intlOff, []); lsSet(LS.intlOff, t.checked ? off.filter((x) => x !== d.intloff) : [...new Set([...off, d.intloff])]); memo.clear(); return rerender(); }
    if (d.minepick) { const m = MINE(); lsSet(LS.mine, t.checked ? [...new Set([...m, d.minepick])] : m.filter((x) => x !== d.minepick)); memo.clear(); return rerender(); }
  });
  document.addEventListener("toggle", (e) => { const d = e.target.dataset; if (d && d.fd) S.fo[d.fd] = e.target.open; if (d && d.eb) (S.eb ||= {})[d.eb] = e.target.open; }, true);
  document.addEventListener("submit", (e) => { if (e.target.dataset?.alarmform !== undefined) { e.preventDefault(); const i = e.target.elements.n; addAlarm(i.value); return; } if (e.target.dataset?.ruleform) { e.preventDefault(); saveRule(e.target); return; } if (e.target.id === "wurl") { e.preventDefault(); lsSet(LS.workerUrl, new FormData(e.target).get("u").trim()); toast("Gespeichert, lade neu …"); setTimeout(() => location.reload(), 600); } });
  let qt;
  document.addEventListener("input", (e) => {
    const d = e.target.dataset, id = e.target.id;
    const refocus = () => { const i = document.getElementById(id); if (i) { i.focus(); i.setSelectionRange?.(i.value.length, i.value.length); } };
    if (d.sq) { S.sq[d.sq] = e.target.value; clearTimeout(qt); qt = setTimeout(async () => { keepScroll = true; await render(); refocus(); }, 150); return; }
    if (d.gq !== undefined) { clearTimeout(qt); const v = e.target.value; qt = setTimeout(async () => {
      S.gq = v; const box = $("#sres");
      if (box && location.hash.startsWith("#/suche")) { box.innerHTML = searchBody(v); const x = $(".hqx"); if (v && !x) $(".hsearch")?.insertAdjacentHTML("beforeend", `<button type="button" class="hqx" data-qclear aria-label="Suche löschen">×</button>`); else if (!v && x) x.remove(); return; }   // nur die Ergebnisse tauschen, nichts wird neu geladen
      location.hash = "#/suche"; await new Promise((r) => setTimeout(r, 30)); refocus(); }, 200); return; }
    if (d.q) { clearTimeout(qt); const v = e.target.value; qt = setTimeout(async () => { setF(d.q, "q", v); keepScroll = true; await render(); refocus(); }, 300); }
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset?.range) { e.preventDefault(); const tb = tabKey(), dd = e.target.dataset, cur = S.f[tb][dd.range] || {}; setF(tb, dd.range, { ...cur, [dd.side]: e.target.value }); S.open = null; rerender(); return; } if (e.key === "Escape" && S.open) { S.open = null; rerender(); } if (e.key === "Enter" && e.target.matches?.("tr[data-go],div[data-go]")) e.target.click(); });
  window.addEventListener("hashchange", () => { S.open = null; render(); });

  /* ================= Start ================= */
  function loginForm(message) {
    return new Promise((resolve) => {
      const box = $("#login"); box.hidden = false; $("#app").hidden = true;
      const form = $("#login-form"), msg = $("#login-msg"), pw = $("#login-pw");
      msg.textContent = message || ""; pw.focus();
      form.onsubmit = async (e) => {
        e.preventDefault(); msg.textContent = "Prüfe …"; form.querySelector("button").disabled = true;
        try {
          const b64 = await ZC.deriveKeyB64(pw.value); AUTH.key = await ZC.importKey(b64); AUTH.pw = pw.value;
          await loadRepo(); lsSet(LS.key, b64); lsSet(LS.pw, pw.value);
          box.hidden = true; $("#app").hidden = false; resolve();
        } catch (err) { msg.textContent = err instanceof AuthError ? "Passwort stimmt nicht." : `Fehler: ${err.message || err}`; form.querySelector("button").disabled = false; pw.select(); }
      };
    });
  }
  async function unlock() {
    const k = lsGet(LS.key, null);
    if (k) { try { AUTH.key = await ZC.importKey(k); AUTH.pw = lsGet(LS.pw, null); await loadRepo(); return; } catch (e) { if (!(e instanceof AuthError)) throw e; lsSet(LS.key, null); } }
    await loginForm();
  }
  async function refresh() {
    const m = await getBin("meta.bin").catch(() => null);
    if (!m || m.updated === S.repo.meta?.updated) return;
    await loadRepo().catch(() => {});
    { S.kat = null; S.rng = undefined; S.facets = undefined; S.details = undefined; S.state = undefined; S.repo.runs = null; S.check = undefined; S.snaps = undefined; memo.clear(); await loadKatalog(); toast("Neue Daten geladen."); rerender(); }
  }
  async function init() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
    fetch("index.html", { cache: "no-store" }).then((r) => r.text()).then((t) => { const m = /app\.js\?v=([a-z0-9]+)/.exec(t), cur = [...document.scripts].map((x) => /app\.js\?v=([a-z0-9]+)/.exec(x.src)?.[1]).find(Boolean); if (m && cur && m[1] !== cur && !sessionStorage.getItem("zc.reload")) { sessionStorage.setItem("zc.reload", "1"); location.reload(); } }).catch(() => {});   // alte Version im Zwischenspeicher: einmal neu laden   // Offline: App und letzte Daten im Browser
    addEventListener("online", () => { refresh(); rerender(); }); addEventListener("offline", rerender);
    await unlock();
    document.body.classList.remove("locked");
    render().then(loadState).then(() => { if (S.state && lsGet(LS.notes, null) == null) lsSet(LS.notes, S.state.sent?.at(-1)?.ts || new Date().toISOString()); else if (noteNew() && parseHash().name !== "benachrichtigungen") rerender(); }).catch(() => {});   // Zahl an der Glocke
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
    setInterval(refresh, 10 * 60 * 1000);
  }
  // Gesicherte Fotos (k/img-*.bin): nur wenn das IKEA-Bild nicht mehr lädt
  const IMGX = { idx: undefined, packs: new Map() };
  document.addEventListener("error", async (e) => {
    const im = e.target;
    if (!(im instanceof HTMLImageElement) || im.dataset.fb || !im.src.startsWith(K_IMG)) return;
    im.dataset.fb = "1";
    const key = im.src.slice(K_IMG.length).split("?")[0], large = /[?&]f=(xl|l|s)\b/.test(im.src) && !/f=x?xs/.test(im.src);
    try {
      if (IMGX.idx === undefined) IMGX.idx = (await tryLoad(getK("img-index.bin"))) || null;
      const hit = IMGX.idx?.[key]; if (!hit) return;
      if (!IMGX.packs.has(hit[0])) IMGX.packs.set(hit[0], tryLoad(getK(`img-${hit[0]}.bin`)));
      const pack = await IMGX.packs.get(hit[0]), b = (large && pack?.[key + "@l"]) || pack?.[key];
      if (b) { im.src = `data:image/webp;base64,${b}`; im.title = "gesichertes Foto (bei IKEA nicht mehr verfügbar)"; }
    } catch { /* ohne gesichertes Foto bleibt die Lücke */ }
  }, true);
  window.ZCApp = { state: S, render };
  init().catch((e) => { $("#app").innerHTML = `<div class="err wx"><b>Start fehlgeschlagen:</b> ${esc(e.message || e)}</div>`; });
})();

/* Entwurf der nächsten Version (Adresse neu.html). Ein Filter, viele Ansichten; der gesamte Zustand steht in der Adresse.
   Teil 1 (Daten, Merkliste, Einordnung) ist wörtlich aus app.js 2.80 übernommen, damit beide Oberflächen gleich zählen.
   Bewusst anders: Technik-Merkmale (flagsFrom) – „matter Oberfläche“ ist kein Matter, „Smartphone“ nicht Smart. */
(function () {
  "use strict";

  /* ================= Grundlagen ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NF = new Intl.NumberFormat("de-DE"), NF2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf = (v) => (v == null ? "–" : NF.format(v));
  const eur = (v) => (v == null ? "–" : `${NF2.format(v)}\u00a0€`);
  const eur0 = (v) => (v == null ? "–" : `${NF.format(Math.round(v))}\u00a0€`);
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
  const LS = { key: "zc.k", pw: "zc.p", rules: "zc.rules", lastVisit: "zc.lastVisit", mine: "zc.mymarkets", workerUrl: "zc.w", view: "zc.v3.view", intlOff: "zc.intlOff" };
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
      o.gone = o.status === "gone" ? o.last_seen : null;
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
  const cmpOk = (e, p) => e != null && e >= 0.05 && p > 0 && e / p >= 0.5 && e / p <= 2;
  function abroad(a) {      // [{c, v, eur}] je Land, in dem es den Artikel gibt; eur = null, wenn der Vergleich unplausibel ist (odd)
    const I = S.intl, i = I?.pos.get(a.id); if (i == null) return [];
    const off = new Set(lsGet(LS.intlOff, []));
    return I.countries.filter((c) => !off.has(c.cc)).map((c) => ({ c, v: I.p[c.cc]?.[i] })).filter((x) => x.v != null).map((x) => { const e = toEur(x.c, x.v); return cmpOk(e, a.price) ? { ...x, eur: e } : { ...x, eur: null, odd: e != null }; });
  }
  const TILE = { ca: [1, 1], us: [1, 2], mx: [1, 3], co: [2, 4], cl: [2, 5], no: [6, 0], se: [7, 0], fi: [8, 0], ie: [4, 1], gb: [5, 1], dk: [6, 1], ee: [8, 1], nl: [5, 2], de: [6, 2], pl: [7, 2], lv: [8, 2],
    be: [5, 3], cz: [6, 3], sk: [7, 3], lt: [8, 3], fr: [5, 4], ch: [6, 4], at: [7, 4], hu: [8, 4], pt: [4, 5], es: [5, 5], it: [6, 5], si: [7, 5], hr: [8, 5], ro: [9, 5], rs: [8, 6],
    il: [9, 7], sa: [10, 8], ae: [11, 8], in: [12, 8], kr: [15, 5], jp: [16, 5], th: [13, 9], ph: [15, 9], my: [13, 10], sg: [13, 11], au: [15, 11], nz: [16, 12] };
  async function loadDetails() {
    if (S.details !== undefined) return S.details;
    const d = await tryLoad(getK("details.bin"));
    if (d === undefined) return null;
    if (!d) return (S.details = null);
    const T = d.s, ix = Object.fromEntries(d.f.map((f, i) => [f, i])), m = new Map();
    for (const row of d.r) m.set(row[0], Object.fromEntries(d.f.slice(1).map((f) => [f, T[row[ix[f]]]])));
    return (S.details = m);
  }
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
  const serN = () => { if (!memo.has("sern")) { const m = new Map(); for (const a of S.kat.items) if (!a.stub && a.type !== "SPR") m.set(a.name, (m.get(a.name) || 0) + 1); memo.set("sern", m); } return memo.get("sern"); };
  const isSer = (n) => (serN().get(n) || 0) > 1, nSer = (l) => new Set(l.map((a) => a.name).filter(isSer)).size;
  const IKTAG = { TIME_RESTRICTED_OFFER: "befristetes Angebot", NEW_LOWER_PRICE: "neuer niedrigerer Preis", FAMILY_PRICE: "Family-Preis", LOWER_CURRENT_REGULAR_PRICE_IN_STORE: "im Markt günstiger" };
  const isTemp = (a) => a.tag === "TIME_RESTRICTED_OFFER" || (!!a.vto && a.vto <= dIso(-90));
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
  const BELLON = (no) => favRules().some((r) => ZC.normArticle(r.article_numbers[0]) === ZC.normArticle(no) && r.notify !== false && r.enabled !== false);
  async function toggleBell(no, label) {
    const key = ZC.normArticle(no), mine = S.rules.filter((r) => isFavRule(r) && ZC.normArticle(r.article_numbers[0]) === key);
    if (!mine.length) { S.rules.push({ id: newId(), name: `${label} ${fNo(key)}`, enabled: true, notify: true, article_numbers: [fNo(key)] }); await persistRules(); toast(`Gemerkt mit Benachrichtigung: Telegram meldet, sobald „${esc(label)}“ in einer Fundgrube auftaucht.`); }
    else { const on1 = mine.some((r) => r.notify !== false && r.enabled !== false); for (const r of mine) { r.notify = !on1; r.enabled = true; } await persistRules(); toast(on1 ? "Benachrichtigung aus. Der Artikel bleibt gemerkt." : "Benachrichtigung an."); }
    memo.clear(); rerender();       // an Ort und Stelle bleiben
  }
  const lastChg = (a) => (a.ph.length > 1 ? { d: day(a.ph[a.ph.length - 1][0]), from: a.ph[a.ph.length - 2][1], to: a.ph[a.ph.length - 1][1] } : null);
  const hay = (o) => o._h || (o._h = fold(`${o.name || o.title} ${o.kind || o.product_description} ${o.offer_description || ""} ${o.no} ${fNo(o.no)} ${o.col || ""} ${o.market || ""} ${o.cat || ""}`));
  const qok = (o, q) => { if (!q) return true; const terms = fold(q).split(/\s+/).filter(Boolean); const h = hay(o); return terms.every((t) => h.includes(t)); };
  const fundNow = () => { if (!memo.has("fn")) memo.set("fn", FA().reduce((m, o) => m.set(o.no, [...(m.get(o.no) || []), o]), new Map())); return memo.get("fn"); };
  const condRank = (o) => { const c = fold(o.condition || ""); return /neu|new/.test(c) ? 0 : /sehr gut/.test(c) ? 1 : /gut/.test(c) ? 2 : /ordnung|akzept/.test(c) ? 3 : 4; };
  const img = (src, alt = "") => (src ? `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async">` : `<span class="noimg" aria-hidden="true"></span>`);
  const shortKind = (o) => (o.art ? o.art.kind : String(o.product_description || "").split(",")[0].slice(0, 48));
  const HFB_DE = { "Bedroom furniture": "Schlafzimmermöbel", "Kitchen & appliances": "Küche & Elektrogeräte", "Living room seating": "Wohnzimmer-Sitzmöbel", "Decoration": "Dekoration", "Living room storage": "Wohnzimmer-Aufbewahrung", "Children's IKEA": "Kinder-IKEA", "Home organisation": "Ordnung & Aufbewahrung", "Lighting & Home electronics": "Beleuchtung & Heimelektronik", "Eating": "Essen", "Cooking": "Kochen", "Workspaces": "Arbeitsplätze", "Outdoor": "Outdoor", "Bed and bath textiles": "Bett- und Badtextilien", "Dining": "Esszimmer", "Bathroom": "Bad", "Home textiles": "Heimtextilien", "Beds & Mattresses": "Betten & Matratzen", "Rugs": "Teppiche", "Consumer packaged food goods": "Lebensmittel", "Other business opportunities": "Sonstiges" };
  const latin = (n) => (n || "").replace(/[^\u0000-\u024F\u1E00-\u1EFF]+/g, " ").replace(/\s{2,}/g, " ").trim();
  const geo = () => { try { return S.geo || (S.geo = JSON.parse(localStorage.getItem("zc.geo") || "null")); } catch { return null; } };
  const distKm = (mid) => { const g = geo(), st = S.rng?.byId[mid]; if (!g || !st?.lat) return null; const R = 6371, r = Math.PI / 180, dLa = (st.lat - g.lat) * r, dLo = (st.lng - g.lng) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(g.lat * r) * Math.cos(st.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const REG = [["nord", "Nordeuropa und Baltikum", ["dk", "se", "fi", "no", "ee", "lv", "lt"]], ["west", "West- und Mitteleuropa", ["de", "nl", "be", "fr", "ie", "gb", "at", "ch"]], ["sued", "Südeuropa", ["it", "es", "pt"]], ["ost", "Mittel- und Osteuropa", ["pl", "cz", "sk", "hu", "ro", "hr", "si", "rs"]],
    ["nam", "Nordamerika", ["us", "ca"]], ["lat", "Lateinamerika", ["mx", "cl", "co"]], ["nah", "Naher Osten", ["il", "sa", "ae"]], ["asi", "Asien", ["jp", "kr", "in", "th", "sg", "my", "ph"]], ["oze", "Ozeanien", ["au", "nz"]]];
  const REG_COL = { nord: "#2f6fb0", west: "#6b7079", sued: "#c07a1c", ost: "#7a4fa3", nam: "#c8323c", lat: "#d0558f", nah: "#2f8a4e", asi: "#1c9aa0", oze: "#8a6d3b" };
  const deTwinItem = (id) => { const x = S.intl?.x?.[id]; if (!x || !x[7]) return null; const nk = nameKey(x[0]), hk = headKey(x[8] || x[1]);
    const l = S.kat.items.filter((a) => !a.stub && !a.gone && a.pa === x[7] && a.sers.some((n) => fold(n) === nk)); return l.find((a) => headKey(a.kind) === hk) || null; };
  const cnD = (cc) => (cc === "de" ? "Deutschland" : CN(cc));
  const hfbAt = (i) => { const I = S.intl; if (I.h) return I.hl[I.h[i]] || ""; const id = I.ids[i]; return S.kat.byId.get(id)?.hfb || I.x[id]?.[6] || ""; };
  const hfbLbl = (h) => HFB_DE[h] || h || "ohne Angabe";
  const countBy = (l, f) => [...l.reduce((m, x) => { const k = f(x); return m.set(k, (m.get(k) || 0) + 1); }, new Map())].sort((x, y) => y[1] - x[1]);
  const eurAt = (c, i) => { const e = toEur(c, (S.intl.p[c.cc] || [])[i]); return e != null && e >= 0.05 ? e : null; };
  const nameKey = (n) => fold(latin(n || "").replace(/\s*\b(19|20)\d\d\b/, "").trim());
  function deProd() {
    if (S._dp?.n === S.kat.items.length && S._dp.u === S.intl?.updated) return S._dp;
    const dePK = new Set(), deNames = new Set(), dePKK = new Set();
    for (const a of S.kat.items) { if (a.stub || a.gone) continue; for (const n of a.sers) { deNames.add(fold(n)); if (a.pa) { dePK.add(fold(n) + "|" + a.pa); dePKK.add(fold(n) + "|" + a.pa + "|" + headKey(a.kind)); } } }
    return (S._dp = { n: S.kat.items.length, u: S.intl?.updated, dePK, deNames, dePKK, hasPa: Object.values(S.intl?.x || {}).some((x) => x[7]) });
  }
  const kindKey = (k) => fold(k || "").replace(/[^a-zäöüß]+/g, " ").trim();
  const headKey = (k) => kindKey(k).split(" ")[0] || "";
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
  const clsOf = (id) => { const x = S.intl?.x?.[id]; if (!x) return "art"; if (twinDe(id)) return techVar(id) ? "var" : "vfg"; const nk = nameKey(x[0]); return deProd().deNames.has(nk) ? "art" : (fSerN().get(nk) || 0) > 1 ? "serie" : "einzel"; };
  const CLS = [["serie", "neue Serie"], ["einzel", "neues Einzelprodukt"], ["art", "neuer Artikel, Serie in DE"], ["vfg", "neue Farbe/Größe"], ["var", "Länder-Ausführung, in DE erhältlich"]];
  const CLS_RANK = { serie: 0, einzel: 1, art: 2, vfg: 3, var: 4 };
  /* Ein Produkt = gleicher Name, gleicher Produktbereich und gleiche Art. Die Art kommt auf Deutsch (gelernt aus gemeinsamen Artikelnummern).
     Fehlt sie, wird nur innerhalb derselben Sprache verglichen: verschiedene Wörter = verschiedene Produkte. Andere Sprachen kommen nur dazu,
     wenn es in der Hauptsprache eindeutig ein einziges Produkt ist. */
  const EN = new Set(["us", "ca", "gb", "ie", "au", "nz", "in", "sg", "my", "ph", "sa", "ae"]), lang = (cc) => (EN.has(cc) ? "en" : ["es", "mx", "cl", "co"].includes(cc) ? "es" : cc);
  const artW = (t) => fold(t || "").replace(/^[\d\s.,x+-]+/, "").split(/[\s,/+(]+/)[0];
  function fProds() {
    const I = S.intl; if (S._fp?.u === I.updated && S._fp.n === S.kat.items.length && S._fp.r === S.rng?.updated) return S._fp.l;
    const cs = I.countries, base = new Map(), prods = [];
    I.ids.forEach((id, i) => {
      const a = S.kat.byId.get(id); if (id[0] === "s" || (a && !a.stub && !a.gone) || S.gapIds?.has(id)) return;
      const x = I.x[id]; if (!x) return;
      const nk = nameKey(x[0]); if (!nk) return;
      const c0 = clsOf(id), k = nk + "|" + (x[7] || x[1] || "") + (c0 === "var" || c0 === "vfg" ? "|" + c0 : ""), de = x[8] || (["at", "ch"].includes(x[3]) ? x[1] : "");
      (base.get(k) || base.set(k, []).get(k)).push({ id, i, x, c0, de: artW(de), l: lang(x[3]), w: artW(x[1]) });
    });
    for (const [k, l] of base) {
      const part = new Map(), put = (h, e) => (part.get(h) || part.set(h, []).get(h)).push(e), rest = l.filter((e) => !e.de), nL = {};
      for (const e of l) if (e.de) put("de|" + e.de, e);
      for (const e of rest) nL[e.l] = (nL[e.l] || 0) + 1;
      const main = Object.keys(nL).sort((p, q) => nL[q] - nL[p])[0], heads = new Set(rest.filter((e) => e.l === main).map((e) => e.w));
      for (const e of rest) put(heads.size === 1 ? main + "|" + [...heads][0] : e.l + "|" + e.w, e);
      for (const [h, es] of part) {
        const pr = { k: k + "|" + h, ids: [], w: new Set(), x: es[0].x, per: {}, hfb: hfbAt(es[0].i), i0: es[0].i, mk: 0, unk: 0, cls: es[0].c0 };
        for (const { id, i } of es) { pr.ids.push(id); const m = deMk(id); if (m) pr.mk += m; else if (m == null) pr.unk++; for (const c of cs) { if ((I.p[c.cc] || [])[i] == null) continue; pr.w.add(c.cc); const e = eurAt(c, i); if (e != null) pr.per[c.cc] = Math.min(pr.per[c.cc] ?? Infinity, e); } }
        pr.w = [...pr.w]; prods.push(pr);
      }
    }
    const l = prods.filter((p) => !p.mk);   // in deutschen Märkten erhältlich: kein „nur dort“
    S._fp = { u: I.updated, n: S.kat.items.length, r: S.rng?.updated, l, all: prods }; return l;
  }
  const ccs = (w) => (w.length > 6 ? `${w.slice(0, 6).map((c) => c.toUpperCase()).join(" ")} +${w.length - 6}` : w.map((c) => c.toUpperCase()).join(" "));
  const fpName = (r) => latin(r.x[0]), fpSub = (r) => [r.x[8] || latin(r.x[1]) || hfbLbl(r.hfb), r.mk ? `in Deutschland nur im Markt (${r.mk})` : "", `${r.w.length === 1 ? "nur in" : `in ${r.w.length} Ländern:`} ${ccs(r.w)}`, r.nwc ? `neu markiert in ${ccs(r.nwc)}` : "", r.ids.length > 1 ? `${r.ids.length} Farben/Größen` : ""].filter(Boolean).join(" · ");

  /* ================= Teil 2: ein Modell für alles =================
     P = ein Produkt (alle Farben und Größen zusammen), egal ob es das in Deutschland gibt oder nur anderswo.
     Alle Seiten filtern dieselbe Liste; jede Ansicht zeigt dieselbe Auswahl. */
  const NEU_VERSION = "Entwurf 1";
  const TECH = [["usb", "USB"], ["bt", "Bluetooth"], ["matter", "Matter"], ["smart", "Smart"], ["licht", "Licht"], ["elektro", "alle Technik"]];
  function flagsFrom(t, h, pa, cat = "") {      // Kategorie zählt nur für Smart und Licht: „Bluetooth- und WLAN-Lautsprecher“ macht noch kein Bluetooth
    const f = [];
    if (/\busb\b(?!-?\s?(?:sticks?|speicher))/i.test(t)) f.push("usb");
    if (/bluetooth|블루투스|ブルートゥース|บลูทูธ|בלוטות|بلوتوث/i.test(t)) f.push("bt");
    if (/\bMatter\b(?=[ -](?:over|kompatib|compatib|zertifi|Standard|standard|fähig|Produkt|Protokoll|Ger|und|oder|unterst|[Hh]ub|[Bb]ridge)|[.,)])/.test(t)) f.push("matter");
    if (/\bsmart(?!phone|watch|[- ]?tv)|dirigera|zigbee/i.test(`${t} ${pa} ${cat}`)) f.push("smart");
    if (/\bled\b/i.test(`${t} ${cat}`) || (h === "Lighting & Home electronics" && /lamp|light|lighting/i.test(pa))) f.push("licht");
    return f;
  }
  const techMem = new Map();
  function flagsOf(id) {
    if (techMem.has(id)) return techMem.get(id);
    const a = S.kat.byId.get(id), x = S.intl?.x?.[id], i = S.intl?.pos.get(id), h = (i != null ? hfbAt(i) : "") || a?.hfb || x?.[6] || "", pa = a?.pa || x?.[7] || "";
    const t = a && !a.stub ? `${a.name} ${a.kind}. ${S.details?.get(id)?.desc || ""}` : x ? `${x[0]} ${x[1]} ${x[8] || ""}` : "";
    const f = flagsFrom(t, h, pa, a && !a.stub ? a.cat || "" : x?.[5] || ""); techMem.set(id, f); return f;
  }
  const isElektro = (id) => { const i = S.intl?.pos.get(id), h = (i != null ? hfbAt(i) : "") || S.kat.byId.get(id)?.hfb || S.intl?.x?.[id]?.[6] || ""; return h === "Lighting & Home electronics" || flagsOf(id).length > 0; };
  const techOfIds = (ids) => { const s = new Set(); for (const id of ids) { for (const f of flagsOf(id)) s.add(f); if (isElektro(id)) s.add("elektro"); } return s; };
  const techTxt = (p) => TECH.slice(0, 4).filter(([k]) => p.tech.has(k)).map(([, l]) => l).join(" · ");

  const M = { P: [], by: new Map(), off: [], nwBase: "" };
  const minOf = (l) => l.reduce((m, x) => (x < m ? x : m)), pctTxt = (r) => { const d = Math.round((r - 1) * 100); return `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d)} %`; };
  function build() {
    const I = S.intl, cs = I ? I.countries : [], P = [], by = new Map(); techMem.clear();
    M.nwBase = I?.nw ? Object.values(I.nw).flatMap((m) => Object.values(m)).sort()[0] || "" : "";
    // erste Sichtung je Land: nur wenn dort ALLE Artikelnummern des Produkts neu sind, sonst ist es bloß eine neue Farbe oder Größe
    const firsts = (ids, w) => { const out = []; if (!I?.fs) return out; for (const cc of w) { let d = "9", ok = true; for (const id of ids) { const i = I.pos.get(id); if (i == null || (I.p[cc] || [])[i] == null) continue; const f = I.fs[id]?.[cc]; if (!f) { ok = false; break; } if (f < d) d = f; } if (ok && d !== "9") out.push([cc, d]); } return out.sort((a, b) => a[1].localeCompare(b[1])); };
    const one = (id) => { const i = I?.pos.get(id), o = {}; if (i != null) for (const c of cs) if ((I.p[c.cc] || [])[i] != null) o[c.cc] = eurAt(c, i); return o; };   // Preis je Land, eine Artikelnummer
    const add = (p) => { p.nos = p.ids.map((x) => x.replace(/^s/, "")); p.tech = techOfIds(p.ids); P.push(p); for (const id of p.ids) by.set(id, p); return p; };
    // 1) nur anderswo (oder nur im deutschen Markt)
    const inF = new Map();
    if (I) for (const f of (fProds(), S._fp.all)) {
      const inN = (id) => { const i = I.pos.get(id); return cs.reduce((n, c) => n + ((I.p[c.cc] || [])[i] != null), 0); }, rid = f.ids.find((id) => FAVS().has(id)) || f.ids.map((id) => [inN(id), id]).sort((m, n) => n[0] - m[0])[0][1];
      const ent = firsts(f.ids, f.w), nwd = f.ids.flatMap((id) => Object.entries(I.nw?.[id] || {})), x = I.x[rid] || f.x, rel = {}, ab = one(rid);
      for (const id of f.ids) { const i = I.pos.get(id), es = cs.map((c) => [c.cc, eurAt(c, i)]).filter((e) => e[1] != null), m = es.length >= 4 ? qn(es.map((e) => e[1]), 0.5) : null; if (m) for (const [cc, e] of es) if (e / m >= 0.5 && e / m <= 2) (rel[cc] ||= []).push(e / m); }
      for (const cc in rel) rel[cc] = qn(rel[cc], 0.5);
      const d0 = ent[0]?.[1] || (nwd.length ? nwd.map((e) => e[1]).sort()[0] : null), ausgel = f.ids.map((id) => S.kat.byId.get(id)).find((a) => a && a.gone && !a.stub);
      const p = add({ k: "f" + f.ids[0], id: rid, ids: f.ids, name: fpName(f) || f.x[0], kind: x[8] || latin(x[1]) || hfbLbl(f.hfb), kindL: x[8] || !latin(x[1]) || ["at", "ch"].includes(x[3]) ? "" : x[3], hfb: f.hfb, img: x[2] ? `${x[2]}?f=xs` : "", href: x[4] || "", hrefC: x[3], de: f.mk ? "markt" : "nein", mk: f.mk, cls: f.mk ? "" : f.cls, price: null, ab, r1: ab, w: f.w, rel, ent, nw: [...new Set(nwd.map((e) => e[0]))], neuAb: d0, ser: f.x[0], sers: [nameKey(f.x[0])], colls: /\b20\d\d\b/.test(x[0]) ? [latin(x[0])] : [], pa: x[7] || "", ev: [], r: 0, rc: 0 });
      const pv = Object.values(ab).filter((e) => e != null); p.lo = pv.length ? minOf(pv) : null;
      if (ent[0]) p.ev.push(["neuab", ent[0][1]]);
      if (ausgel) { p.goneDe = day(ausgel.gone); p.ev.push(["weg", p.goneDe]); }
      for (const id of f.ids) inF.set(id, p);
    }
    // 2) deutsches Sortiment
    const g = new Map(); for (const a of S.kat.items) { if (a.stub || a.type === "SPR") continue; (g.get(a.pk) || g.set(a.pk, []).get(a.pk)).push(a); }
    for (const [pk, all] of g) {
      const act = all.filter((a) => !a.gone), l = act.length ? act : all;
      if (!act.length && l.some((a) => inF.has(a.id))) continue;                    // in Deutschland ausgelistet, anderswo noch da: steht schon unter 1
      const a = l.slice().sort((x, y) => (y.rcount || 0) - (x.rcount || 0) || x.price - y.price)[0], ab = {}, rel = {}, ids = l.map((x) => x.id);
      if (I) for (const x of l) { const i = I.pos.get(x.id); if (i == null) continue; for (const c of cs) { const e = eurAt(c, i); if (e == null) { if ((I.p[c.cc] || [])[i] != null && ab[c.cc] == null) ab[c.cc] = null; continue; } if (ab[c.cc] == null || e < ab[c.cc]) ab[c.cc] = e; if (cmpOk(e, x.price)) (rel[c.cc] ||= []).push(e / x.price); } }
      for (const cc in rel) rel[cc] = qn(rel[cc], 0.5);
      const w = Object.keys(ab), ent = firsts(ids, w), neu = act.length && act.every((x) => x.first) ? minOf(act.map((x) => day(x.first))) : null, ev = new Set();
      for (const x of all) for (let i = 1; i < x.ph.length; i++) if (x.ph[i][1] !== x.ph[i - 1][1]) ev.add(`${x.ph[i][1] < x.ph[i - 1][1] ? "runter" : "rauf"}|${day(x.ph[i][0])}`);
      if (neu) ev.add(`neude|${neu}`);
      const gone = act.length ? null : l.map((x) => day(x.gone)).sort().pop(); if (gone) ev.add(`weg|${gone}`);
      const chg = l.map((x) => ({ ...(lastChg(x) || {}), x })).filter((c) => c.d).sort((x, y) => y.d.localeCompare(x.d))[0] || null;
      const p = add({ k: "d" + a.id, id: a.id, ids, name: a.name, kind: a.kind, hfb: a.hfb || (I && I.pos.get(a.id) != null ? hfbAt(I.pos.get(a.id)) : ""), img: a.thumb, href: a.slug ? K_P + a.slug : "", hrefC: "de", de: act.length ? "ja" : "weg", gone, cls: "", price: minOf(l.map((x) => x.price)), many: new Set(l.map((x) => x.price)).size > 1, ab, r1: one(a.id), w, rel, ent, nw: [], neu, neuVar: !neu && act.some((x) => x.first) ? act.filter((x) => x.first).map((x) => day(x.first)).sort().pop() : null, ser: a.sers[0] || a.name, sers: a.sers.map(nameKey), colls: a.colls, pa: a.pa, chg, prev: l.find((x) => x.prev && !x.gone) || null, last: act.some((x) => x.last), ev: [...ev].map((e) => e.split("|")), r: a.rating, rc: a.rcount, cols: new Set(l.flatMap((x) => x.cols)).size, top: a.top, sub: a.sub });
      p.lo = p.price;
    }
    // 3) Fundgrube an die Produkte hängen
    for (const o of FA()) { o.P = by.get(o.no) || by.get("s" + o.no) || null; if (o.P) (o.P.off ||= []).push(o); o.hfb = o.P?.hfb || o.art?.hfb || ""; o.tech = o.P ? o.P.tech : new Set(flagsFrom(`${o.title || ""} ${o.product_description || ""}`, "", "")); }
    for (const p of P) { if (p.off) p.off.sort((a, b) => a.price - b.price); p.nD = p.neu || p.neuAb || null; p.serI = isSer(p.ser); }
    M.P = P; M.by = by; M.off = FA(); M.srt = null;
  }
  const isFav = (p) => p.nos.some((n) => FAVS().has(n));
  const hayP = (p) => p.h || (p.h = fold(p.ids.map((id) => { const a = S.kat.byId.get(id), x = S.intl?.x?.[id] || []; return a && !a.stub ? `${a.name} ${a.kind} ${a.no} ${fNo(a.no)} ${a.col || ""} ${a.cat || ""}` : `${x[0] || ""} ${x[1] || ""} ${x[8] || ""} ${x[9] || ""} ${x[5] || ""} ${x[7] || ""} ${id} ${fNo(id.replace(/^s/, ""))}`; }).join(" ") + ` ${hfbLbl(p.hfb)} ${desOf(p).join(" ")} ${p.colls.join(" ")} ${techTxt(p)}`));
  const desOf = (p) => [...new Set(p.ids.flatMap((id) => S.facets?.ppl.get(id) || []))];
  const cc2 = (cc) => cc.toUpperCase();

  /* ================= Zustand = Adresse ================= */
  const KEYS = ["q", "wo", "land", "nur", "kat", "tech", "neu", "tag", "preis", "ser", "des", "koll", "markt", "rab", "fav", "fund", "v", "s", "m", "nach", "p"];
  const FKEYS = ["q", "wo", "land", "nur", "kat", "tech", "neu", "tag", "preis", "ser", "des", "koll", "markt", "rab", "fund"];
  const read = () => { const [r, qs] = (location.hash.replace(/^#\/?/, "") || "start").split("?"), p = new URLSearchParams(qs || ""), U = { r }; for (const k of KEYS) if (p.get(k)) U[k] = p.get(k); return U; };
  const href = (U) => { const p = new URLSearchParams(); for (const k of KEYS) if (U[k]) p.set(k, U[k]); const s = p.toString(); return `#/${U.r}${s ? "?" + s : ""}`; };
  let U = { r: "start" }, lim = 60;
  // eine Auswahl ändern; alles andere bleibt. „tag“ gehört zu „neu“, „nur“ zu „land“.
  const patch = (d, base = U) => { const n = { ...base, ...d }; if ("neu" in d && !("tag" in d)) delete n.tag; if ("land" in d && !("nur" in d)) delete n.nur; for (const k in n) if (!n[k]) delete n[k]; return n; };
  const lnk = (d, base = U) => esc(href(patch(d, base)));
  const all = (d) => esc(href({ r: "entdecken", ...d }));

  const D30 = dIso(30), D7 = dIso(7);
  const NEU = [["neude", "Neu in Deutschland"], ["neuab", "Neu im Ausland"], ["runter", "Günstiger geworden"], ["rauf", "Teurer geworden"], ["weg", "Ausgelistet"]];
  const regCC = (v) => (v.startsWith("r:") ? REG.find((r) => r[0] === v.slice(2))?.[2] || [] : [v]);
  const landL = (v) => (v.startsWith("r:") ? REG.find((r) => r[0] === v.slice(2))?.[1] || v : cnD(v));
  const inC = (p, cc) => (cc === "de" ? p.de === "ja" || p.de === "markt" : p.w.includes(cc));
  const where = (p) => (p.de === "ja" || p.de === "markt" ? ["de", ...p.w] : p.w);
  const rng = (v) => { const [a, b] = v.split("-"); return [+a || 0, b ? +b : Infinity]; };
  const priceIn = (p, l) => (l && !l.startsWith("r:") && l !== "de" ? p.ab[l] ?? null : p.lo);
  const MKT = (p, m) => { const l = m === "mine" ? MINE() : [m]; return p.ids.some((id) => { const i = S.rng?.idx.get(id); return i != null && l.some((s) => carries({ ri: i }, s) === true); }); };
  const DIM = {
    q: (p, v, c) => c.terms.every((t) => hayP(p).includes(t)),
    wo: (p, v) => (v === "de" ? p.de === "ja" || p.de === "markt" : v === "nde" ? p.de === "nein" && p.cls !== "var" : v === "nurde" ? p.de === "ja" && !p.w.length : v === "ganz" ? p.de === "nein" && (p.cls === "serie" || p.cls === "einzel") : v === "var" ? p.cls === "var" : true),
    land: (p, v, c) => (c.U.nur ? where(p).length > 0 && where(p).every((x) => c.land.includes(x)) : c.land.some((x) => inC(p, x))),
    kat: (p, v) => p.hfb === v,
    tech: (p, v) => p.tech.has(v),
    neu: (p, v, c) => (v === "letzte" ? !!p.last : p.ev.some((e) => e[0] === v && (c.U.tag ? e[1] >= c.tag[0] && e[1] <= c.tag[1] : v === "weg" || e[1] >= D30))) || (v === "neuab" && !c.U.tag && p.de === "nein" && p.nw.length > 0),
    preis: (p, v, c) => { const x = priceIn(p, c.U.land); return x != null && x >= c.pr[0] && x < c.pr[1]; },
    ser: (p, v, c) => p.sers.includes(c.ser),
    des: (p, v) => desOf(p).includes(v),
    koll: (p, v) => p.colls.includes(v),
    markt: (p, v) => MKT(p, v),
    fund: (p) => !!p.off,
  };
  const DIMF = {
    q: (o, v, c) => { const h = hay(o); return c.terms.every((t) => h.includes(t)) || (o.P && c.terms.every((t) => hayP(o.P).includes(t))); },
    kat: (o, v) => o.hfb === v, tech: (o, v) => o.tech.has(v), preis: (o, v, c) => o.price >= c.pr[0] && o.price < c.pr[1],
    markt: (o, v) => (v === "mine" ? isMine(o.mid) : o.mid === v), rab: (o, v) => (o.disc ?? 0) >= +v, neu: (o, v) => !o.base && o.age < +v,
    ser: (o, v, c) => !!o.P?.sers.includes(c.ser), des: (o, v) => !!o.P && desOf(o.P).includes(v), koll: (o, v) => !!o.P?.colls.includes(v),
  };
  const ctx = (U) => ({ U, terms: fold(U.q || "").split(/\s+/).filter(Boolean), pr: U.preis ? rng(U.preis) : null, land: U.land ? regCC(U.land) : [], ser: U.ser ? nameKey(U.ser) : "", tag: U.tag ? (U.tag.includes("_") ? U.tag.split("_") : [U.tag, U.tag]) : null });
  const isF = (U) => U.r === "fundgrube";
  function pick(U, ex = []) {
    const c = ctx(U), D = isF(U) ? DIMF : DIM, on = FKEYS.filter((k) => U[k] && D[k] && !ex.includes(k)).map((k) => [D[k], U[k]]);
    if (isF(U)) return M.off.filter((o) => on.every(([f, v]) => f(o, v, c)));
    const fav = U.r === "merkliste", weg = U.neu === "weg" || fav || U.q, vr = U.wo === "var" || fav || U.q;
    return M.P.filter((p) => (weg || p.de !== "weg") && (vr || p.cls !== "var") && (!fav || isFav(p)) && on.every(([f, v]) => f(p, v, c)));
  }

  /* ================= Bausteine ================= */
  const big = (s) => (s || "").replace("?f=xs", "?f=s");
  const heart = (p) => { const n = p.nos.find((x) => FAVS().has(x)) || p.nos[0]; return `<button class="fav ${isFav(p) ? "on" : ""}" data-fav="${esc(n)}" data-label="${esc(p.name)}" aria-pressed="${isFav(p)}" aria-label="${isFav(p) ? "nicht mehr merken" : "merken"}">${HEART}</button>`; };
  const CLST = { serie: "", einzel: "", art: "Serie gibt es in DE", vfg: "andere Farbe/Größe", var: "in DE als andere Ausführung" };
  const span = (p) => { const e = Object.values(p.r1).filter((x) => x != null && (p.de !== "ja" || cmpOk(x, S.kat.byId.get(p.id).price))); if (!e.length) return ""; const a = Math.min(...e), b = Math.max(...e); return a === b ? eur(a) : `${eur0(a)} – ${eur0(b)}`; };
  // genau eine Zusatzzeile je Kachel: das Wichtigste, was sich gerade tut
  function fact(p) {
    const mineO = (p.off || []).filter((o) => isMine(o.mid));
    if (p.de === "weg") return `<span class="up">ausgelistet am ${fS(p.gone)}</span>`;
    if (mineO.length) return `<b>ab ${eur(mineO[0].price)}</b> in deinem Markt ${esc(mineO[0].market)}`;
    if (p.chg && p.chg.d >= D30) return `<span class="${p.chg.to < p.chg.from ? "dn" : "up"}">${p.chg.to < p.chg.from ? "günstiger" : "teurer"}</span> seit ${fS(p.chg.d)}, vorher ${eur(p.chg.from)}`;
    if (p.neu && p.neu >= D30) return `neu seit ${fS(p.neu)}`;
    if (p.de === "nein") return `${p.ids.length > 1 ? `${p.ids.length} Artikel, ` : ""}${p.w.length === 1 ? `nur in ${esc(cnD(p.w[0]))}` : `in ${p.w.length} Ländern: ${ccs(p.w)}`}`;
    if (p.de === "markt") return `nur im Markt, nicht online`;
    if (p.last) return `letzte Chance`;
    if (p.off) return `${p.off.length} in der Fundgrube ab ${eur(p.off[0].price)}`;
    return p.cols > 1 ? `${p.cols} Farben` : "";
  }
  const priceP = (p) => { const c = U.land && !U.land.startsWith("r:") && U.land !== "de" ? U.land : ""; if (c && p.ab[c] != null) return `${eur(p.ab[c])} <small>in ${cc2(c)}</small>${p.rel[c] && p.de === "ja" ? ` <small class="${p.rel[c] < 0.97 ? "dn" : p.rel[c] > 1.03 ? "up" : ""}">${pctTxt(p.rel[c])}</small>` : ""}`; return p.price != null ? `${p.many ? "<small>ab</small> " : ""}${eur(p.price)}` : span(p) || "–"; };
  const tile = (p, f) => `<article class="t">${heart(p)}<a href="${lnk({ p: p.id })}"><span class="im">${img(big(p.img), "")}</span><b>${esc(p.name)}</b><span class="k">${esc(p.kind)}</span><span class="pz">${priceP(p)}</span></a><span class="f">${f || fact(p)}</span>${techTxt(p) || (p.de === "nein" && p.cls) ? `<span class="g">${esc([p.de === "nein" ? CLST[p.cls] : "", techTxt(p)].filter(Boolean).join(" · "))}</span>` : ""}</article>`;
  const tiles = (l, n = lim) => `<div class="tiles">${l.slice(0, n).map((p) => tile(p)).join("")}</div>${l.length > n ? `<button class="more" data-more>weitere ${nf(Math.min(120, l.length - n))} von ${nf(l.length)} zeigen</button>` : ""}`;
  const row = (l) => `<div class="row">${l.join("")}</div>`;
  const sec = (h, sub, body, link) => `<section><header><h2>${h}</h2>${sub ? `<span>${sub}</span>` : ""}${link ? `<a href="${link}">alle ansehen</a>` : ""}</header>${body}</section>`;
  const SORT = [["neu", "neueste"], ["preis", "Preis aufsteigend"], ["teuer", "Preis absteigend"], ["laender", "meiste Länder"], ["name", "Name"]];
  const SORTF = [["neu", "neueste"], ["rabatt", "höchster Rabatt"], ["preis", "Preis aufsteigend"], ["teuer", "Preis absteigend"], ["nah", "nächster Markt"]];
  const lastEv = (p) => { let m = p.nD || ""; for (const e of p.ev) if (e[1] > m) m = e[1]; return m; };
  function sorted(l) {
    const s = U.s || "neu", c = U.land, pr1 = (p) => priceIn(p, c);
    if (U.q && !U.s) { const q = fold(U.q).trim(), rk = (p) => { const n = fold(p.name); return n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3; }; return l.map((p) => [rk(p), p]).sort((a, b) => a[0] - b[0] || (a[1].de === "nein") - (b[1].de === "nein") || b[1].rc - a[1].rc).map((x) => x[1]); }
    const f = { neu: (a, b) => lastEv(b).localeCompare(lastEv(a)) || b.rc - a.rc || b.w.length - a.w.length, preis: (a, b) => (pr1(a) ?? 1e9) - (pr1(b) ?? 1e9), teuer: (a, b) => (pr1(b) ?? -1) - (pr1(a) ?? -1), laender: (a, b) => b.w.length - a.w.length, name: (a, b) => a.name.localeCompare(b.name, "de") }[s];
    return l.slice().sort(f || (() => 0));
  }

  /* ================= Filter: alles direkt anklickbar, mit Trefferzahl ================= */
  const PRICES = [["0-10", "bis 10 €"], ["10-30", "10–30 €"], ["30-100", "30–100 €"], ["100-300", "100–300 €"], ["300-", "über 300 €"]];
  function group(k, label, opts, any = "alle") {
    const D = isF(U) ? DIMF : DIM, L = pick(U, k === "neu" ? ["neu", "tag"] : k === "land" ? ["land", "nur"] : [k]);
    const rows = opts.map(([v, l, cls]) => { const c = ctx({ ...U, tag: undefined, nur: undefined, [k]: v }); let n; if (k === "neu" && v === "weg" && !isF(U)) n = pick({ ...patch({ neu: "weg" }) }).length; else if (k === "wo" && v === "var") n = pick(patch({ wo: "var" })).length; else { n = 0; for (const x of L) if (D[k](x, v, c)) n++; } return [v, l, n, cls]; });
    const on = rows.filter((r) => r[2] || U[k] === r[0]);
    if (!on.length) return "";
    return `<div class="fg" role="group" aria-label="${esc(label)}"><h3>${esc(label)}</h3><div><a class="o ${U[k] ? "" : "on"}" href="${lnk({ [k]: "" })}">${any}</a>${on.map(([v, l, n]) => `<a class="o ${U[k] === v ? "on" : ""}" href="${lnk({ [k]: U[k] === v ? "" : v })}">${esc(l)}<i>${nf(n)}</i></a>`).join("")}</div></div>`;
  }
  const katOpts = () => { const m = new Map(); for (const x of isF(U) ? M.off : M.P) if (x.hfb) m.set(x.hfb, (m.get(x.hfb) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([h]) => [h, hfbLbl(h)]); };
  function filters() {
    const mk = () => { const mine = MINE(), ids = (isF(U) ? [...new Set(M.off.map((o) => o.mid))] : (S.rng?.st || []).map((s) => s.id)).filter((i) => !mine.includes(i)).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "de")); return [...(mine.length ? [["mine", "meine Märkte"]] : []), ...mine.map((i) => [i, nameOf(i)]), ...ids.map((i) => [i, nameOf(i)])]; };
    if (isF(U)) return group("markt", "Markt", mk()) + group("tech", "Technik", TECH) + group("kat", "Kategorie", katOpts()) + group("rab", "Rabatt", [["30", "ab 30 %"], ["40", "ab 40 %"], ["50", "ab 50 %"]]) + group("neu", "Eingestellt", [["1", "heute"], ["3", "3 Tage"], ["7", "7 Tage"]], "jederzeit") + group("preis", "Preis", PRICES);
    return group("wo", "Wo", [["de", "in Deutschland"], ["nde", "nicht in Deutschland"], ["ganz", "davon ohne deutsche Serie"], ["nurde", "nur in Deutschland"], ["var", "andere Länder-Ausführung"]], "weltweit") + group("tech", "Technik", TECH) + group("neu", "Was sich tut", [...NEU, ["letzte", "Letzte Chance"]]) + group("kat", "Kategorie", katOpts()) + group("preis", "Preis", PRICES) + (MINE().length ? group("markt", "Meine Märkte", [["mine", "dort im Sortiment"]]) : "");
  }
  function tokens() {      // was gerade gilt, jede Angabe einzeln entfernbar
    const kat = (v) => hfbLbl(v), T = [["q", (v) => `„${v}“`], ["wo", (v) => ({ de: "in Deutschland", nde: "nicht in Deutschland", ganz: "nicht in Deutschland, ohne deutsche Serie", nurde: "nur in Deutschland", var: "andere Länder-Ausführung" })[v]], ["land", (v) => (U.nur ? "nur in " : "in ") + landL(v)], ["tech", (v) => TECH.find((t) => t[0] === v)?.[1]], ["neu", (v) => (isF(U) ? (v === "1" ? "heute eingestellt" : `in den letzten ${v} Tagen eingestellt`) : [...NEU, ["letzte", "Letzte Chance"]].find((t) => t[0] === v)?.[1] + (U.tag ? ` ${U.tag.split("_").map(fS).join(" bis ")}` : v === "weg" || v === "letzte" ? "" : ", letzte 30 Tage"))], ["kat", kat], ["preis", (v) => { const [a, b] = rng(v); return b === Infinity ? `ab ${eur0(a)}` : a ? `${nf(a)} bis ${eur0(b)}` : `bis ${eur0(b)}`; }], ["ser", (v) => `Serie ${v}`], ["des", (v) => `Design: ${v}`], ["koll", (v) => `Kollektion ${v}`], ["markt", (v) => (v === "mine" ? "meine Märkte" : nameOf(v))], ["rab", (v) => `ab ${v} % Rabatt`]].filter(([k]) => U[k]);
    return T.length ? `<div class="tok">${T.map(([k, f]) => `<a href="${lnk({ [k]: "" })}" title="entfernen">${esc(f(U[k]) || U[k])}<i aria-hidden="true">×</i></a>`).join("")}${T.length > 1 ? `<a class="rs" href="${esc(href({ r: U.r, v: U.v }))}">alles zurücksetzen</a>` : ""}</div>` : "";
  }
  const seg = (k, cur, o) => `<div class="seg" role="group">${o.map(([v, l]) => `<a class="${cur === v ? "on" : ""}" href="${lnk({ [k]: v })}">${esc(l)}</a>`).join("")}</div>`;

  /* ================= Ansichten derselben Auswahl ================= */
  const VIEWS = [["", "Kacheln"], ["laender", "Länder"], ["preise", "Preise"], ["zeit", "Verlauf"], ["tabelle", "Tabelle"]], VIEWSF = [["", "Kacheln"], ["maerkte", "Märkte"], ["preise", "Preise"], ["tabelle", "Tabelle"]];
  const step = (n, max) => (!n ? 0 : Math.max(1, Math.min(5, Math.ceil(5 * Math.sqrt(n / max)))));
  function vLaender() {
    const L = pick(U, ["land", "nur"]), m = U.m || "n", cs = ["de", ...(S.intl?.countries || []).map((c) => c.cc)], val = {};
    for (const cc of cs) { if (m === "n") val[cc] = L.reduce((n, p) => n + inC(p, cc), 0); else { const r = L.map((p) => (cc === "de" ? (p.de === "ja" ? 1 : null) : p.rel[cc] ?? null)).filter((x) => x != null); val[cc] = r.length >= 5 ? qn(r, 0.5) : null; } }
    const nv = m === "n" ? cs.map((c) => val[c]).filter(Boolean) : [], mnV = nv.length ? Math.min(...nv) : 0, mxV = nv.length ? Math.max(...nv) : 1, stp = (v) => (!v ? 0 : mxV === mnV ? 3 : 1 + Math.min(4, Math.floor((v - mnV) / (mxV - mnV) * 5))), box = (cc) => { const v = val[cc], d = m === "n" ? 0 : v == null ? null : v - 1; const cls = m === "n" ? `s${stp(v)}` : d == null ? "s0" : Math.abs(d) < 0.03 ? "eq" : d < 0 ? (d < -0.12 ? "g2" : "g1") : d > 0.12 ? "r2" : "r1";
      return `<a class="cc ${cls} ${U.land === cc ? "sel" : ""}" href="${lnk({ land: U.land === cc ? "" : cc })}" title="${esc(cnD(cc))}: ${m === "n" ? `${nf(v)} Produkte` : v == null ? "zu wenige gleiche Artikel" : `${pctTxt(v)} gegenüber ${U.wo === "nde" || U.wo === "ganz" ? "dem Ländermittel" : "Deutschland"}`}"><b>${cc2(cc)}</b><span>${m === "n" ? nf(v) : v == null ? "–" : cc === "de" ? "=" : pctTxt(v).replace(" %", "")}</span></a>`; };
    const map = `<div class="regs">${REG.map(([k, l, list]) => `<div><a class="rl ${U.land === "r:" + k ? "sel" : ""}" href="${lnk({ land: U.land === "r:" + k ? "" : "r:" + k })}">${esc(l)}</a><div>${list.filter((c) => cs.includes(c)).map(box).join("")}</div></div>`).join("")}</div>`;
    // Nur dort, nur hier: Produkte, die es ausschließlich in einer Region gibt, je Kategorie
    const R = [["de", "nur Deutschland", ["de"]], ...REG.map(([k, l, c]) => ["r:" + k, l, c])], cell = new Map(), sum = {}, B = pick(patch({ wo: "", kat: "", land: "", nur: "" })), LB = isF(U) ? [] : B;
    for (const p of LB) { const w = where(p); if (!w.length || p.de === "weg") continue; for (const [k, , c] of R) if (w.every((x) => c.includes(x)) && (k === "de" || !w.includes("de"))) { cell.set(p.hfb + "|" + k, (cell.get(p.hfb + "|" + k) || 0) + 1); sum[k] = (sum[k] || 0) + 1; } }
    const kats = countBy([...cell].flatMap(([k, n]) => Array(n).fill(k.split("|")[0])), (x) => x).filter(([h]) => h), mx = Math.max(1, ...cell.values()), RR = R.filter(([k]) => sum[k]);
    const mat = kats.length ? `<div class="mx"><table><thead><tr><th></th>${RR.map(([k, l]) => `<th><a href="${lnk({ wo: "", kat: "", land: k, nur: 1 })}">${esc(l)}</a></th>`).join("")}</tr></thead><tbody>${kats.map(([h]) => `<tr><th>${esc(hfbLbl(h))}</th>${RR.map(([k]) => { const n = cell.get(h + "|" + k) || 0; return `<td>${n ? `<a class="s${step(n, mx)} ${U.kat === h && U.land === k && U.nur ? "sel" : ""}" href="${lnk({ wo: "", kat: h, land: k, nur: 1 })}">${nf(n)}</a>` : ""}</td>`; }).join("")}</tr>`).join("")}</tbody><tfoot><tr><th>zusammen</th>${RR.map(([k]) => `<td>${nf(sum[k])}</td>`).join("")}</tr></tfoot></table></div>` : `<p class="nt">In dieser Auswahl gibt es kein Produkt, das nur in einer Region vorkommt.</p>`;
    return `<div class="vh">${seg("m", m, [["n", "Anzahl Produkte"], ["preis", "Preisniveau"]])}<span>${m === "n" ? "So viele Produkte deiner Auswahl gibt es je Land. Land oder Region antippen filtert." : "Mittlerer Abstand bei gleicher Artikelnummer, umgerechnet nach EZB-Kurs, ab 5 Vergleichen. Grün ist günstiger, Rot teurer."}</span></div>${map}
      <h3 class="vt">Nur dort, nur hier</h3><p class="nt">Produkte, die es ausschließlich in dieser Region gibt. Feld antippen zeigt sie unten.</p>${mat}`;
  }
  const LX = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000], BINS = 44, B0 = Math.log(0.5), B1 = Math.log(4000), binOf = (v) => Math.max(0, Math.min(BINS - 1, Math.floor((Math.log(Math.max(v, 0.5)) - B0) / (B1 - B0) * BINS))), binLo = (i) => Math.exp(B0 + (B1 - B0) * i / BINS);
  const nice = (v) => (v < 10 ? Math.round(v * 2) / 2 : v < 100 ? Math.round(v) : Math.round(v / 10) * 10);
  function vPreise(W) {
    const L = pick(U, ["preis"]), nach = U.nach || "kat", F = isF(U), lanes = new Map(), put = (k, v, p) => { if (v == null) return; (lanes.get(k) || lanes.set(k, []).get(k)).push([v, p]); };
    for (const x of L) { if (nach === "land" && !F) { if (x.price != null && x.de === "ja") put("de", x.price, x); for (const cc in x.ab) put(cc, x.ab[cc], x); } else if (nach === "tech") { for (const t of x.tech) put(t, F ? x.price : x.lo, x); } else put(x.hfb, F ? x.price : priceIn(x, U.land), x); }
    const lab = (k) => (nach === "land" ? cnD(k) : nach === "tech" ? TECH.find((t) => t[0] === k)?.[1] : hfbLbl(k)), key = nach === "land" ? "land" : nach === "tech" ? "tech" : "kat";
    let R = [...lanes].filter(([k, l]) => k && l.length >= 3).map(([k, l]) => ({ k, l, md: qn(l.map((x) => x[0]), 0.5) })); R.sort(nach === "land" ? (a, b) => a.md - b.md : (a, b) => b.l.length - a.l.length);
    const LW = W < 600 ? 0 : 190, RW = 92, w = Math.max(200, W - LW - RW), H = W < 600 ? 46 : 38, x = (v) => LW + (Math.log(Math.max(v, 0.5)) - B0) / (B1 - B0) * w, ticks = LX.filter((_, i) => W > 600 || [0, 3, 6, 9].includes(i));
    const sel = U.preis ? rng(U.preis) : null;
    M.lanes = R.map((r) => { const b = Array.from({ length: BINS }, () => []); for (const e of r.l) b[binOf(e[0])].push(e[1]); return { k: r.k, key, l: lab(r.k), b }; });
    const body = R.map((r, i) => { const n = M.lanes[i].b.map((b) => b.length), s = n.map((v, j) => ((n[j - 1] || 0) + 2 * v + (n[j + 1] || 0)) / 4), mx = Math.max(...s), y = i * H + (LW ? H / 2 : H - 15), hh = LW ? H / 2 - 4 : 13, X = (j) => LW + (j + 0.5) / BINS * w;
      const shape = r.l.length < 12 ? r.l.map((e) => `<circle cx="${x(e[0]).toFixed(1)}" cy="${y}" r="4"/>`).join("") : `<path d="M${s.map((v, j) => `${X(j).toFixed(1)} ${(y - v / mx * hh).toFixed(1)}`).join("L")}L${s.map((v, j) => `${X(j).toFixed(1)} ${(y + v / mx * hh).toFixed(1)}`).reverse().join("L")}Z"/>`;
      return `<g class="${U[key] === r.k ? "sel" : ""}">${LW ? `<text x="${LW - 12}" y="${y + 4}" text-anchor="end">${esc(lab(r.k))}</text>` : `<text x="2" y="${i * H + 13}">${esc(lab(r.k))}</text>`}${shape}<line class="md" x1="${x(r.md)}" x2="${x(r.md)}" y1="${y - hh}" y2="${y + hh}"/><text class="v" x="${LW + w + RW - 2}" y="${LW ? y + 4 : i * H + 13}" text-anchor="end">${eur0(r.md)} · ${nf(r.l.length)}</text></g>`; }).join("");
    const HH = R.length * H;
    return `<div class="vh">${F ? "" : seg("nach", nach, [["kat", "je Kategorie"], ["land", "je Land"], ["tech", "je Technik"]])}<span>Je dicker, desto mehr ${F ? "Angebote" : "Produkte"} zu diesem Preis. Strich und Zahl rechts: mittlerer Preis und Anzahl. Stelle antippen zeigt, was dort liegt.</span></div>
      <svg class="cl" data-cl="${LW},${w},${H}" width="${W}" height="${HH + 22}" viewBox="0 -22 ${W} ${HH + 22}" role="img" aria-label="Preisverteilung">${sel ? `<rect class="sr" x="${x(sel[0])}" width="${Math.max(2, x(Math.min(sel[1], 4000)) - x(sel[0]))}" y="0" height="${HH}"/>` : ""}${ticks.map((t) => `<line class="gr" x1="${x(t)}" x2="${x(t)}" y1="0" y2="${HH}"/><text class="ax" x="${x(t)}" y="-8" text-anchor="middle">${nf(t)} €</text>`).join("")}${body}</svg>`;
  }
  const EVN = { neude: "neu in Deutschland", neuab: "neu im Ausland", runter: "günstiger geworden", rauf: "teurer geworden", weg: "ausgelistet" };
  function evDays() { const t0 = S.kat.first || D30, n = daysBetween(t0, TODAY) + 1, wk = n > 75; return { t0, n, wk, N: wk ? Math.ceil(n / 7) : n, of: (d) => { const i = daysBetween(t0, d); return wk ? Math.floor(i / 7) : i; }, at: (i) => new Date(ms(t0) + (wk ? i * 7 : i) * 864e5).toISOString().slice(0, 10) }; }
  function vZeit(W, small) {
    const base = pick(patch({ neu: "", tag: "" })).concat(pick(patch({ neu: "weg", tag: "" }))), E = evDays(), lanes = NEU.map(([k, l]) => { const b = Array.from({ length: E.N }, () => new Set()); for (const p of base) for (const e of p.ev) if (e[0] === k) { const i = E.of(e[1]); if (i >= 0 && i < E.N) b[i].add(p); } return { k, l, b, sum: new Set(b.flatMap((s) => [...s])).size }; });
    M.zl = { lanes, E };
    const w = W - 2, cw = w / E.N, bw = Math.min(24, Math.max(2, cw - 2)), H = small ? 64 : 80, mark = U.tag?.split("_")[0];
    const svg = lanes.map((ln, r) => { const mx = Math.max(1, ...ln.b.map((s) => s.size)), y0 = r * H + H - 6, hh = H - 40, col = ln.k === "runter" ? "gn" : ln.k === "rauf" || ln.k === "weg" ? "rd" : "bl", pk = ln.b.findIndex((s) => s.size === mx);
      return `<g class="${col}"><text x="0" y="${r * H + 14}">${esc(ln.l)} <tspan class="v">${nf(ln.sum)}</tspan></text><line class="gr" x1="0" x2="${w}" y1="${y0 + 0.5}" y2="${y0 + 0.5}"/>${ln.b.map((s, i) => { if (!s.size) return ""; const h = Math.max(2, s.size / mx * hh), on = U.neu === ln.k && mark === E.at(i); return `<rect class="${on ? "sel" : ""}" x="${(i * cw + (cw - bw) / 2).toFixed(1)}" y="${(y0 - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3, bw / 3).toFixed(1)}"/>`; }).join("")}${mx > 1 ? `<text class="ax" x="${Math.min(w - 12, Math.max(10, (pk + 0.5) * cw))}" y="${y0 - hh - 3}" text-anchor="middle">${nf(mx)}</text>` : ""}</g>`; }).join("");
    const HH = lanes.length * H, tick = Math.ceil(E.N / (W < 600 ? 5 : 10)), ax = Array.from({ length: E.N }, (_, i) => i).filter((i) => (E.N - 1 - i) % tick === 0).map((i) => `<text class="ax" x="${Math.min(w - 14, Math.max(14, (i + 0.5) * cw))}" y="${HH + 14}" text-anchor="middle">${fS(E.at(i))}</text>`).join("");
    return `<svg class="zt" data-zt="${cw},${H}" width="${W}" height="${HH + 20}" viewBox="0 0 ${W} ${HH + 20}" role="img" aria-label="Verlauf seit ${fD(E.t0)}">${svg}${ax}</svg>`;
  }
  function wander(l) {       // Produkte, die nacheinander in mehreren Ländern aufgetaucht sind
    const r = l.map((p) => ({ p, e: [...p.ent, ...(p.neu ? [["de", p.neu]] : [])].sort((a, b) => a[1].localeCompare(b[1])) })).filter((x) => new Set(x.e.map((y) => y[1])).size > 1).sort((a, b) => b.e.length - a.e.length || b.e[b.e.length - 1][1].localeCompare(a.e[a.e.length - 1][1]));
    if (!r.length) return "";
    return `<h3 class="vt">Unterwegs</h3><p class="nt">Neue Produkte, die nacheinander in mehreren Ländern aufgetaucht sind: ${nf(r.length)}.</p><div class="wd">${r.slice(0, 12).map(({ p, e }) => { const byD = new Map(); for (const [c, d] of e) byD.set(d, [...(byD.get(d) || []), c]); return `<a href="${lnk({ p: p.id })}">${img(p.img)}<span><b>${esc(p.name)}</b> ${esc(p.kind)}</span><span class="ch">${[...byD].map(([d, c]) => `<i><b>${c.map(cc2).join(" ")}</b> ${fS(d)}</i>`).join("")}</span></a>`; }).join("")}</div>`;
  }
  function vTabelle(l) {
    const F = isF(U), ch = (p) => { const e = Object.entries(p.rel).sort((a, b) => a[1] - b[1]); return e.length && p.de === "ja" && e[0][1] < 0.97 ? `${cc2(e[0][0])} <span class="dn">${pctTxt(e[0][1])}</span>` : ""; };
    if (F) return `<div class="tb"><table><thead><tr><th>Produkt</th><th>Kategorie</th><th class="r">ab</th><th class="r">Rabatt</th><th class="r">Angebote</th><th>Märkte</th></tr></thead><tbody>${l.slice(0, lim * 2).map((g) => `<tr><td><a href="${goF(g)}">${img(g.img)}<span><b>${esc(g.name)}</b> ${esc(g.kind)}</span></a></td><td>${esc(hfbLbl(g.hfb))}</td><td class="r">${eur(g.l[0].price)}</td><td class="r">${g.disc ? `−${g.disc} %` : ""}</td><td class="r">${nf(g.l.length)}</td><td>${esc([...new Set(g.l.map((o) => o.market))].slice(0, 3).join(", "))}</td></tr>`).join("")}</tbody></table></div>`;
    return `<div class="tb"><table><thead><tr><th>Produkt</th><th>Kategorie</th><th class="r">Deutschland</th><th class="r">anderswo</th><th>am günstigsten</th><th class="r">Länder</th><th>zuletzt</th></tr></thead><tbody>${l.slice(0, lim * 2).map((p) => { const e = p.ev.slice().sort((a, b) => b[1].localeCompare(a[1]))[0]; return `<tr><td><a href="${lnk({ p: p.id })}">${img(p.img)}<span><b>${esc(p.name)}</b> ${esc(p.kind)}</span></a></td><td>${esc(hfbLbl(p.hfb))}</td><td class="r">${p.price != null && p.de === "ja" ? eur(p.price) : "–"}</td><td class="r">${span(p) || "–"}</td><td>${ch(p)}</td><td class="r">${nf(where(p).length)}</td><td>${e ? `${EVN[e[0]]} ${fS(e[1])}` : ""}</td></tr>`; }).join("")}</tbody></table></div>${l.length > lim * 2 ? `<button class="more" data-more>weitere zeigen (${nf(l.length)} insgesamt)</button>` : ""}`;
  }
  function vMaerkte() {
    const L = pick(U, ["markt"]), m = new Map(); for (const o of L) { const e = m.get(o.mid) || { n: 0, best: 0 }; e.n++; e.best = Math.max(e.best, o.disc || 0); m.set(o.mid, e); }
    const r = [...m].sort((a, b) => (isMine(b[0]) - isMine(a[0])) || b[1].n - a[1].n), mx = Math.max(1, ...r.map((x) => x[1].n));
    return `<div class="vh"><span>Angebote deiner Auswahl je Markt, deine Märkte zuerst. Markt antippen filtert.</span></div><div class="mk">${r.map(([id, e]) => `<a class="${U.markt === id ? "sel" : ""}" href="${lnk({ markt: U.markt === id ? "" : id })}"><span>${isMine(id) ? "<b>" : ""}${esc(nameOf(id))}${isMine(id) ? "</b>" : ""}</span><i><u style="width:${(e.n / mx * 100).toFixed(1)}%"></u></i><span class="n">${nf(e.n)}</span></a>`).join("")}</div>`;
  }

  /* ================= Seiten ================= */
  const goF = (g) => (g.P ? lnk({ p: g.P.id }) : esc(`index.html#/angebot?id=${encodeURIComponent(g.l[0].id)}`));
  function fundGroups(l) {
    const m = new Map(); for (const o of l) { const k = o.P ? o.P.k : o.no || o.title; (m.get(k) || m.set(k, []).get(k)).push(o); }
    const g = [...m.values()].map((x) => { const o = x.slice().sort((a, b) => a.price - b.price), h = o[0], n = x.reduce((a, b) => ((b.base ? "" : b.first_seen) > (a.base ? "" : a.first_seen) ? b : a)); return { l: o, P: h.P, name: h.P?.name || h.art?.name || h.title, kind: h.P?.kind || shortKind(h), img: h.thumb || h.P?.img, hfb: h.hfb, disc: Math.max(...o.map((y) => y.disc || 0)), neu: n.base ? "" : n.first_seen, near: Math.min(...o.map((y) => distKm(y.mid) ?? 1e9)) }; });
    const s = U.s || "neu"; return g.sort({ neu: (a, b) => b.neu.localeCompare(a.neu), rabatt: (a, b) => b.disc - a.disc, preis: (a, b) => a.l[0].price - b.l[0].price, teuer: (a, b) => b.l[0].price - a.l[0].price, nah: (a, b) => a.near - b.near }[s] || (() => 0));
  }
  const tileF = (g) => { const o = g.l[0], ms_ = [...new Set(g.l.map((x) => x.mid))].sort((a, b) => isMine(b) - isMine(a)); return `<article class="t">${g.P ? heart(g.P) : ""}<a href="${goF(g)}"><span class="im">${img(big(g.img))}</span><b>${esc(g.name)}</b><span class="k">${esc(g.kind)}</span><span class="pz">${g.l.length > 1 ? "<small>ab</small> " : ""}${eur(o.price)}${o.orig ? ` <s>${eur(o.orig)}</s>` : ""}${o.disc ? ` <small class="dn">−${o.disc} %</small>` : ""}</span></a><span class="f">${ms_.slice(0, 2).map((i) => (isMine(i) ? `<b>${esc(nameOf(i))}</b>` : esc(nameOf(i)))).join(", ")}${ms_.length > 2 ? ` und ${ms_.length - 2} weitere` : ""}</span></article>`; };
  const tilesF = (g) => `<div class="tiles">${g.slice(0, lim).map(tileF).join("")}</div>${g.length > lim ? `<button class="more" data-more>weitere ${nf(Math.min(120, g.length - lim))} von ${nf(g.length)} zeigen</button>` : ""}`;
  const width = () => { const m = $("#main"); const cs = getComputedStyle(m); return Math.floor(m.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (innerWidth >= 960 ? 256 : 0)); };

  function pageListe(top = "") {
    const F = isF(U), L = pick(U), V = F ? VIEWSF : VIEWS, v = V.some((x) => x[0] === U.v) ? U.v || "" : "", W = width();
    const G = F ? fundGroups(L) : null, l = F ? G : v === "" || v === "tabelle" || true ? sorted(L) : L, unit = F ? `${nf(L.length)} ${L.length === 1 ? "Angebot" : "Angebote"}, ${nf(G.length)} Produkte` : `${nf(L.length)} ${L.length === 1 ? "Produkt" : "Produkte"}`;
    const vis = v === "laender" ? vLaender() : v === "preise" ? vPreise(W) : v === "zeit" ? `<div class="vh"><span>Seit Beginn der Erfassung am ${fD(evDays().t0)}, jedes Produkt je Tag einmal. Balken antippen zeigt die Produkte dieses Tages.</span></div>${vZeit(W)}${wander(L)}` : v === "maerkte" ? vMaerkte() : "";
    const none = !L.length ? `<div class="none"><b>Nichts passt zu dieser Auswahl.</b>${U.q ? `<p>„${esc(U.q)}“ gibt es weder im deutschen Sortiment noch in den ${nf(S.intl?.countries.length || 0)} anderen Ländern.</p>${alarmRules().some((r) => fold(r.alarm.v) === fold(U.q.trim())) ? "<p>Der Name ist schon gemerkt.</p>" : `<button class="btn" data-alarm="${esc(U.q.trim())}">Namen merken und melden, sobald es ihn gibt</button>`}` : ""}</div>` : "";
    const cross = U.q && !F && U.r !== "merkliste" ? (() => { const n = pick({ r: "fundgrube", q: U.q }).length; return n ? `<a class="cr" href="${esc(href({ r: "fundgrube", q: U.q }))}">${nf(n)} ${n === 1 ? "Angebot" : "Angebote"} zu „${esc(U.q)}“ in der Fundgrube</a>` : ""; })() : F && U.q ? `<a class="cr" href="${esc(href({ r: "entdecken", q: U.q }))}">„${esc(U.q)}“ im Sortiment aller Länder</a>` : "";
    return `${top}<div class="ex"><aside class="flt" aria-label="Filter">${filters()}</aside><div class="res">
      <div class="hd2"><h1>${unit}</h1>${tokens()}${cross}</div>
      <div class="vb">${seg("v", v, V)}${v === "" || v === "tabelle" ? `<div class="so">${(F ? SORTF : SORT).filter(([k]) => k !== "nah" || geo()).map(([k, t]) => `<a class="${(U.s || (U.q && !F ? "" : "neu")) === k ? "on" : ""}" href="${lnk({ s: k })}">${t}</a>`).join("")}</div>` : ""}</div>
      ${vis ? `<div class="vis">${vis}</div><h3 class="vt">${unit}</h3>` : ""}${none || (v === "tabelle" ? vTabelle(l) : F ? tilesF(l) : tiles(l))}</div></div>`;
  }

  // was sich bei Gemerktem getan hat, neueste zuerst
  function merkNews() {
    const out = [], fav = M.P.filter(isFav);
    for (const p of fav) {
      if (p.chg && p.chg.d >= D30) out.push({ d: p.chg.d, p, h: `<span class="${p.chg.to < p.chg.from ? "dn" : "up"}">${p.chg.to < p.chg.from ? "günstiger" : "teurer"}</span>: ${eur(p.chg.to)} statt ${eur(p.chg.from)}` });
      if (p.gone && p.gone >= D30) out.push({ d: p.gone, p, h: `<span class="up">in Deutschland ausgelistet</span>` });
      if (p.neu && p.neu >= D30) out.push({ d: p.neu, p, h: "neu in Deutschland" });
      const e = p.ent.filter((x) => x[1] >= D30); if (e.length) out.push({ d: e[e.length - 1][1], p, h: `neu in ${e.slice(0, 4).map((x) => esc(cnD(x[0]))).join(", ")}${e.length > 4 ? ` und ${e.length - 4} weiteren Ländern` : ""}` });
      const o = (p.off || []).filter((x) => !x.base && x.age < 7).sort((a, b) => isMine(b.mid) - isMine(a.mid) || a.price - b.price); if (o.length) out.push({ d: o.map((x) => x.start).sort().pop(), p, h: `${o.length === 1 ? "neues Angebot" : `${o.length} neue Angebote`} in der Fundgrube: ${eur(o[0].price)} in ${isMine(o[0].mid) ? "<b>" : ""}${esc(o[0].market)}${isMine(o[0].mid) ? "</b>" : ""}` });
    }
    return { l: out.sort((a, b) => b.d.localeCompare(a.d)), n: fav.length };
  }
  const newsRows = (l) => `<div class="nw">${l.map((x) => `<a href="${lnk({ p: x.p.id })}"><time>${fS(x.d)}</time>${img(x.p.img)}<span><b>${esc(x.p.name)}</b> ${esc(x.p.kind)}<br>${x.h}</span></a>`).join("")}</div>`;
  const alarms = () => alarmRules().map((r) => { const q = { r: "entdecken", q: r.alarm.v }, n = pick(q).length; return `<span class="al ${n ? "hit" : ""}"><a href="${esc(href(q))}"><b>${esc(r.alarm.v)}</b> ${n ? `${nf(n)} gefunden` : `noch nirgends, wartet seit ${fS(r.alarm.since || TODAY)}`}</a><button data-delrule="${esc(r.id)}" aria-label="gemerkten Namen entfernen">×</button></span>`; }).join("");
  function pageMerk() {
    const nw = merkNews(), un = [...FAVS()].filter((n) => !M.by.has(n) && !M.by.has("s" + n)), al = alarms();
    const top = `<div class="mt"><section><header><h2>Was sich getan hat</h2><span>letzte 30 Tage</span></header>${nw.l.length ? newsRows(nw.l.slice(0, 8)) : `<p class="nt">Bei deinen gemerkten Produkten hat sich nichts geändert.</p>`}</section><section><header><h2>Gemerkte Namen</h2><span>meldet sich, sobald es das Produkt irgendwo gibt</span></header><form class="af" data-alarmform><input name="n" placeholder="z. B. BLÅHAJ Plüsch" aria-label="Produktname" autocomplete="off"><button class="btn">Merken</button></form><div class="als">${al || `<p class="nt">Noch kein Name gemerkt.</p>`}</div>${un.length ? `<p class="nt">${nf(un.length)} gemerkte ${un.length === 1 ? "Artikelnummer ist" : "Artikelnummern sind"} ein Set oder nirgends mehr gelistet: ${un.slice(0, 6).map((n) => `<a href="index.html#/produkt?art=${esc(n)}">${fNo(n)}</a>`).join(", ")}</p>` : ""}</section></div>`;
    return pageListe(top);
  }
  function pageStart() {
    const isN = (p) => p.cls !== "var" && p.de !== "weg" && ((p.nD && p.nD >= D30) || (p.de === "nein" && p.nw.length)), rk = { serie: 0, einzel: 1, "": 1, art: 2, vfg: 3 }, by = (a, b) => (rk[a.cls] - rk[b.cls]) || (b.nD || "").localeCompare(a.nD || "") || b.w.length - a.w.length;
    const N = M.P.filter(isN), core = (p) => ["usb", "bt", "matter", "smart"].some((k) => p.tech.has(k)), T = N.filter((p) => p.tech.has("elektro")), X = M.P.filter((p) => p.tech.has("elektro") && p.de === "nein" && p.cls !== "var" && p.cls !== "vfg" && !T.includes(p));
    const t1 = [...T.sort((a, b) => core(b) - core(a) || by(a, b)), ...X.sort((a, b) => core(b) - core(a) || by(a, b))], nde = M.P.filter((p) => p.tech.has("elektro") && p.de === "nein" && p.cls !== "var");
    // ganz Neues im Ausland, je Serie eine Karte
    const A = N.filter((p) => p.de === "nein" && (p.cls === "serie" || p.cls === "einzel") && !p.tech.has("elektro")), g = new Map(); for (const p of A) { const k = nameKey(p.ser); (g.get(k) || g.set(k, []).get(k)).push(p); }
    const G = [...g.values()].map((l) => ({ l, w: [...new Set(l.flatMap((p) => p.w))], d: l.map((p) => p.nD || "").sort().pop() })).sort((a, b) => b.l.length - a.l.length || b.w.length - a.w.length || b.d.localeCompare(a.d));
    const card = (x) => { const p = x.l[0], one = x.l.length === 1; return `<a class="sc" href="${one ? lnk({ p: p.id }) : all({ ser: p.name, wo: "nde" })}"><span class="q q${Math.min(4, x.l.length)}">${x.l.slice(0, 4).map((y) => img(big(y.img))).join("")}</span><b>${esc(p.name)}</b><span class="k">${one ? esc(p.kind) : `${x.l.length} Produkte: ${esc([...new Set(x.l.map((y) => y.kind.split(/[ ,]/)[0]))].slice(0, 3).join(", "))}`}</span><span class="f">${x.w.length === 1 ? `nur in ${esc(cnD(x.w[0]))}` : `in ${x.w.length} Ländern: ${ccs(x.w)}`}</span></a>`; };
    const tf = (p) => (p.de === "markt" ? "in Deutschland nur im Markt" : p.de === "nein" ? `<b>nicht in DE</b>, ${p.w.length === 1 ? `nur in ${esc(cnD(p.w[0]))}` : `in ${p.w.length} Ländern`}` : `<b>neu in Deutschland</b> seit ${fS(p.neu)}`);
    const nw = merkNews(), al = alarms(), mine = MINE(), fO = M.off.filter((o) => !o.base && (!mine.length || isMine(o.mid)) && o.age < 3), fg = fundGroups(fO), techF = fO.filter((o) => o.tech.has("elektro")).length;
    return `<div class="st">
      ${sec("Technik: neu oder nicht in Deutschland", `${nf(T.length)} neu in 30 Tagen, ${nf(nde.length)} nur im Ausland`, row(t1.slice(0, 16).map((p) => tile(p, tf(p)))) + `<div class="qk">${TECH.slice(0, 5).map(([k, l]) => { const n = nde.filter((p) => p.tech.has(k)).length; return n ? `<a href="${all({ tech: k, wo: "nde" })}">${l} <i>${nf(n)} nur im Ausland</i></a>` : ""; }).join("")}</div>`, all({ tech: "elektro", wo: "nde" }))}
      ${sec("Neu im Ausland, noch nicht in Deutschland", `${nf(G.length)} neue Serien und Einzelstücke, ohne Technik`, row(G.slice(0, 16).map(card)), all({ wo: "ganz", neu: "neuab" }))}
      <div class="two">${sec("Merkliste", `${nf(nw.n)} Produkte`, (nw.l.length ? newsRows(nw.l.slice(0, 5)) : `<p class="nt">In den letzten 30 Tagen hat sich nichts geändert.</p>`) + (al ? `<div class="als">${al}</div>` : ""), "#/merkliste")}
      ${sec("Sortiment im Wandel", `seit ${fD(evDays().t0)}, Balken antippen`, `<div id="zmini"></div>`, all({ v: "zeit" }))}</div>
      ${sec(`Fundgrube${mine.length ? " in deinen Märkten" : ""}`, `${nf(fO.length)} neue Angebote in 3 Tagen${techF ? `, davon ${nf(techF)} Technik` : ""}`, fg.length ? row(fg.slice(0, 14).map(tileF)) : `<p class="nt">Keine neuen Angebote.</p>`, esc(href({ r: "fundgrube", markt: mine.length ? "mine" : "", neu: "3" })))}</div>`;
  }
  function pageMehr() {
    const L = [["Auswertungen", [["analyse?b=designer", "Designer und Netzwerk"], ["analyse?b=serien", "Serien"], ["analyse?b=kollektionen", "Kollektionen"], ["analyse?b=farben", "Farben"], ["analyse?b=maerkte", "Märkte"], ["analyse?b=fundgrube", "Fundgrube-Statistik"], ["analyse?b=kaufkraft", "Kaufkraft und IKEA-Index"], ["analyse?b=regionen", "Regionen"], ["analyse?b=spannen", "Preisspannen"], ["analyse?b=laender", "Länder"], ["analyse?b=preise", "Preise"], ["analyse?b=sortiment", "Sortiment"], ["analyse?b=exklusiv", "Nur dort, nur hier"], ["analyse?b=neuwelt", "Neu weltweit"]]], ["Seiten", [["timemachine", "Time Machine"], ["fundgrube", "Fundgrube mit allen Filtern"], ["sortiment", "Sortiment mit allen Filtern"], ["merkliste", "Merkliste"]]], ["Verwaltung", [["einstellungen", "Einstellungen, Märkte, Suchen"], ["daten", "Stand der Daten, Sicherung, Handbuch"]]]];
    return `<div class="mh"><h1>Alles andere</h1><p class="nt">Diese Seiten gibt es im Entwurf noch nicht neu. Sie öffnen in der bisherigen App, mit denselben Daten und derselben Merkliste.</p>${L.map(([h, l]) => `<section><h2>${h}</h2><div>${l.map(([u, t]) => `<a href="index.html#/${u}">${esc(t)}</a>`).join("")}</div></section>`).join("")}<p class="nt">Datenstand ${fDT(S.repo.meta?.updated)}. ${NEU_VERSION}. ${nf(M.P.filter((p) => p.cls === "var").length)} Länder-Ausführungen deutscher Produkte (Stecker, Netzspannung) sind ausgeblendet und unter „Wo“ wählbar.</p></div>`;
  }

  /* ================= Produkt: alles Verknüpfte an einem Ort ================= */
  function priceAxis(p, W, id) {      // jedes Land ein Kästchen auf einer Preisachse, gleiche Artikelnummer
    const I = S.intl, i = I?.pos.get(id); if (i == null) return ""; const a = S.kat.byId.get(id), dePr = a && !a.stub && !a.gone ? a.price : null;
    const l = I.countries.map((c) => ({ cc: c.cc, c, v: (I.p[c.cc] || [])[i], e: eurAt(c, i) })).filter((x) => x.v != null), ref = dePr ?? qn(l.map((x) => x.e).filter((e) => e != null), 0.5), ok = l.filter((x) => x.e != null && ref && x.e / ref >= 0.5 && x.e / ref <= 2), odd = l.filter((x) => !ok.includes(x));
    if (dePr != null) ok.push({ cc: "de", e: dePr, de: 1 }); if (ok.length < 2) return ok.length ? `<p class="nt">${ok.map((x) => `${esc(cnD(x.cc))}: ${eur(x.e)}`).join("")}</p>` : "";
    const lo = Math.min(...ok.map((x) => x.e)), hi = Math.max(...ok.map((x) => x.e)), sp = hi - lo || 1, bw = 25, bh = 19, X = (e) => (hi === lo ? W / 2 - bw / 2 : (e - lo) / sp * (W - bw)), rows = [];
    ok.sort((x, y) => (y.de || 0) - (x.de || 0) || x.e - y.e); for (const x of ok) { x.x = X(x.e); let r = 0; while ((rows[r] ||= []).some((o) => Math.abs(o - x.x) < bw + 1)) r++; rows[r].push(x.x); x.r = r; }
    const H = rows.length * (bh + 2), rl = (e) => (ref ? pctTxt(e / ref) : "");
    const mn = ok.reduce((m, x) => (x.e < m.e ? x : m)), mxx = ok.reduce((m, x) => (x.e > m.e ? x : m));
    return `<div class="pa" style="height:${H + 22}px">${ok.map((x) => `<span class="${x.de ? "de" : ref && x.e / ref < 0.97 ? "g1" : ref && x.e / ref > 1.03 ? "r1" : "eq"}" style="left:${x.x.toFixed(1)}px;top:${H - (x.r + 1) * (bh + 2)}px" tabindex="0" data-tip="${esc(`${cnD(x.cc)}: ${eur(x.e)}${x.c && x.c.cur !== "EUR" ? ` (${local(x.c, x.v)})` : ""}${x.de ? "" : ` · ${rl(x.e)}`}`)}">${cc2(x.cc)}</span>`).join("")}<em style="left:0;top:${H + 3}px">${eur(lo)}</em>${hi > lo ? `<em style="right:0;top:${H + 3}px">${eur(hi)}</em>` : ""}</div><p class="nt">${hi === lo ? "Überall derselbe Preis." : `Am günstigsten in ${esc(cnD(mn.cc))}${dePr != null && !mn.de ? ` (${rl(mn.e)})` : ""}, am teuersten in ${esc(cnD(mxx.cc))}${dePr != null && !mxx.de ? ` (${rl(mxx.e)})` : ""}. ${dePr != null ? "Grün: günstiger als hier, Rot: teurer." : "Grün: unter, Rot: über dem Mittel."}`}${odd.length ? ` Nicht vergleichbar: ${odd.map((x) => cc2(x.cc)).join(" ")}.` : ""}</p>`;
  }
  const ownP = (id) => { const I = S.intl, i = I?.pos.get(id), o = {}; if (i != null) for (const c of I.countries) if ((I.p[c.cc] || [])[i] != null) o[c.cc] = eurAt(c, i); return o; };
  function sheet(id) {
    const p = M.by.get(id); if (!p) return `<div class="sh0"><p>Dieses Produkt gibt es im Entwurf nicht. <a href="index.html#/artikel?id=${encodeURIComponent(id)}">In der bisherigen App ansehen</a></p></div>`;
    if (!p.ids.includes(id)) id = p.id;
    const a0 = S.kat.byId.get(id), a = a0 && !a0.stub ? a0 : null, de = !!a && !a.gone, d = S.details?.get(id), W = Math.min(innerWidth, 620) - 40, x = S.intl?.x?.[id], own = ownP(id), oc = Object.keys(own), im0 = a?.thumb || (x?.[2] ? `${x[2]}?f=xs` : "") || p.img, nC = oc.length + (de ? 1 : 0);
    const ov = Object.values(own).filter((e) => e != null && (!de || cmpOk(e, a.price))), ownSpan = ov.length ? (Math.min(...ov) === Math.max(...ov) ? eur(ov[0]) : `${eur0(Math.min(...ov))} – ${eur0(Math.max(...ov))}`) : "–";
    const imgs = [...new Set([im0 ? im0.replace("?f=xs", "") : "", ...(d?.imgs ? d.imgs.split("|").map((k) => K_IMG + k) : [])].filter(Boolean))].slice(0, 7);
    const ways = [...p.ent, ...(p.neu ? [["de", p.neu]] : [])].sort((m, n) => m[1].localeCompare(n[1])), byD = new Map(); for (const [c, dd] of ways) byD.set(dd, [...(byD.get(dd) || []), c]);
    const offs = (p.off || []).slice().sort((m, n) => isMine(n.mid) - isMine(m.mid) || m.price - n.price), past = S.repo.archive ? S.repo.archive.filter((o) => p.nos.includes(o.no)) : [], pp = past.map((o) => o.price).concat(offs.map((o) => o.price));
    const og = new Map(); for (const o of offs) { const k = `${o.mid}|${o.condition}|${o.price}|${o.no}`; (og.get(k) || og.set(k, { o, n: 0 }).get(k)).n++; } const offG = [...og.values()];
    const vars = p.ids.map((v) => ({ v, a: S.kat.byId.get(v), x: S.intl?.x?.[v] })).filter((v) => (v.a && !v.a.stub) || v.x), inSer = p.serI || p.cls ? M.P.filter((o) => o !== p && o.sers.includes(nameKey(p.ser)) && o.de !== "weg" && o.cls !== "var") : [], serDe = inSer.filter((o) => o.de !== "nein"), serAb = inSer.filter((o) => o.de === "nein");
    const des = desOf(p), desP = des.length ? M.P.filter((o) => o !== p && o.de !== "weg" && !inSer.includes(o) && desOf(o).some((n) => des.includes(n))) : [];
    const sim = M.P.filter((o) => o !== p && o.pa && o.pa === p.pa && o.de !== "weg" && o.cls !== "var" && !inSer.includes(o) && headKey(o.kind) === headKey(p.kind) && p.lo && o.lo && Math.abs(Math.log(o.lo / p.lo)) < 0.6).sort((m, n) => Math.abs(Math.log(m.lo / p.lo)) - Math.abs(Math.log(n.lo / p.lo)));
    const mini = (l) => `<div class="mn">${l.slice(0, 8).map((o) => `<a href="${lnk({ p: o.id })}">${img(o.img)}<b>${esc(o.name)}</b><span>${o.de === "nein" ? `nur ${o.w.length < 4 ? o.w.map(cc2).join(" ") : `in ${o.w.length} Ländern`}` : eur(o.price)}</span></a>`).join("")}</div>`;
    const conn = (h, l, link) => (l.length ? `<section><header><h3>${h}</h3><a href="${link}">${nf(l.length)} ansehen</a></header>${mini(l)}</section>` : "");
    const ph = a ? a.ph : [], hist = ph.length > 1 ? `<ol class="ph">${ph.map((h, i) => `<li><time>${i ? fD(day(h[0])) : `seit ${fD(day(h[0]))}`}</time> <b>${eur(h[1])}</b>${i ? ` <span class="${h[1] < ph[i - 1][1] ? "dn" : "up"}">${pctTxt(h[1] / ph[i - 1][1])}</span>` : ""}</li>`).reverse().join("")}</ol>` : de ? `<p class="nt">${eur(a.price)}, unverändert seit ${a.first ? "dem Erscheinen am" : "Beginn der Erfassung am"} ${fD(day(ph[0]?.[0]))}.</p>` : "";
    const mine = MINE().map((m) => ({ m, s: a && a.ri != null ? mkState(a, m) : null })).filter((y) => y.s);
    const facts = [["Design", des.map((n) => `<a href="${all({ des: n })}">${esc(n)}</a>`).join(", ")], ["Technik", esc(techTxt(p))], ["Material", esc(S.facets?.matBy.get(id) || d?.material || "")], ["Maße", d ? esc([d.w && `B ${d.w}`, d.d && `T ${d.d}`, d.h && `H ${d.h}`].filter(Boolean).join(", ")) || esc(a?.measure || "") : esc(a?.measure || "")], ["Gewicht", d?.kg ? `${NF.format(+d.kg)} kg verpackt${+d.pk > 1 ? ` in ${d.pk} Paketen` : ""}` : ""], ["Kategorie", p.hfb ? `<a href="${all({ kat: p.hfb })}">${esc(hfbLbl(p.hfb))}</a>` : ""], ["Kollektion", p.colls.map((c) => `<a href="${all({ koll: c })}">${esc(c)}</a>`).join(", ")], ["Bewertung", p.rc ? `${NF.format(p.r)} von 5 (${nf(p.rc)})` : ""], ["Märkte", a?.nMk != null && a.nKn ? `in ${a.nMk} von ${a.nKn} deutschen Märkten` : p.mk ? "nur im Markt" : ""], ...mine.map((y) => [nameOf(y.m), `<span class="${y.s === "vorrätig" ? "dn" : ""}">${esc(y.s)}</span>`])].filter((f) => f[1]);
    const st = p.de === "ja" ? "" : p.de === "weg" ? `In Deutschland ausgelistet am ${fD(p.gone)}.` : p.de === "markt" ? "In Deutschland nur im Markt, nicht online." : p.cls === "var" ? "In Deutschland als andere Länder-Ausführung erhältlich (Stecker, Netzspannung)." : p.cls === "vfg" ? "Das Produkt gibt es in Deutschland, aber nicht in dieser Farbe oder Größe." : p.cls === "art" ? "Nicht in Deutschland; die Serie gibt es hier." : `Nicht in Deutschland${p.goneDe ? `, hier ausgelistet am ${fD(p.goneDe)}` : ", weder online noch im Markt"}.`;
    const tw = p.de === "nein" && x ? deTwinItem(id) : null;
    return `<div class="shh"><a class="x" href="${lnk({ p: "" })}" aria-label="schließen">×</a>${heart(p)}</div>
      <div class="gal">${imgs.length > 1 ? imgs.map((s, i) => `<img src="${esc(s)}?f=${i ? "s" : "m"}" alt="" loading="lazy">`).join("") : img(big(im0))}</div>
      <h2>${esc(p.name)}</h2><p class="k">${esc(a?.kind || x?.[8] || latin(x?.[1]) || p.kind)}${!a && x && !x[8] && latin(x[1]) && !["at", "ch"].includes(x[3]) ? ` <small>(${esc(cnD(x[3]))})</small>` : ""}${a?.col ? `, ${esc(a.col)}` : ""}${a?.measure ? `, ${esc(a.measure)}` : ""} <small>Art. ${fNo(id.replace(/^s/, ""))}</small></p>
      <p class="pz">${de ? eur(a.price) : ov.length ? ownSpan : a ? eur(a.price) : "–"}${de && a.prev ? ` <s>${eur(a.prev)}</s>${isTemp(a) && a.vto ? ` <small>bis ${fD(a.vto)}</small>` : ""}` : ""}</p>
      ${st ? `<p class="stt">${esc(st)}${tw ? ` <a href="${lnk({ p: tw.id })}">Deutsche Ausführung ansehen</a>` : ""}</p>` : ""}
      ${vars.length > 1 ? `<div class="vr" role="group" aria-label="Farben und Größen">${vars.slice(0, 24).map((v) => `<a class="${v.v === id ? "on" : ""}" href="${lnk({ p: v.v })}" title="${esc(v.a ? `${v.a.col || ""} ${v.a.measure || ""}` : latin(v.x[1]))}">${img(v.a?.thumb || (v.x?.[2] ? v.x[2] + "?f=xs" : ""))}</a>`).join("")}${vars.length > 24 ? `<span>+${vars.length - 24}</span>` : ""}</div>` : ""}
      <section><header><h3>Preis in ${nC} ${nC === 1 ? "Land" : "Ländern"}</h3></header>${priceAxis(p, W, id) || `<p class="nt">Kein Vergleich möglich, diese Artikelnummer gibt es ${de ? "nur in Deutschland" : "gerade nirgends"}.</p>`}</section>
      ${hist ? `<section><header><h3>Preisverlauf</h3></header>${hist}</section>` : ""}
      ${byD.size ? `<section><header><h3>Zuerst gesehen</h3></header><div class="ch">${[...byD].map(([dd, c]) => `<i><b>${c.map(cc2).join(" ")}</b> ${fS(dd)}</i>`).join("")}</div></section>` : p.nw.length ? `<p class="nt">Von IKEA als neu markiert in ${p.nw.map(cc2).join(" ")}.</p>` : ""}
      ${offs.length || past.length ? `<section><header><h3>Fundgrube</h3>${pp.length > 2 ? `<span>bisher ${eur(Math.min(...pp))} bis ${eur(Math.max(...pp))}, ${nf(pp.length)} Angebote</span>` : ""}</header>${offs.length ? `<div class="of">${offG.slice(0, 8).map(({ o, n }) => `<a href="${esc(o.link)}" target="_blank" rel="noopener"><span>${isMine(o.mid) ? "<b>" : ""}${esc(o.market)}${isMine(o.mid) ? "</b>" : ""}${n > 1 ? ` <small>${n} Stück</small>` : ""}</span><span class="k">${esc(o.condition || "")}</span><b>${eur(o.price)}</b><span class="dn">${o.disc ? `−${o.disc} %` : ""}</span></a>`).join("")}</div>${offG.length > 8 ? `<p class="nt"><a href="${esc(href({ r: "fundgrube", q: p.name, s: "preis" }))}">alle ${nf(offs.length)} Angebote ansehen</a></p>` : ""}` : `<p class="nt">Gerade kein Angebot.</p>`}</section>` : ""}
      ${facts.length ? `<section><header><h3>Details</h3></header><dl>${facts.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl></section>` : ""}
      ${conn(`Serie ${esc(p.ser)} in Deutschland`, serDe, all({ ser: p.ser, wo: "de" }))}${conn(`Serie ${esc(p.ser)} nur im Ausland`, serAb, all({ ser: p.ser, wo: "nde" }))}${conn(`Auch von ${esc(des.slice(0, 2).join(", "))}`, desP.sort((m, n) => n.rc - m.rc), all({ des: des[0] || "" }))}${conn("Ähnlich, ähnlicher Preis", sim.slice(0, 24), all({ q: headKey(p.kind) && p.kind.split(/[ ,]/)[0], kat: p.hfb }))}
      <p class="lk">${a?.slug || x?.[4] ? `<a href="${esc(a?.slug && !a.gone ? K_P + a.slug : x?.[4] || p.href)}" target="_blank" rel="noopener">Bei IKEA ${esc(cnD(a?.slug && !a.gone ? "de" : x?.[4] ? x[3] : p.hrefC))} ansehen</a>` : ""}<a href="index.html#/${p.de === "nein" || p.de === "markt" ? "ausland" : "artikel"}?id=${encodeURIComponent(id)}">Bisherige Artikelseite</a></p>`;
  }

  /* ================= Rahmen und Bedienung ================= */
  const NAV = [["start", "Start", "M4 11 12 4l8 7v9h-5v-6H9v6H4z"], ["entdecken", "Entdecken", "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"], ["fundgrube", "Fundgrube", "M4 12V4h8l8 8-8 8zM8 8h.01"], ["merkliste", "Merkliste", "M12 20S4 14.6 4 9.4C4 6.8 5.9 5 8.2 5c1.6 0 3 .9 3.8 2.3C12.800 5.900 14.200 5 15.800 5 18.100 5 20 6.800 20 9.400 20 14.600 12 20 12 20z"], ["mehr", "Mehr", "M5 7h14M5 12h14M5 17h14"]];
  function shell() {
    $("#app").innerHTML = `<header class="top"><a class="logo" href="#/start"><img src="icons/icon.svg" alt="" width="22" height="22">ÖVERBLICK<small>${NEU_VERSION}</small></a><nav>${NAV.map(([k, l, d]) => `<a data-nav="${k}" href="#/${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg><span>${l}</span></a>`).join("")}</nav><form role="search" onsubmit="return false"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></svg><input id="q" type="search" size="1" placeholder="Weltweit suchen" aria-label="Suchen" autocomplete="off"></form><a class="old" href="index.html">bisherige App</a></header><main id="main"><p class="nt">Daten laden …</p></main><div id="scrim" hidden></div><aside id="sheet" aria-label="Produkt" hidden></aside><div id="tip" role="status" hidden></div>`;
  }
  let shown = "", y0 = 0;
  const bare = (h) => h.replace(/([?&])p=[^&]*/, "$1").replace(/[?&]+$/, "").replace("?&", "?");
  function render(force) {
    U = read(); if (!["start", "entdecken", "fundgrube", "merkliste", "mehr"].includes(U.r)) U.r = "start";
    const key = bare(href(U)), route = key.split("?")[0], same = shown.split("?")[0] === route;
    document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === U.r ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    const qi = $("#q"); if (document.activeElement !== qi) qi.value = U.q || "";
    if (force || key !== shown) {
      if (!force) lim = 60; const keep = [...document.querySelectorAll(".fg > div, .row, .mx, .tb")].map((e) => e.scrollLeft), sy = scrollY, side = $(".flt")?.scrollTop;
      try { $("#main").innerHTML = U.r === "start" ? pageStart() : U.r === "mehr" ? pageMehr() : U.r === "merkliste" ? pageMerk() : pageListe(); } catch (e) { console.error(e); $("#main").innerHTML = `<div class="none"><b>Fehler beim Anzeigen:</b> ${esc(e.message)}</div>`; }
      const zm = $("#zmini"); if (zm) { const old = U; U = { r: "entdecken" }; zm.innerHTML = vZeit(zm.clientWidth, true); U = old; }
      if (same) { document.querySelectorAll(".fg > div, .row, .mx, .tb").forEach((e, i) => { e.scrollLeft = keep[i] || 0; }); if ($(".flt") && side) $(".flt").scrollTop = side; scrollTo(0, sy); } else scrollTo(0, 0);
      for (const e of document.querySelectorAll(".fg .o.on")) { const r = e.parentElement; if (r.scrollWidth > r.clientWidth && (e.offsetLeft - r.offsetLeft < r.scrollLeft || e.offsetLeft - r.offsetLeft + e.offsetWidth > r.scrollLeft + r.clientWidth)) r.scrollLeft = e.offsetLeft - r.offsetLeft - 40; }
      shown = key;
    } else for (const a of document.querySelectorAll("#main a[href*='p=']")) { void a; }
    const sh = $("#sheet"), sc = $("#scrim");
    if (U.p) { const was = sh.dataset.id; sh.innerHTML = sheet(U.p); sh.hidden = sc.hidden = false; document.body.classList.add("locked"); if (was !== U.p) sh.scrollTop = 0; sh.dataset.id = U.p; if (!S.repo.archive) loadArchive().then(() => { for (const o of FALL()) linkOffer(o); if (U.p) { const t = sh.scrollTop; sh.innerHTML = sheet(U.p); sh.scrollTop = t; } }).catch(() => {}); }
    else if (!sh.hidden) { sh.hidden = sc.hidden = true; sh.dataset.id = ""; document.body.classList.remove("locked"); }
    document.title = `${NAV.find((n) => n[0] === U.r)[1]} · Överblick Entwurf`;
  }
  const rerender = () => { for (const p of M.P) p.h = null; render(true); };
  const nav = (n) => { location.hash = href(n); };
  const tip = $("#toasts") && ((x, y, h) => { const t = $("#tip"); if (!h) { t.hidden = true; return; } t.innerHTML = h; t.hidden = false; const w = t.offsetWidth; t.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x - w / 2))}px`; t.style.top = `${y - t.offsetHeight - 14 < 8 ? y + 18 : y - t.offsetHeight - 14}px`; });
  function clAt(e) { const s = e.target.closest?.(".cl"); if (!s) return null; const [lw, w, h] = s.dataset.cl.split(",").map(Number), b = s.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top - 22, r = M.lanes[Math.floor(y / h)], i = Math.floor((x - lw) / w * BINS); if (!r || i < 0 || i >= BINS) return null; const j = [i, i - 1, i + 1].find((k) => r.b[k]?.length); if (j == null) return { r, l: [] }; const lo = Math.max(0, j - 1), hi = Math.min(BINS, j + 2); return { r, l: [...new Set(r.b.slice(lo, hi).flat())], lo: lo ? nice(binLo(lo)) : 0, hi: hi === BINS ? "" : nice(binLo(hi)) }; }
  function ztAt(e) { const s = e.target.closest?.(".zt"); if (!s) return null; const [cw, h] = s.dataset.zt.split(",").map(Number), b = s.getBoundingClientRect(), ln = M.zl.lanes[Math.floor((e.clientY - b.top) / h)], i = Math.floor((e.clientX - b.left) / cw), l = ln?.b[i]; return l?.size ? { ln, i, l: [...l] } : null; }
  const names = (l) => l.slice(0, 4).map((p) => esc(`${p.name || p.P?.name || p.title} ${(p.kind || p.P?.kind || "").split(",")[0]}`)).join("<br>") + (l.length > 4 ? `<br>und ${nf(l.length - 4)} weitere` : "");
  document.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; const c = clAt(e), z = c ? null : ztAt(e), t = e.target.closest?.("[data-tip]"); if (c?.l.length) tip(e.clientX, e.clientY, `<b>${esc(c.r.l)}, ${c.lo ? `${nf(c.lo)} bis ` : "bis "}${c.hi ? eur0(c.hi) : "darüber"}: ${nf(c.l.length)}</b><br>${names(c.l)}`); else if (z) tip(e.clientX, e.clientY, `<b>${nf(z.l.length)} ${EVN[z.ln.k]}, ${M.zl.E.wk ? "Woche ab " : ""}${fS(M.zl.E.at(z.i))}</b><br>${names(z.l)}`); else if (t) tip(e.clientX, e.clientY, esc(t.dataset.tip)); else tip(); });
  document.addEventListener("scroll", () => tip(), { passive: true, capture: true });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav],[data-alarm],[data-delrule],[data-more],#scrim,[data-tip]");
    if (b) { const d = b.dataset;
      if (d.fav) { e.preventDefault(); toggleFav(d.fav, d.label); return; }
      if (d.alarm) { addAlarm(d.alarm); return; }
      if (d.delrule) { const r = allRules().find((x) => x.id === d.delrule); if (!r) return; if (!S.rules.some((x) => x.id === r.id)) { toast("Dieser Eintrag stammt aus der Sicherung. Entfernen geht erst, wenn der Hilfsdienst verbunden ist."); return; } if (!confirmTwice(`„${r.alarm?.v || r.name}“ nicht mehr merken?`)) return; S.rules = S.rules.filter((x) => x.id !== r.id); persistRules(true).then(() => rerender()); return; }
      if ("more" in d) { lim += 120; render(true); return; }
      if (b.id === "scrim") { nav(patch({ p: "" })); return; }
      if (d.tip) { const r = b.getBoundingClientRect(); tip(r.left + r.width / 2, r.top, esc(d.tip)); return; } }
    const c = clAt(e); if (c?.l.length) { nav(patch({ [c.r.key]: c.r.k, preis: `${c.lo}-${c.hi}` })); return; }
    const z = ztAt(e); if (z) { const E = M.zl.E, a = E.at(z.i), en = E.wk ? new Date(ms(a) + 6 * 864e5).toISOString().slice(0, 10) : a, on = U.neu === z.ln.k && U.tag?.startsWith(a); nav(patch(on ? { neu: "", tag: "" } : { r: "entdecken", v: "zeit", neu: z.ln.k, tag: E.wk ? `${a}_${en}` : a }, U.r === "start" ? { r: "entdecken" } : U)); }
  });
  document.addEventListener("submit", (e) => { if (e.target.dataset.alarmform !== undefined) { e.preventDefault(); addAlarm(e.target.elements.n.value); } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && U.p) nav(patch({ p: "" })); });
  let qt; document.addEventListener("input", (e) => { if (e.target.id !== "q") return; clearTimeout(qt); const v = e.target.value.trim(); qt = setTimeout(() => { const r = ["start", "mehr"].includes(U.r) ? "entdecken" : U.r, n = r === U.r ? patch({ q: v.length > 1 ? v : "", p: "" }) : patch({ q: v.length > 1 ? v : "" }, { r }); if (r === "entdecken" && v.length < 2 && U.r !== r) return; if (U.q || r === U.r) { history.replaceState(null, "", href(n)); render(); } else nav(n); }, 180); });
  addEventListener("hashchange", () => render());
  let rw = innerWidth, rt; addEventListener("resize", () => { if (Math.abs(innerWidth - rw) < 20) return; clearTimeout(rt); rt = setTimeout(() => { rw = innerWidth; render(true); }, 200); });

  /* ================= Start ================= */
  function login() {
    return new Promise((done) => { const box = $("#login"), f = $("#login-form"), msg = $("#login-msg"), pw = $("#login-pw"); box.hidden = false; $("#app").hidden = true; pw.focus();
      f.onsubmit = async (e) => { e.preventDefault(); msg.textContent = "Prüfe …"; try { const k = await ZC.deriveKeyB64(pw.value); AUTH.key = await ZC.importKey(k); AUTH.pw = pw.value; await loadRepo(); lsSet(LS.key, k); lsSet(LS.pw, pw.value); box.hidden = true; $("#app").hidden = false; done(); } catch (err) { msg.textContent = err instanceof AuthError ? "Passwort stimmt nicht." : `Fehler: ${err.message || err}`; pw.select(); } }; });
  }
  async function init() {
    shell();
    const k = lsGet(LS.key, null); let ok = false;
    if (k) { try { AUTH.key = await ZC.importKey(k); AUTH.pw = lsGet(LS.pw, null); await loadRepo(); ok = true; } catch (e) { if (!(e instanceof AuthError)) throw e; } }
    if (!ok) await login();
    const kat = await loadKatalog(); if (kat.failed) throw new Error("Die Sortimentsdaten konnten nicht geladen werden.");
    await Promise.all([loadColl(), loadRange(), loadFacets(), loadIntl(), loadDetails()]);
    const t = performance.now(); build(); M.ms = Math.round(performance.now() - t); render();
    setInterval(async () => { const m = await getBin("meta.bin").catch(() => null); if (m && m.updated !== S.repo.meta.updated && !$("#fresh")) toast(`<a id="fresh" href="javascript:location.reload()">Neue Daten sind da. Jetzt laden</a>`, 6e5); }, 6e5);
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
  window.NEU = { M, S, pick, read };
  init().catch((e) => { console.error(e); $("#main").innerHTML = `<div class="none"><b>Start fehlgeschlagen:</b> ${esc(e.message || e)}</div>`; });
})();

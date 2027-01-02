// Neubau, Daten: laden, entschlüsseln, zusammenführen, Regeln speichern. Keine Darstellung.
// Quellen und Bedeutung wie in der bisherigen App (docs/app.js): d/ = Fundgrube, k/ = Sortiment und Länder.
import { klartext } from "./worte.js?v=3577439";
import { ZC, LS, lies, merke, fold, tag, tageBis } from "./basis.js?v=3577439";

export class FalschesPasswort extends Error {}
export const D = { meta: null, angebote: [], regeln: [], gruppen: {}, dienst: { ok: false, fehler: "" }, artikel: new Map(), nummern: new Map(), laender: null, bestand: null, merkmale: null, maerkte: new Map(), roh: [], archiv: null, protokoll: undefined, luecken: [], ersterTag: "", besuch: lies(LS.lastVisit, null) };
const zugang = { key: null, pw: null };

/* ---------- Dateien ---------- */
async function datei(pfad, version) {
  const r = await fetch(`${pfad}${version ? `?v=${encodeURIComponent(version)}` : ""}`, { cache: version ? "force-cache" : "no-cache" });
  if (!r.ok) throw new Error(`${r.status} ${pfad}`);
  const roh = await r.arrayBuffer();
  try { return await ZC.openBlob(roh, zugang.key); } catch { throw new FalschesPasswort("Passwort stimmt nicht"); }
}
// Eine fehlende Datei hält die Seite nicht auf, wird aber gemerkt und angezeigt.
const wennDa = (pfad, version, was) => datei(pfad, version).catch((e) => { if (e instanceof FalschesPasswort) throw e; if (was) D.luecken.push(was); return null; });

/* ---------- Anmeldung ---------- */
export async function anmelden(passwort) {
  const k = await ZC.deriveKeyB64(passwort);
  zugang.key = await ZC.importKey(k); zugang.pw = passwort;
  await datei("d/meta.bin");
  merke(LS.key, k); merke(LS.pw, passwort);
}
export async function schonAngemeldet() {
  const k = lies(LS.key, null);
  if (!k) return false;
  zugang.key = await ZC.importKey(k); zugang.pw = lies(LS.pw, null);
  try { await datei("d/meta.bin"); return true; } catch (e) { if (e instanceof FalschesPasswort) return false; throw e; }
}

/* ---------- Märkte ---------- */
export const meine = () => lies(LS.mine, []);
export const meineLaender = () => lies(LS.countries, []).filter((cc) => D.laender?.p[cc]);
export const marktName = (id) => D.maerkte.get(id)?.name || id;
export const standort = () => lies(LS.geo, null);
export function entfernung(id) {
  const g = standort(), m = D.maerkte.get(id);
  if (!g || !m?.lat) return null;
  const r = Math.PI / 180, a = Math.sin((m.lat - g.lat) * r / 2) ** 2 + Math.cos(g.lat * r) * Math.cos(m.lat * r) * Math.sin((m.lng - g.lng) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}
// Märkte, deren Angebote älter als ein Tag sind: IKEA liefert dort gerade nichts
export const veraltet = (ids) => (D.meta?.stores || []).filter((m) => (!ids.length || ids.includes(m.id)) && m.active && m.last_ok && new Date(D.meta.updated) - new Date(m.last_ok) > 864e5);

/* ---------- Sortiment, Länder, Fundgrube ---------- */
// Gegenstück zu katalog/model.py. Preisverlauf (ph) und Ereignisse (log) werden erst beim Zugriff gelesen.
const TEXTE = ["id", "no", "type", "name", "kind", "measure", "slug", "img", "cat", "vfrom", "vto", "tag", "first_seen", "last_seen", "status", "ph", "log", "col", "ctx", "hfb", "pa", "vars", "glob"], WERTE = ["price", "prev", "last", "online", "rating", "rcount", "nvar"];
export function lesenSortiment(d) {
  if (!d) return [];
  const ix = Object.fromEntries(d.f.map((f, i) => [f, i])), T = d.s;
  return d.r.map((r) => {
    const a = {};
    for (const f of TEXTE) a[f] = ix[f] === undefined ? "" : T[r[ix[f]]];
    for (const f of WERTE) a[f] = ix[f] === undefined ? 0 : r[ix[f]];
    a.teile = a.name.split(/\s*\/\s*/).filter(Boolean);
    a.set = a.teile.length > 1;                                    // „STOCKHOLM / TOSSBERG“ ist ein gemeinsames Angebot, keine Serie
    a.serien = [...new Set(a.teile.map((x) => x.replace(/\s*\b(19|20)\d\d\b\s*/, " ").trim()))];
    a.kollektionen = [...new Set(a.teile.filter((x) => /\b(19|20)\d\d\b/.test(x)))];
    a.weg = a.status === "gone"; a.nachgesehen = !a.cat;      // schon hier merken: fehlende Kategorien werden später ergänzt
    a.huelle = a.status === "stub"; a.istSet = a.type === "SPR";
    return a;
  });
}
export const verlauf = (a) => (a._ph ||= a.ph ? JSON.parse(a.ph) : [[a.first_seen, a.price]]);
export const letzteAenderung = (a) => { if (a._ch !== undefined) return a._ch; const p = verlauf(a), n = p.length; return (a._ch = n > 1 ? { am: tag(p[n - 1][0]), von: p[n - 2][1], auf: p[n - 1][1] } : null); };
export const wegSeit = (a) => (a.weg ? (a.nachgesehen && a.log && JSON.parse(a.log).filter((l) => l[1] === "gone").pop()?.[0]) || a.last_seen : null);
// Neu ist nur, was nach dem letzten großen Nachholen (mindestens 500 Artikel an einem Tag) zum ersten Mal auftauchte
function neuheitenBestimmen(liste, basis) {
  const m = new Map(); for (const a of liste) m.set(a.first_seen, (m.get(a.first_seen) || 0) + 1);
  D.ersterTag = [...m.keys()].filter(Boolean).sort()[0] || "";
  const ruhig = [...m].filter(([, n]) => n >= 500).map(([t]) => t).sort().pop() || D.ersterTag;
  for (const a of liste) a.neuAm = !basis || a.first_seen <= ruhig || String(a.log || "").includes("nachgeholt") ? null : tag(a.first_seen);
}
// Kollektionen laut IKEAs Übersicht ergänzen; „STOCKHOLM Dekoration“ gehört zu STOCKHOLM
function kollektionenErgaenzen(d) {
  const kurz = (n) => n.replace(/\s+Kollektion$/i, "").trim(), alle = Object.values(d?.colls || {}), namen = alle.map((c) => kurz(c.name));
  for (const c of alle) {
    const k = kurz(c.name), n = namen.filter((x) => x !== k && k.startsWith(`${x} `)).sort((x, y) => x.length - y.length)[0] || k;
    for (const [id, [, zuletzt]] of Object.entries(c.items || {})) { const a = D.artikel.get(id); if (a && zuletzt === c.last && !a.kollektionen.some((x) => x === n || x.startsWith(`${n} `))) a.kollektionen.push(n); }
  }
}
// Designer, Material, dazu fehlende Kategorien und Farben
export const designerVon = (id) => D.merkmale?.personen.get(id) || [];
/** Alle Schreibweisen, unter denen IKEA diesen Designer nennt */
export const designerRoh = (name) => [...new Set([...(D.merkmale?.personen || [])].filter(([, l]) => l.includes(name)).map(([id]) => D.merkmale.roh.get(id)))];
function merkmaleErgaenzen(d) {
  if (!d) return null;
  const roh = new Map(), material = new Map(), personen = new Map(), des = d.designer || {}, ios = /ikea of sweden/i;
  for (const [n, ids] of Object.entries(des)) for (const id of ids) roh.set(id, n);
  for (const [n, ids] of Object.entries(d.material || {})) for (const id of ids) material.set(id, n);
  const wer = ZC.designerPeople(Object.keys(des).filter((r) => !ios.test(r)), Object.fromEntries(Object.entries(des).map(([r, ids]) => [r, ids.length])));
  for (const [r, ids] of Object.entries(des)) { const p = wer.get(r); if (p) { const n = [...new Set(p.map((x) => x.name))]; for (const id of ids) personen.set(id, n); } }
  for (const [id, c] of Object.entries(d.cat || {})) { const a = D.artikel.get(id); if (a && !a.cat) a.cat = c; }
  for (const [id, c] of Object.entries(d.col || {})) { const a = D.artikel.get(id); if (a && !a.col) a.col = c; }
  const technik = new Map(); for (const [n, ids] of Object.entries(d.technik || {})) for (const id of ids) technik.set(id, [...(technik.get(id) || []), n]);      // steht nur auf der Produktseite
  return { roh, material, personen, technik };
}
// Sortiment je Markt: ein Bit je Artikel (geführt, vorrätig)
const bits = (t) => (t ? Uint8Array.from(atob(t), (c) => c.charCodeAt(0)) : new Uint8Array(0)), an = (b, i) => ((b[i >> 3] >> (i & 7)) & 1) === 1;
function bestandLesen(d) {
  if (!d) return null;
  const n = d.ids.length, zahl = new Uint16Array(n), bekannt = new Uint16Array(n);
  const maerkte = d.stores.filter((m) => d.range[m.id]).map((m) => ({ ...m, fuehrt: bits(d.range[m.id]), hat: bits(d.stock?.[m.id]), n: Math.min(m.n || 0, n) }));
  for (const m of maerkte) for (let i = 0; i < m.n; i++) { bekannt[i]++; if (an(m.fuehrt, i)) zahl[i]++; }
  return { pos: new Map(d.ids.map((x, i) => [x, i])), zahl, bekannt, maerkte, nach: new Map(maerkte.map((m) => [m.id, m])), stand: d.updated };
}
/** In wie vielen deutschen Märkten geführt; null = noch nicht gemessen */
export const inMaerkten = (id) => { const B = D.bestand, i = B?.pos.get(id); return i == null || !B.bekannt[i] ? null : B.zahl[i]; };
const imMarkt = (id, markt, feld) => { const B = D.bestand, m = B?.nach.get(markt), i = B?.pos.get(id); return !m || i == null || i >= m.n || !m[feld].length ? null : an(m[feld], i); };
export const fuehrt = (id, markt) => imMarkt(id, markt, "fuehrt");
export const vorraetig = (id, markt) => imMarkt(id, markt, "hat");

/** Gleicher Name und gleiche Art = eine Ware, überall. „Wandpaneel, maßgefertigt“ und „Wandpaneel maßgefertigt“ sind dasselbe; "" = Art unbekannt */
export const gleicheWare = (name, art) => { const k = fold(klartext(art || "")).replace(/[^\p{L}\p{N}]+/gu, " ").trim(); return k && name ? `${fold(name).trim()}|${k}` : ""; };
// Ein Produkt: IKEAs eigene Variantenliste, dazu alles mit gleichem Namen und gleicher Art
function produkteBilden(liste) {
  const nach = new Map(liste.map((a) => [a.id, a])), eltern = new Map(liste.map((a) => [a.id, a.id]));
  const wurzel = (x) => { while (eltern.get(x) !== x) { eltern.set(x, eltern.get(eltern.get(x))); x = eltern.get(x); } return x; };
  for (const a of liste) {
    const v = (a.vars || "").split(",").filter(Boolean);
    for (const x of v) { const b = nach.get(x) || nach.get(`s${x}`) || nach.get(x.replace(/^s/, "")); if (b) eltern.set(wurzel(b.id), wurzel(a.id)); }
  }
  const gleich = new Map();
  for (const a of liste) { const k = !a.huelle && gleicheWare(a.name, a.kind); if (k) gleich.has(k) ? eltern.set(wurzel(a.id), wurzel(gleich.get(k))) : gleich.set(k, a.id); }
  for (const a of liste) a.produkt = `v:${wurzel(a.id)}`;
  D.gleich = new Map(); for (const a of liste) { const k = !a.huelle && gleicheWare(a.name, a.kind); if (k && (!D.gleich.has(k) || (D.gleich.get(k).weg && !a.weg))) D.gleich.set(k, a); }
}

const ohneMass = (t) => String(t || "").split(",")[0].trim().toLowerCase();
/** IKEAs weltweite Kategorie eines Artikels; "" = von IKEA nicht angegeben */
export function kategorieZu(id) {
  const a = D.artikel.get(id), L = D.laender, i = L?.pos.get(id);
  return a?.hfb || (i != null && L.h ? L.hl[L.h[i]] || "" : "") || L?.x?.[id]?.[6] || D.verlauf?.x?.[id]?.[6] || "";
}
// Angebote ohne Kategorie: gleiche Nummer im Ausland, sonst Produktart oder Serie, wenn mindestens 90 % davon in EINER Kategorie liegen.
export function kategorieLerner(liste, hole = (a) => kategorieZu(a.id)) {
  const M = new Map(), schluessel = (name, art) => [`${name}|${art}`, `a|${art}`, `n|${name}`];
  for (const a of liste) { const h = hole(a); if (h) for (const k of schluessel(a.name, ohneMass(a.kind))) { const m = M.get(k) || M.set(k, new Map()).get(k); m.set(h, (m.get(h) || 0) + 1); } }
  return (name, art, ohne = "") => {
    for (const k of schluessel(name, ohneMass(art))) {
      let summe = 0, best = "", n = 0;
      for (const [h, z0] of M.get(k) || []) { const z = z0 - (h === ohne ? 1 : 0); summe += z; if (z > n) { n = z; best = h; } }
      if (summe >= 3 && n / summe >= 0.9) return best;
    }
    return "";
  };
}

/* Technik, in dieser Reihenfolge: 1. IKEAs Kategoriepfad  2. IKEAs Bereich und Abteilung, wo der Pfad fehlt  3. was Name, Art oder Produktseite ausdrücklich nennen (USB, Bluetooth, Matter, LED, smart) */
export const TECHNIK = ["Elektro", "USB", "Bluetooth", "Matter", "Licht", "Smart"];
const LICHT = "Lighting & Home electronics";
const PFAD_LICHT = /(^| › )(Beleuchtung|Außenleuchten|Weihnachtsbeleuchtung|Schrankbeleuchtung|Badezimmer Beleuchtung|Küchenbeleuchtung|Leuchten für Kinder|Spiegel mit Beleuchtung|Smart Home Beleuchtung)( › |$)/;
const PFAD_STROM = /(^| › )(Heimelektronik|Smart Home|Elektrogeräte|Waschmaschinen & Trockner|Elektrisch verstellbare Sofas)( › |$)/;
const PFAD_ZUBEHOER = /(^| › )(Lampenschirme|Lampenschirme für Leuchtsterne|Elektrogerätezubehör|Filter für Dunstabzugshauben & Abluftrohre)( › |$)/;
function technik(text, kat, bereich, pfad = "", seite = []) {
  const f = [], licht = PFAD_LICHT.test(pfad);
  if (/\busb\b/i.test(text) || seite.includes("USB")) f.push("USB");
  if (/bluetooth|블루투스|ブルートゥース|บลูทูธ|בלוטות|بلوتوث/i.test(text) || seite.includes("Bluetooth")) f.push("Bluetooth");
  if (/\bmatter\b/i.test(text) || seite.includes("Matter")) f.push("Matter");
  if (licht || /\bled\b|mit beleuchtung/i.test(text) || (kat === LICHT && /lamp|light|lighting/i.test(bereich))) f.push("Licht");
  if (/\bsmart|dirigera|zigbee/i.test(`${text} ${bereich}`) || seite.includes("Smart")) f.push("Smart");
  return f.length || kat === LICHT || PFAD_STROM.test(pfad) ? ["Elektro", ...f] : f;
}
/** Kühlen, Kochen, Waschen: IKEA führt diese Geräte unter Küche, nicht unter Elektronik */
const KUECHENGERAET = /^(Hobs|Cooling|Extractor|Ovens|Microwaves|Dishwashers|Laundry appliances)/;      // „Laundry & laundry accessories“ sind Körbe und Bügelbretter
/** Zubehör ohne Strom (Schirme, Filter, Halter) ist keine Technik, auch wenn IKEA es unter Leuchten oder Geräten führt */
const OHNE_STROM = /^(?!.*\+)(Hängeleuchtenschirm|Leuchtenschirm|Schirm für|Schirmring|Gasfilter|Partikelfilter|Kohlefilter|Filter-Set|Verlängerungsstange|Deckenhaken|Kabelhalter|Kabelkanal|Kabelsammler|Kabelbox|Leuchtenhalter|Teelichthalter|Mobiltelefonhalter|Tablet-Halter|Halter für|Sockel für|Wandhalterung|Regalhalterung|Front für|Schranksperre)/;
export const geraet = (id) => KUECHENGERAET.test(D.artikel.get(id)?.pa || D.laender?.x?.[id]?.[7] || D.verlauf?.x?.[id]?.[7] || "");
const technikMerker = new Map();
export function technikVon(id) {
  if (technikMerker.has(id)) return technikMerker.get(id);
  const a = D.artikel.get(id), da = a && !a.huelle, x = D.laender?.x?.[id] || D.verlauf?.x?.[id], pfad = (da ? a.cat : x?.[9]) || "";
  const t0 = technik(da ? `${a.name} ${a.kind} ${a.cat}` : x ? `${x[0]} ${x[1]} ${x[5] || ""}` : "", kategorieZu(id), a?.pa || x?.[7] || "", pfad, D.merkmale?.technik.get(id));
  const art = da ? a.kind : x?.[8] || x?.[1] || "", t = OHNE_STROM.test(art) || PFAD_ZUBEHOER.test(pfad) ? [] : !t0.length && geraet(id) ? ["Elektro"] : t0; technikMerker.set(id, t); return t;
}

// Angebote, die beim allerersten Abruf schon da waren, tragen denselben Zeitstempel und gelten nie als neu
function startbestand(liste) {
  const m = new Map(); let best = null;
  for (const o of liste) m.set(o.first_seen, (m.get(o.first_seen) || 0) + 1);
  for (const [k, n] of m) if (n >= 1000 && n >= liste.length * 0.05 && (!best || k < best)) best = k;
  return best;
}
function angebotBilden(o, basis, lernen) {
  const no = ZC.normArticle(o.article_number || (o.article_numbers || [])[0] || ""), a = D.nummern.get(no) || null;
  const name = a?.name || o.title || "", art = a?.kind || String(o.product_description || "").split(",")[0], start = o.first_seen === basis;
  const kat = (a && kategorieZu(a.id)) || kategorieZu(no) || kategorieZu(`s${no}`) || lernen(name, art);
  return {
    id: o.id, no, a, name, art, kat, markt: o.store_id, seit: start ? "" : o.first_seen || "", alter: start ? null : tageBis(o.first_seen),
    preis: o.price, vorher: o.original_price, rabatt: o.discount_pct != null ? Math.round(o.discount_pct) : null, zustand: o.condition || "", weg: !!a?.weg,
    neuFuerMich: !start && !!D.besuch && o.first_seen > D.besuch, produkt: a?.produkt || D.gleich.get(gleicheWare(name, art))?.produkt || gleicheWare(name, art) || no || o.id,
    technik: a ? technikVon(a.id) : technik(`${o.title || ""} ${o.product_description || ""}`, "", ""), aktiv: o.status === "active", roh: o,
    bis: o.status === "active" ? null : tag(o.gone_at || o.last_seen),
    bild: o.image || (a?.img ? `https://www.ikea.com/de/de/images/products/${a.img}` : ""),
    suche: fold(`${name} ${art} ${o.title || ""} ${o.product_description || ""} ${o.offer_description || ""} ${no} ${ZC.fmtArticle(no)} ${a?.col || ""} ${marktName(o.store_id)} ${a?.cat || ""}`),
  };
}

let bilden = null;                                       // macht aus einem Rohangebot ein Angebot, mit dem Wissen des letzten Ladens
const auspacken = (d) => ZC.unpackOffers(d, Object.fromEntries((D.meta.stores || []).map((m) => [m.id, m])), Object.fromEntries((D.meta.stores || []).map((m) => [m.id, m.last_ok])), D.meta.updated);
export async function ladeAlles() {
  D.luecken = [];
  const [meta, kmeta] = await Promise.all([datei("d/meta.bin"), wennDa("k/meta.bin")]);
  D.meta = meta;
  const regeln = ladeRegeln();                          // braucht nur meta, läuft neben den großen Dateien
  const [cur, items, intl, range, facets, coll, gaps] = await Promise.all([
    datei("d/current.bin", meta.current_version), wennDa("k/items.bin", kmeta?.items_version, "Sortiment"), wennDa("k/intl.bin", null, "andere Länder"), wennDa("k/range.bin", null, "Sortiment der Märkte"),
    wennDa("k/facets.bin", null, "Designer und Material"), wennDa("k/coll.bin"), wennDa("k/gaps.bin")]);
  D.maerkte = new Map([...(range?.stores || []), ...(meta.stores || [])].map((m) => [m.id, { ...(range?.stores || []).find((x) => x.id === m.id), ...m }]));
  const sort = lesenSortiment(items);
  D.artikel = new Map(sort.map((a) => [a.id, a])); D.nummern = new Map(sort.filter((a) => !a.huelle).map((a) => [a.no, a]));
  produkteBilden(sort); neuheitenBestimmen(sort, kmeta?.baseline_until);
  D.laender = intl?.ids ? { ...intl, welt: new Map(Object.entries(intl.gl || {}).map(([g, i]) => [i, g])), pos: new Map(intl.ids.map((x, i) => [x, i])), inPruefung: new Set(Object.keys(gaps?.map || {})) } : null;
  D.bestand = bestandLesen(range); D.merkmale = merkmaleErgaenzen(facets); kollektionenErgaenzen(coll); technikMerker.clear();
  D.roh = auspacken(cur); D.archiv = null; D.protokoll = undefined;
  const basis = startbestand(D.roh), lernen = kategorieLerner(sort);
  bilden = (o) => angebotBilden(o, basis, lernen);
  D.angebote = D.roh.filter((o) => o.status === "active").map(bilden);
  await regeln;
  einzeln.delete("verlauf"); D.verlauf = null;
  D.fassung = (D.fassung || 0) + 1;                      // Merker anderer Module gelten nur für eine Fassung
}
/** Einmal je Datenstand berechnen, danach wiederverwenden */
export const einmal = (f) => { let v, stand; return () => { if (stand !== D.fassung) { v = f(); stand = D.fassung; } return v; }; };
/** Frühere Angebote, dazu die gerade beendeten. Wird nur geladen, wenn eine Seite sie braucht. */
export async function ladeArchiv() {
  if (D.archiv) return D.archiv;
  const da = new Set(D.roh.map((o) => o.id)), teile = await Promise.all((D.meta.archive_months || []).slice().sort().map((m) => wennDa(`d/a-${m}.bin`, D.meta.archive_hash?.[m] || D.meta.updated, `Archiv ${m}`)));
  return (D.archiv = [...D.roh.filter((o) => o.status !== "active"), ...teile.flatMap((d) => (d ? auspacken(d) : [])).filter((o) => !da.has(o.id))].map(bilden));
}
const einzeln = new Map();
const nurEinmal = (k, f) => { if (!einzeln.has(k)) einzeln.set(k, f().then((v) => { if (!v) einzeln.delete(k); return v; })); return einzeln.get(k); };
/** Angaben der Produktseiten (Beschreibung, Maße, Fotos), nur für Artikelseiten */
export const ladeDetails = () => nurEinmal("details", async () => { const d = await wennDa("k/details.bin"); if (!d) return null; const T = d.s; return new Map(d.r.map((r) => [r[0], Object.fromEntries(d.f.slice(1).map((f, i) => [f, T[r[i + 1]]]))])); });
/** Zu- und Abgänge, frühere Preise und nicht mehr geführte Artikel aller Länder; nur für Time Machine, Suche und Artikelseiten */
export const ladeVerlauf = () => (D.verlauf ? Promise.resolve(D.verlauf) : nurEinmal("verlauf", async () => { const d = await wennDa("k/verlauf.bin"); if (d) { D.verlauf = d; technikMerker.clear(); D.fassung++; } return d; }));
/** Vollständiges Sortiment eines anderen Landes */
export const ladeLand = (cc) => nurEinmal(`land-${cc}`, async () => { const d = await wennDa(`k/intl-${cc}.bin`); return d ? lesenSortiment(d) : null; });
// true, wenn es seit dem letzten Laden einen neuen Stand gibt
export const gibtNeues = async () => { const m = await datei("d/meta.bin").catch(() => null); return !!m && m.updated !== D.meta?.updated; };

/* ---------- Regeln: Herzen, Suchen, Alarme (über den Hilfsdienst) ---------- */
const adresse = () => { const u = (D.meta?.worker || lies(LS.workerUrl, "") || "").trim().replace(/\/+$/, ""); return u ? (/^https?:\/\//i.test(u) ? u : `https://${u}`) : null; };
async function dienst(methode, inhalt, loeschen = false, pfad = "watchlist") {
  const r = await fetch(`${adresse()}/api/${pfad}`, { method: methode, headers: { "x-key": zugang.pw, "content-type": "application/json", ...(loeschen ? { "x-confirm-delete": "2" } : {}) }, body: inhalt ? JSON.stringify(inhalt) : undefined });
  if (!r.ok) throw new Error(r.status === 401 ? "Der Hilfsdienst lehnt das Passwort ab (Fehler 401)." : `Der Hilfsdienst antwortet nicht (Fehler ${r.status}).`);
  return r.json();
}
async function ladeRegeln() {
  try {
    if (!adresse() || !zugang.pw) throw new Error("Der Hilfsdienst ist nicht eingerichtet.");
    const w = await dienst("GET");
    D.regeln = w.rules || []; D.gruppen = w.groups || {}; D.dienst = { ok: true, fehler: "" };
  } catch (e) {
    const s = await wennDa("d/watchlist.bin");          // letzter gesicherter Stand, nur zum Ansehen
    D.regeln = s?.rules || []; D.dienst = { ok: false, fehler: e instanceof TypeError ? "Der Hilfsdienst ist nicht erreichbar." : e.message };
  }
}
// Speichern ohne Verlust: neuesten Stand holen und mit dem eigenen vereinen. Der Hilfsdienst kann bis zu einer Minute lang
// noch die alte Liste liefern, deshalb gilt für alles, was hier geändert oder entfernt wurde, der eigene Stand.
const kennung = (r) => r.id || ZC.ruleKey(r), geaendert = new Set(), entfernt = new Set();
export function vereinen(server, eigene, hierGeaendert, hierEntfernt) {
  const m = new Map(server.filter((r) => !hierEntfernt.has(kennung(r))).map((r) => [kennung(r), r]));
  for (const r of eigene) if (!hierEntfernt.has(kennung(r)) && (!m.has(kennung(r)) || hierGeaendert.has(kennung(r)))) m.set(kennung(r), r);
  return [...m.values()];
}
let schlange = Promise.resolve();                       // immer nur ein Speichervorgang zur selben Zeit
export function speichereRegeln({ dazu = [], weg = [] }) {
  const lauf = schlange.then(async () => {
    if (!D.dienst.ok) throw new Error(`${D.dienst.fehler} Es wurde nichts geändert.`);
    const w = await dienst("GET"), g = new Set([...geaendert, ...dazu.map(kennung)]), e = new Set([...entfernt, ...weg.map(kennung)]);
    const eigene = [...D.regeln.filter((r) => !dazu.some((x) => kennung(x) === kennung(r))), ...dazu];
    const neu = vereinen(w.rules || [], eigene, g, e);
    await dienst("PUT", { rules: neu, groups: { ...D.gruppen, ...w.groups } }, weg.length > 0);
    D.regeln = neu; for (const r of dazu) geaendert.add(kennung(r)); for (const r of weg) entfernt.add(kennung(r));
  });
  schlange = lauf.catch(() => {});
  return lauf;
}
/** Frühere Stände der Merkliste; jede Änderung bleibt beim Hilfsdienst erhalten */
export const fruehereStaende = () => dienst("GET", null, false, "history");
export const frueherenStand = async (id) => (await dienst("GET", null, false, `history?id=${encodeURIComponent(id)}`)).rules || null;
export const neueId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
export const istHerz = (r) => (r.article_numbers || []).length === 1 && !(r.keywords || []).length && !(r.stores || []).length && !r.ui;
export const herzRegeln = (no) => D.regeln.filter((r) => istHerz(r) && ZC.normArticle(r.article_numbers[0]) === no);
export const herzen = () => new Set(D.regeln.filter(istHerz).map((r) => ZC.normArticle(r.article_numbers[0])));

/* ---------- Glocke ---------- */
export async function ladeProtokoll() { if (D.protokoll === undefined) D.protokoll = await wennDa("d/state.bin", D.meta?.updated); return D.protokoll; }
/** Gesendetes und, solange Telegram aus ist, auch Wartendes; ohne Zeit (vor 2.109 vorgemerkt) gilt es als gelesen */
export const gemeldet = () => [...(D.protokoll?.sent || []), ...(D.protokoll?.outbox || []).map((m) => ({ ...m, wartet: true }))];
export const neueNachrichten = () => { const seit = lies(LS.notes, null); return seit ? gemeldet().filter((m) => m.ts > seit).length : 0; };
/** Wer Treffer meldet: steht so in allen Hinweisen */
export const melder = () => (D.meta?.telegram === false ? "Die App" : "Telegram");
/** Offene Befunde der Prüfungen und fehlgeschlagene Läufe; fehlt die Datei, ist noch nichts gemeldet */
export async function ladeBefunde() { D.befunde = await wennDa("d/befunde.bin"); return D.befunde; }
export const offeneBefunde = () => (D.befunde?.liste || []).filter((e) => !e.bis);

/* ---------- Gesicherte Fotos, falls IKEA ein Bild nicht mehr liefert ---------- */
let fotoVerzeichnis; const fotoPakete = new Map();
export async function gesichertesFoto(url) {
  const anfang = "https://www.ikea.com/de/de/images/products/";
  if (!url.startsWith(anfang)) return null;
  const k = url.slice(anfang.length).split("?")[0];
  fotoVerzeichnis ??= wennDa("k/img-index.bin");
  const treffer = (await fotoVerzeichnis)?.[k]; if (!treffer) return null;
  if (!fotoPakete.has(treffer[0])) fotoPakete.set(treffer[0], wennDa(`k/img-${treffer[0]}.bin`));
  const p = await fotoPakete.get(treffer[0]), b = p?.[`${k}@l`] || p?.[k];
  return b ? `data:image/webp;base64,${b}` : null;
}

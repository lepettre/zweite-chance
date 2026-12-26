// Neubau, Daten: laden, entschlüsseln, zusammenführen, Regeln speichern. Keine Darstellung.
// Quellen und Bedeutung wie in der bisherigen App (docs/app.js): d/ = Fundgrube, k/ = Sortiment und Länder.
import { ZC, LS, lies, merke, fold, tag, tageBis } from "./basis.js";

export class FalschesPasswort extends Error {}
export const D = { meta: null, angebote: [], regeln: [], gruppen: {}, dienst: { ok: false, fehler: "" }, artikel: new Map(), nummern: new Map(), laender: null, maerkte: new Map(), protokoll: null, luecken: [], besuch: lies(LS.lastVisit, null) };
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
// Gegenstück zu katalog/model.py: nur die Felder, die der Neubau bisher braucht
function lesenSortiment(d) {
  if (!d) return [];
  const ix = Object.fromEntries(d.f.map((f, i) => [f, i])), T = d.s, t = (r, f) => (ix[f] === undefined ? "" : T[r[ix[f]]]);
  return d.r.map((r) => ({ id: t(r, "id"), no: t(r, "no"), name: t(r, "name"), kind: t(r, "kind"), measure: t(r, "measure"), img: t(r, "img"), cat: t(r, "cat"), status: t(r, "status"), last_seen: t(r, "last_seen"), hfb: t(r, "hfb"), pa: t(r, "pa"), col: t(r, "col"), vars: t(r, "vars"), type: t(r, "type") }));
}
// Farben und Größen desselben Produkts: IKEAs eigene Variantenliste, sonst gleicher Name, gleiche Art, gleiches Maß
function produkteBilden(liste) {
  const nach = new Map(liste.map((a) => [a.id, a])), eltern = new Map(liste.map((a) => [a.id, a.id]));
  const wurzel = (x) => { while (eltern.get(x) !== x) { eltern.set(x, eltern.get(eltern.get(x))); x = eltern.get(x); } return x; };
  const stand = liste.reduce((m, a) => (a.last_seen > m ? a.last_seen : m), ""), hatVarianten = liste.some((a) => a.vars);
  for (const a of liste) {
    const v = (a.vars || "").split(",").filter(Boolean);
    a.sicher = v.length > 0 || (hatVarianten && a.last_seen === stand);
    for (const x of v) { const b = nach.get(x) || nach.get(`s${x}`) || nach.get(x.replace(/^s/, "")); if (b) eltern.set(wurzel(b.id), wurzel(a.id)); }
  }
  for (const a of liste) a.produkt = a.sicher ? `v:${wurzel(a.id)}` : `f:${a.name}|${a.kind}|${a.measure}`;
}

const ohneMass = (t) => String(t || "").split(",")[0].trim().toLowerCase();
// IKEAs weltweite Kategorie eines Artikels; "" = von IKEA nicht angegeben
function kategorieZu(id) {
  const a = D.artikel.get(id), L = D.laender, i = L?.pos.get(id);
  return a?.hfb || (i != null && L.h ? L.hl[L.h[i]] || "" : "") || L?.x?.[id]?.[6] || "";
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

const TECHNIK = [["USB", /\busb\b/i], ["Bluetooth", /bluetooth/i], ["Matter", /\bmatter\b/i], ["Licht", /\bled\b/i], ["Smart", /\bsmart|dirigera|zigbee/i]];
function technik(text, kategorie, art) {
  const f = TECHNIK.filter(([k, r]) => r.test(k === "Smart" ? `${text} ${art}` : text)).map((x) => x[0]), licht = kategorie === "Lighting & Home electronics";
  if (licht && /lamp|light/i.test(art) && !f.includes("Licht")) f.push("Licht");
  return f.length || licht ? ["Elektro", ...f] : f;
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
    preis: o.price, vorher: o.original_price, rabatt: o.discount_pct != null ? Math.round(o.discount_pct) : null, zustand: o.condition || "", weg: a?.status === "gone",
    neuFuerMich: !start && !!D.besuch && o.first_seen > D.besuch, produkt: a?.produkt || no || o.id,
    technik: technik(a ? `${a.name} ${a.kind} ${a.cat}` : `${o.title || ""} ${o.product_description || ""}`, a ? kat : "", a?.pa || ""),
    bild: o.image || (a?.img ? `https://www.ikea.com/de/de/images/products/${a.img}` : ""),
    suche: fold(`${name} ${art} ${o.title || ""} ${o.product_description || ""} ${o.offer_description || ""} ${no} ${ZC.fmtArticle(no)} ${a?.col || ""} ${marktName(o.store_id)} ${a?.cat || ""}`),
  };
}

let rohAngebote = [];
export async function ladeAlles() {
  D.luecken = [];
  const [meta, kmeta] = await Promise.all([datei("d/meta.bin"), wennDa("k/meta.bin")]);
  D.meta = meta;
  const regeln = ladeRegeln();                          // braucht nur meta, läuft neben den großen Dateien
  const [cur, items, intl, range] = await Promise.all([
    datei("d/current.bin", meta.current_version), wennDa("k/items.bin", kmeta?.items_version, "Sortiment"), wennDa("k/intl.bin", null, "andere Länder"), wennDa("k/range.bin", null, "Marktstandorte")]);
  D.maerkte = new Map([...(range?.stores || []), ...(meta.stores || [])].map((m) => [m.id, m]));
  for (const m of range?.stores || []) { const z = D.maerkte.get(m.id); if (z !== m) { z.lat ??= m.lat; z.lng ??= m.lng; } }
  const sort = lesenSortiment(items);
  produkteBilden(sort);
  D.artikel = new Map(sort.map((a) => [a.id, a])); D.nummern = new Map(sort.filter((a) => a.status !== "stub").map((a) => [a.no, a]));
  D.laender = intl?.ids ? { ...intl, pos: new Map(intl.ids.map((x, i) => [x, i])) } : null;
  const namen = Object.fromEntries((meta.stores || []).map((m) => [m.id, m])), ok = Object.fromEntries((meta.stores || []).map((m) => [m.id, m.last_ok]));
  rohAngebote = ZC.unpackOffers(cur, namen, ok, meta.updated);
  const basis = startbestand(rohAngebote), lernen = kategorieLerner(sort);
  D.angebote = rohAngebote.filter((o) => o.status === "active").map((o) => angebotBilden(o, basis, lernen));
  await regeln;
}
// true, wenn es seit dem letzten Laden einen neuen Stand gibt
export const gibtNeues = async () => { const m = await datei("d/meta.bin").catch(() => null); return !!m && m.updated !== D.meta?.updated; };

/* ---------- Regeln: Herzen, Suchen, Alarme (über den Hilfsdienst) ---------- */
const adresse = () => { const u = (D.meta?.worker || lies(LS.workerUrl, "") || "").trim().replace(/\/+$/, ""); return u ? (/^https?:\/\//i.test(u) ? u : `https://${u}`) : null; };
async function dienst(methode, inhalt, loeschen = false) {
  const r = await fetch(`${adresse()}/api/watchlist`, { method: methode, headers: { "x-key": zugang.pw, "content-type": "application/json", ...(loeschen ? { "x-confirm-delete": "2" } : {}) }, body: inhalt ? JSON.stringify(inhalt) : undefined });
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
export const neueId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
const istHerz = (r) => (r.article_numbers || []).length === 1 && !(r.keywords || []).length && !(r.stores || []).length && !r.ui;
export const herzRegeln = (no) => D.regeln.filter((r) => istHerz(r) && ZC.normArticle(r.article_numbers[0]) === no);
export const herzen = () => new Set(D.regeln.filter(istHerz).map((r) => ZC.normArticle(r.article_numbers[0])));

/* ---------- Glocke ---------- */
export async function ladeProtokoll() { D.protokoll ??= await wennDa("d/state.bin", D.meta?.updated); return D.protokoll; }
export const neueNachrichten = () => { const seit = lies(LS.notes, null); return seit ? (D.protokoll?.sent || []).filter((m) => m.ts > seit).length : 0; };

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

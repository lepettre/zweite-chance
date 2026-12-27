// Neubau, Einordnung: Was ist das für ein Artikel, wo gibt es ihn, was kostet er? Nur hier wird entschieden, was „nicht in Deutschland“ heißt.
// Regeln wie in der bisherigen App (clsOf, twinDe, fProds, abroad); tests/abgleich.js vergleicht beide Artikel für Artikel.
import { fold, ZC, HEUTE } from "./basis.js";
import { D, einmal, kategorieZu, technikVon, inMaerkten, letzteAenderung } from "./daten.js";

export const KATEGORIE = { "Bedroom furniture": "Schlafzimmermöbel", "Kitchen & appliances": "Küche & Elektrogeräte", "Living room seating": "Wohnzimmer-Sitzmöbel", "Decoration": "Dekoration", "Living room storage": "Wohnzimmer-Aufbewahrung", "Children's IKEA": "Kinder-IKEA", "Home organisation": "Ordnung & Aufbewahrung", "Lighting & Home electronics": "Beleuchtung & Heimelektronik", "Eating": "Essen", "Cooking": "Kochen", "Workspaces": "Arbeitsplätze", "Outdoor": "Outdoor", "Bed and bath textiles": "Bett- und Badtextilien", "Dining": "Esszimmer", "Bathroom": "Bad", "Home textiles": "Heimtextilien", "Beds & Mattresses": "Betten & Matratzen", "Rugs": "Teppiche", "Consumer packaged food goods": "Lebensmittel", "Other business opportunities": "Sonstiges" };
export const kategorieName = (k) => KATEGORIE[k] || k || "Ohne Kategorie";
const LN = new Intl.DisplayNames(["de"], { type: "region" });
export const land = (cc) => LN.of(cc.toUpperCase());
export const flagge = (cc) => String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
export const EUROPA = new Set("dk se fi no ee lv lt nl be fr ie gb at ch it es pt pl cz sk hu ro hr si rs".split(" "));
export const vor = (tage) => new Date(Date.parse(`${HEUTE}T12:00:00Z`) - tage * 864e5).toISOString().slice(0, 10);

/* ---------- Preise ---------- */
export const inEuro = (c, v) => { if (v == null) return null; if (c.cur === "EUR") return v; const k = D.laender?.rates?.[c.cur]; return k ? v / k : null; };
export const inLandeswaehrung = (c, v) => new Intl.NumberFormat("de-DE", { style: "currency", currency: c.cur || "EUR", maximumFractionDigits: v >= 1000 ? 0 : 2 }).format(v);
// Mehr als doppelt oder weniger als halb so teuer ist fast immer ein Fehler der Quelle (Stück- statt Packungspreis): nicht vergleichen
export const vergleichbar = (e, p) => e != null && e >= 0.05 && p > 0 && e / p >= 0.5 && e / p <= 2;
/** Alle Länder, die den Artikel führen: [{ c, cc, v (Landeswährung), e (Euro oder null) }] */
export function laenderVon(id) {
  const L = D.laender, i = L?.pos.get(id); if (i == null) return [];
  return L.countries.filter((c) => L.p[c.cc]?.[i] != null).map((c) => { const v = L.p[c.cc][i], e = inEuro(c, v); return { c, cc: c.cc, v, e: e != null && e >= 0.05 ? e : null }; });
}

/** Länder, die den Artikel geführt haben und heute nicht mehr: [{ c, cc, am (zuletzt gesehen), e }], jüngste zuerst */
export const frueherIn = (id) => (D.laender?.countries || []).filter((c) => D.verlauf?.fr?.[c.cc]?.[id]).map((c) => { const [am, v] = D.verlauf.fr[c.cc][id]; return { c, cc: c.cc, am, v, e: inEuro(c, v) }; }).sort((a, b) => b.am.localeCompare(a.am));
/** IKEAs Seite des Artikels in einem Land; in Asien, Australien und Amerika gelten dort eigene Nummern */
export const beiIkea = (id, cc) => (cc === "de" ? `https://www.ikea.com/de/de/p/-${id}/` : `https://www.ikea.com/${cc}/${D.laender?.countries.find((c) => c.cc === cc)?.lang || "en"}/p/-${D.verlauf?.lo?.[cc]?.[id] || id}/`);

/** Art auf Deutsch: gelernt, aus Österreich oder der Schweiz, sonst IKEAs deutsche Kategorie; nur zur Not in der Landessprache */
export const artIn = (x) => (!x ? "" : x[8] || (["at", "ch"].includes(x[3]) ? x[1] : "") || (x[9] || "").split(" › ").pop() || lateinisch(x[1]));

/* ---------- „Nicht in Deutschland“ ---------- */
export const lateinisch = (n) => (n || "").replace(/[^\u0000-\u024F\u1E00-\u1EFF]+/g, " ").replace(/\s{2,}/g, " ").trim();
const nameK = (n) => fold(lateinisch((n || "").replace(/\s*\b(19|20)\d\d\b/, "").trim()));
const artK = (k) => fold(k || "").replace(/[^a-zäöüß]+/g, " ").trim().split(" ")[0] || "";     // Grundwort: „Wandleuchte für Festinstallation“ -> wandleuchte
const inDe = (a) => !!a && !a.huelle && !a.weg;
const deutsch = einmal(() => {
  const namen = new Set(), bereich = new Set(), genau = new Map();
  for (const a of D.artikel.values()) if (inDe(a)) for (const s of a.serien) { const n = fold(s); namen.add(n); if (a.pa) { bereich.add(`${n}|${a.pa}`); const k = `${n}|${a.pa}|${artK(a.kind)}`; if (!genau.has(k)) genau.set(k, a); } }
  return { namen, bereich, genau, mitBereich: Object.values(D.laender?.x || {}).some((x) => x[7]) };
});
const serienImAusland = einmal(() => { const m = new Map(); for (const [id, x] of Object.entries(D.laender?.x || {})) if (id[0] !== "s") { const k = nameK(x[0]); m.set(k, (m.get(k) || 0) + 1); } return m; });
/** Dasselbe Produkt gibt es in Deutschland unter anderer Nummer: gleicher Name, gleicher Produktbereich, gleiche Art */
export function zwilling(id) {
  if (D.laender?.sd?.[id]) return true;                  // IKEA selbst führt ihn als Farbe oder Größe eines deutschen Artikels
  const x = D.laender?.x?.[id], n = nameK(x?.[0]), De = deutsch(); if (!n) return false;
  if (!De.mitBereich) return De.namen.has(n);
  if (!x[7]) return false;
  if (x[8]) return De.genau.has(`${n}|${x[7]}|${artK(x[8])}`);
  if (["at", "ch"].includes(x[3])) return De.genau.has(`${n}|${x[7]}|${artK(x[1])}`);
  const L = D.laender, i = L.pos.get(id);
  return i != null && (L.p.at?.[i] != null || L.p.ch?.[i] != null) && De.bereich.has(`${n}|${x[7]}`);
}
export const zwillingArtikel = (id) => { const g = D.artikel.get(D.laender?.sd?.[id]); if (inDe(g)) return g; const x = D.laender?.x?.[id]; return x?.[7] ? deutsch().genau.get(`${nameK(x[0])}|${x[7]}|${artK(x[8] || x[1])}`) || null : null; };
const GERAET = /appliance|oven|hob|refrigerat|freez|dishwash|extractor|microwave|power|charg|sound/i;
/** Gleicher Name und gleicher Produktbereich gibt es in Deutschland: bei Technik fast immer nur anderer Stecker oder andere Spannung */
export const hierVerwandt = (id) => { const x = D.laender?.x?.[id]; return !!x?.[7] && deutsch().bereich.has(`${nameK(x[0])}|${x[7]}`); };
export { geraet } from "./daten.js";
export const KLASSEN = [["serie", "neue Serie"], ["einzel", "neues Einzelprodukt"], ["artikel", "neuer Artikel, Serie in DE"], ["farbe", "neue Farbe oder Größe"], ["ausfuehrung", "andere Ausführung, in DE erhältlich"]];
export const RANG = Object.fromEntries(KLASSEN.map(([k], i) => [k, i]));
/** Einordnung eines Artikels, den es unter dieser Nummer in Deutschland nicht gibt */
export function klasse(id) {
  const x = D.laender?.x?.[id]; if (!x) return "artikel";
  if (zwilling(id)) return technikVon(id).length || GERAET.test(x[7] || "") ? "ausfuehrung" : "farbe";     // bei Geräten: anderer Stecker, andere Spannung
  const n = nameK(x[0]);
  return deutsch().namen.has(n) ? "artikel" : (serienImAusland().get(n) || 0) > 1 ? "serie" : "einzel";
}
/** Gleicher Name und Produktbereich = ein Produkt. Nur was es weder online noch in deutschen Märkten gibt. */
export const auslandAlle = einmal(() => {
  const L = D.laender, m = new Map(); if (!L) return [];
  L.ids.forEach((id, i) => {
    const x = L.x[id]; if (id[0] === "s" || !x || inDe(D.artikel.get(id)) || L.inPruefung.has(id)) return;
    const n = nameK(x[0]); if (!n) return;
    const kl = klasse(id), k = `${n}|${x[7] || x[1] || ""}${kl === "ausfuehrung" || kl === "farbe" ? `|${kl}` : ""}`;
    const p = m.get(k) || m.set(k, { k, id, ids: [], laender: new Set(), euro: [], maerkte: 0, ungeprueft: 0, klasse: kl, kat: kategorieZu(id), x }).get(k);
    p.ids.push(id); const z = inMaerkten(id); if (z) p.maerkte += z; else if (z == null) p.ungeprueft++;
    for (const l of laenderVon(id)) { p.laender.add(l.cc); if (l.e != null) p.euro.push(l.e); }
  });
  return [...m.values()].map((p) => {
    const L = D.laender, neu = p.ids.flatMap((id) => [...Object.entries(L.nw?.[id] || {}), ...Object.entries(L.fs?.[id] || {}).filter(([, d]) => d >= vor(30))]);
    return { ...p, laender: [...p.laender], technik: [...new Set(p.ids.flatMap(technikVon))], neuAm: neu.map((x) => x[1] || "").sort().pop() || (neu.length ? "0" : ""), neuIn: [...new Set(neu.map((x) => x[0]))] };
  });
});

/** Produkt im Ausland zu einer Nummer */
export const auslandNach = einmal(() => new Map(auslandAlle().flatMap((p) => p.ids.map((id) => [id, p]))));
/** Nur im Ausland: was in deutschen Märkten steht, gehört nicht dazu */
export const auslandsprodukte = einmal(() => auslandAlle().filter((p) => !p.maerkte));
export const suchtextAusland = (p) => (p._s ||= fold(p.ids.map((id) => { const x = D.laender.x[id] || []; return `${x[0] || ""} ${x[1] || ""} ${x[8] || ""} ${x[9] || ""} ${x[5] || ""} ${x[7] || ""} ${id} ${ZC.fmtArticle(id.replace(/^s/, ""))}`; }).join(" ")));

/* ---------- Anzeige ---------- */
export const bildVon = (a) => (a?.img ? `https://www.ikea.com/de/de/images/products/${a.img}` : "");
export const veraendert = (a) => { const c = letzteAenderung(a); return c && c.von ? Math.round((c.auf / c.von - 1) * 100) : 0; };
export const prozent = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v)} %`;
export const befristet = (a) => a.tag === "TIME_RESTRICTED_OFFER" || (!!a.vto && a.vto <= vor(-90));
/** Was zu einer Nummer bekannt ist, egal ob in Deutschland oder nur anderswo */
export function ware(no) {
  const a = D.nummern.get(no) || null, L = D.laender, V = D.verlauf, id = a ? a.id : L?.pos.has(no) || V?.x?.[no] ? no : `s${no}`, x = L?.x?.[id] || V?.x?.[id] || null, l = laenderVon(id), e = l.map((y) => y.e).filter((y) => y != null);
  const maerkte = inMaerkten(id), art = !a && L?.pos.has(id) ? klasse(id) : "";
  const stand = (a && !a.weg) || maerkte || art === "ausfuehrung" ? "de" : l.length ? "ausland" : "weg", fs = Object.values(L?.fs?.[id] || {});
  return { no, id, a, x, laender: l, frueher: frueherIn(id), maerkte, klasse: art, stand, name: a?.name || lateinisch(x?.[0]) || "", art: a?.kind || artIn(x), bild: bildVon(a) || x?.[2] || "", kat: kategorieZu(id), technik: technikVon(id),
    neu: (a?.neuAm && a.neuAm >= vor(30)) || fs.some((d) => d >= vor(30)) || !!L?.nw?.[id], preis: a && !a.weg ? a.price : e.length ? Math.min(...e) : a ? a.price : null, ab: !(a && !a.weg) && e.length > 1, euro: e };
}
/** Suchtext eines deutschen Artikels */
export const suchtext = (a) => (a._s ||= fold(`${a.name} ${a.kind} ${a.no} ${ZC.fmtArticle(a.no)} ${a.col} ${a.cat}`));
export const angebotsNach = einmal(() => { const m = new Map(); for (const o of D.angebote) (m.get(o.no) || m.set(o.no, []).get(o.no)).push(o); return m; });

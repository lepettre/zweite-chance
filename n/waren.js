// Neubau, Einordnung: Was ist das für ein Artikel, wo gibt es ihn, was kostet er? Nur hier wird entschieden, was „nicht in Deutschland“ heißt.
// Zusammen gehört nur, was IKEA selbst verbindet; tests/zuordnung.py vergleicht Stichproben mit IKEAs Seiten.
import { fold, ZC, HEUTE } from "./basis.js?v=3577439";
import { D, einmal, kategorieZu, technikVon, inMaerkten, letzteAenderung, gleicheWare } from "./daten.js?v=3577439";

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
/** Alle Länder, die den Artikel führen, auch unter IKEAs weltweiter Nummer, wenn sie von der deutschen abweicht: [{ c, cc, v (Landeswährung), e (Euro oder null) }] */
export function laenderVon(id) {
  const L = D.laender, i = L?.pos.get(id), j = L?.pos.get(L.welt.get(id)), preis = (c) => L.p[c.cc]?.[i] ?? L.p[c.cc]?.[j]; if (i == null && j == null) return [];
  return L.countries.filter((c) => preis(c) != null).map((c) => { const v = preis(c), e = inEuro(c, v); return { c, cc: c.cc, v, e: e != null && e >= 0.05 ? e : null }; });
}

/** Länder, die den Artikel geführt haben und heute nicht mehr: [{ c, cc, am (zuletzt gesehen), e }], jüngste zuerst */
const dort = (id, cc) => D.verlauf?.fr?.[cc]?.[id] || D.verlauf?.fr?.[cc]?.[D.laender?.welt.get(id)];
export const frueherIn = (id) => (D.laender?.countries || []).filter((c) => dort(id, c.cc)).map((c) => { const [am, v] = dort(id, c.cc); return { c, cc: c.cc, am, v, e: inEuro(c, v) }; }).sort((a, b) => b.am.localeCompare(a.am));
/** IKEAs Seite des Artikels in einem Land; in Asien, Australien und Amerika gelten dort eigene Nummern */
export const beiIkea = (id, cc) => (cc === "de" ? `https://www.ikea.com/de/de/p/-${id}/` : `https://www.ikea.com/${cc}/${D.laender?.countries.find((c) => c.cc === cc)?.lang || "en"}/p/-${D.verlauf?.lo?.[cc]?.[id] || D.verlauf?.lo?.[cc]?.[D.laender?.welt.get(id)] || D.laender?.welt.get(id) || id}/`);

/** Art auf Deutsch: gelernt, aus Österreich oder der Schweiz, sonst IKEAs deutsche Kategorie; nur zur Not in der Landessprache */
export const artIn = (x) => (!x ? "" : x[8] || (["at", "ch"].includes(x[3]) ? x[1] : "") || (x[9] || "").split(" › ").pop() || lateinisch(x[1]));

/* ---------- „Nicht in Deutschland“ ---------- */
export const lateinisch = (n) => (n || "").replace(/[^\u0000-\u024F\u1E00-\u1EFF]+/g, " ").replace(/\s{2,}/g, " ").trim();
const nameK = (n) => fold(lateinisch((n || "").replace(/\s*\b(19|20)\d\d\b/, "").trim()));
const artK = (k) => fold(k || "").replace(/[^a-zäöüß]+/g, " ").trim().split(" ")[0] || "";     // Grundwort: „Wandleuchte für Festinstallation“ -> wandleuchte
const inDe = (a) => !!a && !a.huelle && !a.weg;
const deutsch = einmal(() => {
  const namen = new Set(), bereich = new Map(), genau = new Map();
  for (const a of D.artikel.values()) if (inDe(a)) for (const s of a.serien) { const n = fold(s); namen.add(n); if (a.pa) { if (!bereich.has(`${n}|${a.pa}`)) bereich.set(`${n}|${a.pa}`, a); const k = `${n}|${a.pa}|${artK(a.kind)}`; if (!genau.has(k)) genau.set(k, a); } }
  return { namen, bereich, genau };
});
/** Deutscher Artikel mit gleichem Namen und gleicher Art. Geht vor IKEAs Variantenliste: Die wirft Verwandtes zusammen, etwa Bettwäsche-Sets mit zwei und drei Teilen */
const genau = (id) => { const x = D.laender?.x?.[id] || D.verlauf?.x?.[id]; return (x && D.gleich?.get(gleicheWare(lateinisch(x[0]), artIn(x)))) || null; };
/** Deutscher Artikel desselben Produkts, auch wenn er hier schon ausgelistet ist */
export const hierGleich = (id) => { const a = [D.laender?.sd?.[id], D.laender?.wd?.[id], D.verlauf?.wd?.[id]].map((i) => D.artikel.get(i)).find((q) => q && !q.huelle), b = genau(id); return inDe(b) ? b : inDe(a) ? a : b || a || null; };
/** Online ausgelistet, aber unter deutscher Nummer noch in Märkten: { a, n } oder null */
const restNach = einmal(() => { const m = new Map(); for (const a of D.artikel.values()) if (!a.huelle && a.weg) { const n = inMaerkten(a.id) || 0; if (n && !(m.get(a.produkt)?.n >= n)) m.set(a.produkt, { a, n }); } return m; });
export const nochImMarkt = (id) => restNach().get(hierGleich(id)?.produkt) || null;
/** Artikelnummern desselben Produkts im Ausland: IKEAs Variantenliste, dasselbe Produktfoto (katalog/laender.py) oder gleicher Name und gleiche Art */
const gruppen = einmal(() => {
  const up = new Map(), w = (k) => { if (!up.has(k)) up.set(k, k); while (up.get(k) !== k) k = up.get(k); return k; }, alle = [...Object.entries(D.laender?.x || {}), ...Object.entries(D.verlauf?.x || {})].filter(([id]) => id[0] !== "s");
  for (const [id, x] of alle) { const g = gleicheWare(lateinisch(x[0]), artIn(x)), p = D.laender?.pg?.[id]; if (p) up.set(w(id), w(p)); if (g) up.set(w(id), w(g)); }
  const hier = new Map(); for (const [id] of alle) { const a = hierGleich(id); if (a && !(hier.has(w(id)) && !hier.get(w(id)).weg)) hier.set(w(id), a); }
  return { w, hier };
});
/** Schlüssel des Produkts: derselbe wie beim deutschen Artikel, wenn es dieses Produkt hier gibt oder gab */
export const gruppe = (id) => { const g = genau(id); if (inDe(g)) return `d${g.produkt}`; const G = gruppen(), k = G.w(id), a = G.hier.get(k); return a ? `d${a.produkt}` : `a${k}`; };
/** Serie = gleicher Name, mehrere verschiedene Produkte */
const serienImAusland = einmal(() => { const m = new Map(); for (const [id, x] of Object.entries(D.laender?.x || {})) if (id[0] !== "s") { const k = nameK(x[0]); (m.get(k) || m.set(k, new Set()).get(k)).add(gruppe(id)); } return m; });
const GERAET = /appliance|oven|hob|refrigerat|freez|dishwash|extractor|microwave|power|charg|sound/i;
const mitTechnik = (id) => technikVon(id).length > 0 || GERAET.test(D.laender?.x?.[id]?.[7] || "");
/** Dasselbe, aber nur, wenn man ihn hier heute bekommt */
export const zwillingArtikel = (id) => { const g = hierGleich(id); return inDe(g) ? g : null; };
/** Sieht aus wie ein deutscher Artikel (Name, Bereich und Art gleich, bei Technik Name und Bereich), IKEA belegt es aber nicht */
export function aehnlich(id) {
  const x = D.laender?.x?.[id], n = nameK(x?.[0]), De = deutsch(); if (!n || !x[7]) return null;
  return De.genau.get(`${n}|${x[7]}|${artK(artIn(x))}`) || (mitTechnik(id) ? De.bereich.get(`${n}|${x[7]}`) : null) || null;
}
export { geraet } from "./daten.js?v=3577439";
/** Vom Fehlenden zum Vorhandenen; nur die ersten drei heißen „nicht in Deutschland“ */
export const KLASSEN = [["serie", "Ganze Serie fehlt hier"], ["einzel", "Einzelprodukt, keine Serie"], ["artikel", "Serie gibt es hier, dieses Produkt nicht"], ["farbe", "Hier nur als andere Variante (Farbe, Größe, Motiv)"], ["unklar", "Zuordnung unklar"], ["ausfuehrung", "Hier in anderer Ausführung"], ["hier", "Doch bei IKEA Deutschland"]];
export const RANG = Object.fromEntries(KLASSEN.map(([k], i) => [k, i]));
export const fehltHier = (kl) => kl === "serie" || kl === "einzel" || kl === "artikel";
/** Einordnung eines Artikels, den es unter dieser Nummer in Deutschland nicht gibt */
export function klasse(id) {
  const L = D.laender, x = L?.x?.[id]; if (!x) return "artikel";
  if (L.hi?.[id] === "seite") return "hier";                                          // die Nummer hat eine deutsche Produktseite
  if (zwillingArtikel(id)) return mitTechnik(id) ? "ausfuehrung" : "farbe";            // bei Technik: anderer Stecker, andere Spannung
  if (aehnlich(id)) return "unklar";
  const n = nameK(x[0]); return deutsch().namen.has(n) ? "artikel" : (serienImAusland().get(n)?.size || 0) > 1 ? "serie" : "einzel";
}
/** Ein Produkt = alle seine Varianten. Dazu: neu = von uns gemessen, ikeaNeu = nur IKEAs Hinweis, auslauf, war (gab es hier) */
export const auslandAlle = einmal(() => {
  const L = D.laender, m = new Map(); if (!L) return [];
  L.ids.forEach((id) => {
    const x = L.x[id]; if (id[0] === "s" || !x || inDe(D.artikel.get(id)) || inDe(D.artikel.get(L.gl?.[id])) || L.inPruefung.has(id)) return;
    if (!nameK(x[0])) return;
    const k = gruppe(id), kl = klasse(id), p = m.get(k) || m.set(k, { k, id, ids: [], laender: new Set(), euro: [], maerkte: 0, ungeprueft: 0, klasse: kl, kat: kategorieZu(id), x }).get(k);
    p.ids.push(id); if (RANG[kl] > RANG[p.klasse]) p.klasse = kl; const z = inMaerkten(id) || nochImMarkt(id)?.n || inMaerkten(id); if (z) p.maerkte += z; else if (z == null) p.ungeprueft++;
    for (const l of laenderVon(id)) { p.laender.add(l.cc); if (l.e != null) p.euro.push(l.e); }
  });
  return [...m.values()].map((p) => {
    const frisch = p.ids.flatMap((id) => Object.entries(L.fs?.[id] || {}).filter(([, d]) => d >= vor(30))), marke = p.ids.flatMap((id) => Object.entries(L.nw?.[id] || {})), n = p.laender.size;
    const war = p.ids.some((id) => hierGleich(id)?.weg || L.hi?.[id] === "war" || (D.artikel.get(id) && !D.artikel.get(id).huelle)), ende = new Set(p.ids.flatMap((id) => L.la?.[id] || [])).size, weg = Math.max(...p.ids.map((id) => L.wg?.[id] || 0));
    const auslauf = !frisch.length && (ende * 2 >= n || weg > n || (war && n <= 5));
    return { ...p, laender: [...p.laender], technik: [...new Set(p.ids.flatMap(technikVon))], war, auslauf, ikeaNeu: new Set(marke.map((x) => x[0])).size * 2 >= n && marke.length > 0 && !frisch.length && !war && !auslauf, neuArt: !frisch.length ? "" : p.ids.every((id) => L.fs?.[id]) ? "neu" : "farbe",
      neuAm: frisch.map((x) => x[1]).sort().pop() || "", neuIn: [...new Set(frisch.map((x) => x[0]))], ikeaIn: [...new Set(marke.map((x) => x[0]))] };
  });
});

/** Produkt im Ausland zu einer Nummer */
export const auslandNach = einmal(() => new Map(auslandAlle().flatMap((p) => p.ids.map((id) => [id, p]))));
/** Nur im Ausland: was in deutschen Märkten steht, gehört nicht dazu */
export const auslandsprodukte = einmal(() => auslandAlle().filter((p) => !p.maerkte && fehltHier(p.klasse)));
export const suchtextAusland = (p) => (p._s ||= fold(p.ids.map((id) => { const x = D.laender.x[id] || []; return `${x[0] || ""} ${x[1] || ""} ${x[8] || ""} ${x[9] || ""} ${x[5] || ""} ${x[7] || ""} ${id} ${ZC.fmtArticle(id.replace(/^s/, ""))}`; }).join(" ")));

/* ---------- Anzeige ---------- */
export const bildVon = (a) => (a?.img ? `https://www.ikea.com/de/de/images/products/${a.img}` : "");
export const veraendert = (a) => { const c = letzteAenderung(a); return c && c.von ? Math.round((c.auf / c.von - 1) * 100) : 0; };
export const prozent = (v) => `${v > 0 ? "+" : v < 0 ? "−" : "±"}${Math.abs(v)} %`;
export const befristet = (a) => a.tag === "TIME_RESTRICTED_OFFER" || (!!a.vto && a.vto <= vor(-90));
/** IKEAs eigene Kennzeichen. Die Preis-Kennzeichen gelten nur zum Sortimentspreis, nie neben einem Angebots-, Tages- oder Auslandspreis. */
const KENNZEICHEN = { NEW_PRODUCT: ["Neu bei IKEA"], NEW_LOWER_PRICE: ["Neuer niedrigerer Preis", true], FAMILY_PRICE: ["Family-Preis", true], TIME_RESTRICTED_OFFER: ["Befristetes Angebot", true], LOWER_CURRENT_REGULAR_PRICE_IN_STORE: ["Im Markt günstiger", true], DISCONTINUED_PRODUCT: ["Läuft aus"] };
export function kennzeichen(a, mitPreis = true) {
  if (!a || a.weg) return [];
  const [text, preis] = KENNZEICHEN[a.tag] || [], l = text && (mitPreis || !preis) ? [text] : [];
  if (a.last) return [...l.filter((t) => t !== "Läuft aus"), "Letzte Chance"];
  return l;
}

/** Was zu einer Nummer bekannt ist, egal ob in Deutschland oder nur anderswo */
export function ware(no) {
  const a = D.nummern.get(no) || null, L = D.laender, V = D.verlauf, id = a ? a.id : L?.pos.has(no) || V?.x?.[no] ? no : `s${no}`, x = L?.x?.[id] || V?.x?.[id] || null, l = laenderVon(id), e = l.map((y) => y.e).filter((y) => y != null);
  const maerkte = inMaerkten(id), art = !a && L?.pos.has(id) ? klasse(id) : "";
  const stand = (a && !a.weg) || maerkte || (!a && nochImMarkt(id)) || art === "ausfuehrung" || art === "hier" ? "de" : l.length ? "ausland" : "weg", fs = Object.values(L?.fs?.[id] || {});
  return { no, id, a, x, laender: l, frueher: frueherIn(id), maerkte, klasse: art, stand, name: a?.name || lateinisch(x?.[0]) || "", art: a?.kind || artIn(x), bild: bildVon(a) || x?.[2] || "", kat: kategorieZu(id), technik: technikVon(id),
    neu: (a?.neuAm && a.neuAm >= vor(30)) || fs.some((d) => d >= vor(30)), preis: a && (!a.weg || maerkte) ? a.price : e.length ? Math.min(...e) : a ? a.price : null, ab: !(a && (!a.weg || maerkte)) && e.length > 1, euro: e };
}
/** Suchtext eines deutschen Artikels */
export const suchtext = (a) => (a._s ||= fold(`${a.name} ${a.kind} ${a.no} ${ZC.fmtArticle(a.no)} ${a.col} ${a.cat}`));
export const angebotsNach = einmal(() => { const m = new Map(); for (const o of D.angebote) (m.get(o.no) || m.set(o.no, []).get(o.no)).push(o); return m; });

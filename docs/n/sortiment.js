// Neubau, Seite Sortiment: ein Katalog aller Produkte weltweit, heute und an jedem früheren Tag (Time Machine). Der Ort ist nur ein Filter:
// alle, ausland (nicht in Deutschland), de, markt (meine Märkte), laender (meine Länder) oder ein einzelnes Land.
import { HEUTE, esc, zahl, anzahl, euro, fold, melde, tag } from "./basis.js";
import { D, TECHNIK, designerVon, einmal, herzen, inMaerkten, letzteAenderung, verlauf, wegSeit, neueId, speichereRegeln, kategorieZu, technikVon, meine, meineLaender, fuehrt, ladeVerlauf } from "./daten.js";
import { worte, jeName, ausAdresse, alsAdresse } from "./filter.js";
import { EUROPA, kategorieName, land, flagge, vor, inEuro, inLandeswaehrung, vergleichbar, lateinisch, artIn, auslandNach, zwillingArtikel, frueherIn, KLASSEN, RANG, bildVon, prozent, suchtext, suchtextAusland, angebotsNach } from "./waren.js";
import { zuArtikel, zielVon, zuAngebot, inLaendern } from "./karten.js";
import { suchfeld, reihe, reiter, hinweis, leer, liste, mehr, alsKacheln, darstellung, setzeDarstellung, zeitknopf, kopfzeile, langeReihe, filterknopf, filterWechsel, merkmale, feld, gewaehlt } from "./bausteine.js";

export const titel = "Sortiment";
const VORGABE = { ort: "alle", tag: "", stand: "", kat: "", technik: "", nur: "", sort: "neu", q: "" }, SCHRITT = innerWidth < 700 ? 40 : 120, OHNE = "ohne";
let z = { ...VORGABE }, gezeigt = SCHRITT, offen = "", ganz = "";
const fremderOrt = (o) => o !== "de" && o !== "markt";
/** Zu- und Abgänge im Ausland sind groß und werden erst geholt, wenn die Auswahl sie braucht */
function nachladen() { if (!D.verlauf && ((z.tag && fremderOrt(z.ort)) || z.q || z.stand === "weg")) ladeVerlauf().then((d) => { if (!d) return; document.dispatchEvent(new Event("nachgeladen")); }); }
export function oeffne(p, shown) {
 ganz = "";
  neueRunde();
  z = ausAdresse(p, VORGABE); if (!alleOrte().includes(z.ort)) z.ort = "alle";
  if (z.tag && !/^\d{4}-\d\d-\d\d$/.test(z.tag)) z.tag = tage(z.ort)[0]?.tag || HEUTE; if (!staende(z.ort).some(([w]) => w === z.stand)) z.stand = "";
  gezeigt = Math.max(SCHRITT, shown || 0); nachladen();
}
export const lage = () => gezeigt;
export const adresse = () => alsAdresse("sortiment", z, VORGABE);
export const suche = (text) => { z.q = text.trim(); gezeigt = SCHRITT; nachladen(); };
export const sucht = () => !!z.q;
export const neuGeladen = () => nachladen();
export const geruest = () => `${kopfzeile("Sortiment", suchfeld(z.q, "Name, Art, Designer oder Artikelnummer, weltweit"))}
  <div data-teil="ort"></div><div data-teil="tage"></div><div data-teil="hinweise"></div>
  <div class="spalten"><aside data-teil="kat"></aside><div><div data-teil="wahl"></div><div data-teil="feld"></div><div data-teil="sort"></div><div data-teil="liste"></div><div data-teil="mehr"></div></div></div>`;

/* ---------- Jede Artikelnummer genau einmal, egal wo es sie gibt ---------- */
const alleWaren = einmal(() => {
  const L = D.laender, A = auslandNach(), nr = new Map(), l = [], nummer = (k) => nr.get(k) ?? nr.set(k, nr.size).get(k), V = D.verlauf;
  const dazu = (id, a) => {
    const i = L?.pos.get(id), x = L?.x?.[id], de = !!a && !a.huelle && !a.weg, p = de ? null : A.get(id) || null, orte = i == null ? [] : L.countries.filter((c) => L.p[c.cc]?.[i] != null).map((c) => c.cc);
    if (!(a && !a.huelle) && !orte.length) return;
    const zw = p ? zwillingArtikel(id) : null;                 // andere Farbe, Größe oder Ausführung eines deutschen Produkts: ein Eintrag
    const da = a && !a.huelle ? a : null, set = !!a?.istSet || id[0] === "s"; if (set && !da) return;
    l.push({ id, i, a: da, x, p, de, set, orte: new Set(set ? [] : orte), kat: kategorieZu(id), technik: technikVon(id), name: da ? da.name : lateinisch(x?.[0]) || id, art: da ? da.kind : artIn(x), no: id.replace(/^s/, ""),
      kD: da ? nummer(`d${da.produkt}`) : -1, kA: nummer(p ? `a${p.k}` : da ? `d${da.produkt}` : `n${id}`), kW: nummer(da && (de || !p) ? `d${da.produkt}` : zw ? `d${zw.produkt}` : p ? `a${p.k}` : `n${id}`), markt: de ? 0 : inMaerkten(id) || 0, suche: `${da ? suchtext(da) : ""} ${p ? suchtextAusland(p) : ""} ${fold(designerVon(id).join(" "))}` });
  };
  for (const a of D.artikel.values()) dazu(a.id, a);
  for (const id of L?.ids || []) if (id[0] !== "s" && !D.artikel.has(id)) dazu(id, null);
  // Früher irgendwo erhältlich, heute nirgends mehr
  for (const [id, x] of Object.entries(V?.x || {})) if (id[0] !== "s" && !(D.artikel.get(id) && !D.artikel.get(id).huelle) && !L?.pos.has(id)) l.push({ id, i: null, a: null, x, p: null, de: false, frueher: true, orte: new Set(), kat: kategorieZu(id), technik: technikVon(id), name: lateinisch(x[0]) || id, art: artIn(x), no: id, kD: -1, kA: nummer(`n${id}`), kW: nummer(`n${id}`), markt: 0, suche: fold(`${x[0]} ${x[1]} ${x[5]} ${id} ${id.replace(/(...)(...)(..)/, "$1.$2.$3")}`) });
  // Angebote zu Nummern, die in keinem Sortiment stehen: nur bei „Weltweit“
  for (const [no, os] of angebotsNach()) if (no && !D.nummern.has(no) && !L?.pos.has(no) && !L?.pos.has(`s${no}`)) { const o = os[0]; l.push({ id: no, i: null, a: null, x: null, p: null, de: false, orte: new Set(), kat: o.kat, technik: o.technik, name: o.name, art: o.art, no, kD: -1, kA: nummer(`o${no}`), kW: nummer(`o${no}`), markt: 0, angebot: o, suche: o.suche }); }
  l.anzahl = nr.size; return l;
});
const schluessel = (w, ort) => (ort === "de" ? w.kD : ort === "ausland" ? w.kA : w.kW);
const alleOrte = () => ["alle", "ausland", "de", "markt", "laender", ...(D.laender?.countries || []).map((c) => c.cc)];

/* ---------- Was an einem Ort zur Wahl steht ---------- */
const DE = [["", "Alles"], ["neu", "Ganz neu"], ["farbe", "Neue Farben und Größen"], ["besuch", "Seit letztem Besuch"], ["gesenkt", "Preis gesenkt"], ["erhoeht", "Preis erhöht"], ["reduziert", "Reduziert"], ["letzte", "Letzte Chance"], ["weg", "Ausgelistet"], ["sets", "Sets"]];
const MARKT = [...DE.filter(([k]) => k !== "weg" && k !== "sets"), ["nurmarkt", "Nur im Markt, nicht online"]];
const TAG = [["", "Alle Änderungen"], ["neu", "Neue Produkte"], ["farbe", "Neue Farben und Größen"], ["gesenkt", "Preis gesenkt"], ["erhoeht", "Preis erhöht"], ["weg", "Ausgelistet"], ["wieder", "Wieder da"], ["bestand", "Ganzes Sortiment an diesem Tag"]];
const AUSLAND = [["", "Alles"], ["neu", "Zuletzt neu"], ["europa", "Neu in Europa"], ["besuch", "Seit letztem Besuch"]], EINORDNUNG = KLASSEN.map(([k, t]) => [k, t[0].toUpperCase() + t.slice(1)]);
const LAND = [["", "Alles"], ["neu", "Neu"], ["nurdort", "Nicht in Deutschland"], ["auchde", "Auch in Deutschland"], ["guenstiger", "Günstiger als in DE"], ["teurer", "Teurer als in DE"]];
const ALLES = [["", "Alles"], ["neu", "Ganz neu"], ["farbe", "Neue Farben und Größen"], ["besuch", "Seit letztem Besuch"], ["weg", "Nicht mehr erhältlich"]];
const staendeHeute = (ort) => (ort === "de" ? DE : ort === "markt" ? MARKT : ort === "ausland" ? [...AUSLAND, ...EINORDNUNG] : ort === "alle" ? ALLES : LAND), staende = (ort) => (z.tag ? TAG : staendeHeute(ort));
/** Diese Auswahl gilt nach dem Wechsel zu einem Ort, wenn es sie dort gibt */
const standDort = (ort) => (staendeHeute(ort).some(([s]) => s === z.stand) ? z.stand : "");
/** Länder, die zu einem Ort gehören */
const landVon = einmal(() => new Map((D.laender?.countries || []).map((c) => [c.cc, c])));
let runde = { an: new Map(), markt: new Map() };                 // eigene Märkte und Länder einmal je Auswertung lesen, nicht je Artikel
const neueRunde = () => { runde = { an: new Map(), markt: new Map(), meine: meine() }; };
const laenderAn = (ort) => { let l = runde.an.get(ort); if (!l) runde.an.set(ort, (l = ort === "laender" ? meineLaender() : ort.length === 2 && ort !== "de" ? [ort] : ort === "alle" || ort === "ausland" ? [...landVon().keys()] : [])); return l; };
const einLand = (ort) => ort === "laender" || (ort.length === 2 && ort !== "de");
/** Günstigster Preis in Euro an diesem Ort */
const preisIn = (w, ort) => { if (w.i == null) return null; const L = D.laender; let r = null; for (const cc of laenderAn(ort)) { const e = inEuro(landVon().get(cc), L.p[cc][w.i]); if (e != null && e >= 0.05 && (r == null || e < r)) r = e; } return r; };
const imMeinenMarkt = (id) => { let v = runde.markt.get(id); if (v === undefined) runde.markt.set(id, (v = (runde.meine ||= meine()).some((x) => fuehrt(id, x)))); return v; };
const verhaeltnis = (w, cc) => { if (!w.de) return null; const e = preisIn(w, cc); return vergleichbar(e, w.a.price) ? e / w.a.price : null; };
const kuerzlich = (w, richtung) => { const c = w.de && letzteAenderung(w.a); return !!c && c.am >= vor(30) && (richtung < 0 ? c.auf < c.von : c.auf > c.von); };
const neuInDe = (w) => w.de && !!w.a.neuAm && w.a.neuAm >= vor(30);
/** Erster Tag jedes deutschen Produkts: Ein Artikel ist ganz neu, wenn es das Produkt vorher in keiner Farbe oder Größe gab */
const erstesMal = einmal(() => { const m = new Map(); for (const a of D.artikel.values()) if (!a.huelle && !a.istSet) { const f = a.neuAm || "", e = m.get(a.produkt); if (e === undefined || f < e) m.set(a.produkt, f); } return m; });
const ganzNeu = (w) => (w.de ? !(erstesMal().get(w.a.produkt) < w.a.neuAm) : w.p?.klasse !== "farbe" && w.p?.klasse !== "ausfuehrung");
const nachBesuch = (t) => !!t && !!D.besuch && t >= tag(D.besuch);
/** Gehört die Ware zu diesem Ort und dieser Auswahl? */
function passt(w, ort, s) {
  if (w.set) return ort === "de" && s === "sets" && w.de;
  if (ort === "de" || ort === "markt") {
    if (ort === "markt" && !imMeinenMarkt(w.id)) return false;
    if (s === "nurmarkt") return !w.de; if (!w.a) return ort === "markt" && !s; if (s === "sets") return false; if (s === "weg") return w.a.weg;
    if (!w.de) return ort === "markt" && !s;
    return !s || (s === "neu" || s === "farbe" ? neuInDe(w) && ganzNeu(w) === (s === "neu") : s === "besuch" ? nachBesuch(w.a.neuAm) : s === "gesenkt" ? kuerzlich(w, -1) : s === "erhoeht" ? kuerzlich(w, 1) : s === "reduziert" ? !!w.a.prev : !!w.a.last);
  }
  if (ort === "ausland") { if (!w.p || w.p.maerkte) return false; const kl = w.p.klasse;
    return s === "neu" || s === "europa" ? !!w.p.neuAm && kl !== "ausfuehrung" && (s === "neu" || w.p.neuIn.some((cc) => EUROPA.has(cc))) : s === "besuch" ? kl !== "ausfuehrung" && nachBesuch(w.p.neuAm) : s ? kl === s : kl !== "ausfuehrung"; }
  if (ort === "alle") {
    const da = w.de || w.orte.size > 0 || !!w.angebot || w.markt > 0;
    if (s === "weg") return !da; if (!da) return !s && !!z.q;                   // die Suche findet auch, was es nicht mehr gibt
    if (!s) return true; if (w.p?.klasse === "ausfuehrung") return false;
    return s === "besuch" ? nachBesuch(w.de ? w.a.neuAm : w.p?.neuAm) : (neuInDe(w) || !!w.p?.neuAm) && ganzNeu(w) === (s === "neu");
  }
  const cc = laenderAn(ort).filter((c) => w.orte.has(c)); if (!cc.length) return false;
  if (!s) return true;
  if (s === "neu") return cc.some((c) => D.laender.fs?.[w.id]?.[c]);
  if (s === "auchde") return w.de || w.markt > 0;
  if (s === "nurdort") return !w.de && !w.markt;
  const v = verhaeltnis(w, ort); return v != null && (s === "guenstiger" ? v < 0.95 : v > 1.05);
}

/* ---------- Frühere Tage: was sich geändert hat und wie das Sortiment aussah ---------- */
const ereignisse = einmal(() => ereignisseVon(alleWaren().filter((w) => w.a && !w.set)));
function ereignisseVon(W) {
  const erst = new Map(), nach = new Map(), dazu = (t, w, was, rest) => { t = tag(t); if (t && t <= HEUTE) (nach.get(t) || nach.set(t, []).get(t)).push({ w, was, ...rest }); };
  for (const { a } of W) { const f = a.neuAm || "", e = erst.get(a.produkt); if (e === undefined || f < e) erst.set(a.produkt, f); }
  for (const w of W) {
    const a = w.a; if (a.neuAm) dazu(a.neuAm, w, erst.get(a.produkt) < a.neuAm ? "farbe" : "neu", { preis: a.price });
    verlauf(a).forEach(([t, v], i, ph) => { if (i && v != null && ph[i - 1][1] != null && v !== ph[i - 1][1]) dazu(t, w, v < ph[i - 1][1] ? "gesenkt" : "erhoeht", { von: ph[i - 1][1], preis: v }); });
    if (a.weg) dazu(wegSeit(a), w, "weg", { preis: a.price });
  }
  return nach;
}
/** Dasselbe für andere Länder. Gleiches Ereignis am selben Tag in mehreren Ländern ist ein Eintrag mit allen Ländern. */
const ART = ["neu", "weg", "wieder"], nachNummer = einmal(() => new Map(alleWaren().map((w) => [w.id, w])));
function ereignisseFremd(ccs) {
  const V = D.verlauf, nach = new Map(); if (!V) return nach;
  for (const cc of ccs) {
    const c = landVon().get(cc), ev = V.ev[cc] || [], frisch = new Set(ev.filter((e) => e[2] === 0).map((e) => e[1])), alt = new Set();
    if (frisch.size) for (const w of alleWaren()) if (w.orte.has(cc) && !frisch.has(w.id)) alt.add(w.kW);
    for (const [d, id, art, von, auf] of ev) {
      const w = nachNummer().get(id); if (!w || w.set) continue;
      const p = inEuro(c, auf), p0 = inEuro(c, von), was = art === 3 ? (auf < von ? "gesenkt" : "erhoeht") : art === 0 && alt.has(w.kW) ? "farbe" : ART[art], t = V.days[d], m = nach.get(t) || nach.set(t, new Map()).get(t), k = `${id}|${was}`, e = m.get(k);
      if (!e) m.set(k, { w, was, preis: p, von: art === 3 ? p0 : undefined, orte: [cc] }); else { e.orte.push(cc); if (p != null && (e.preis == null || p < e.preis)) { e.preis = p; if (art === 3) e.von = p0; } }
    }
  }
  return new Map([...nach].map(([t, m]) => [t, [...m.values()]]));
}
const merkeOrt = new Map();
/** Alle Tage mit Änderungen an einem Ort, jüngster zuerst */
function tage(ort) {
  const k = `${ort}|${ort === "laender" ? meineLaender() : ort === "markt" ? meine() : ""}`, da = merkeOrt.get(k); if (da?.stand === D.fassung) return da.l;
  const m = fremderOrt(ort) ? ereignisseFremd(laenderAn(ort)) : new Map();
  if (ort === "alle" || !fremderOrt(ort)) for (const [t, l] of ereignisse()) m.set(t, [...(m.get(t) || []), ...l]);
  const drin = ort === "markt" ? (e) => imMeinenMarkt(e.w.id) : ort === "ausland" ? (e) => !!e.w.p && !e.w.p.maerkte && e.w.p.klasse !== "ausfuehrung" : null;
  const l = [...m].map(([t, x]) => ({ tag: t, l: drin ? x.filter(drin) : x })).filter((x) => x.l.length).sort((a, b) => b.tag.localeCompare(a.tag)); merkeOrt.set(k, { stand: D.fassung, l }); return l;
}
/** Zahl der Änderungen eines Tages, mit Sets, für die Prüfung gegen die bisherige App */
const mitSets = einmal(() => ereignisseVon(alleWaren().filter((w) => w.a)));
export const amTag = (t) => { const l = mitSets().get(t) || [], n = (...k) => l.filter((e) => k.includes(e.was)).length; return [n("neu"), n("farbe"), n("gesenkt", "erhoeht"), n("weg")]; };
const preisAm = (a, t) => { let v = verlauf(a)[0]?.[1]; for (const [d, p] of verlauf(a)) if (tag(d) <= t && p != null) v = p; return v; };
const bestandDe = (t) => alleWaren().filter((w) => w.a && !w.set && tag(w.a.neuAm || w.a.first_seen) <= t && (!w.a.weg || tag(wegSeit(w.a)) > t)).map((w) => ({ w, was: "bestand", preis: preisAm(w.a, t) }));
/** Sortiment eines Landes an einem früheren Tag: vom heutigen Stand alle späteren Änderungen zurücknehmen */
function bestandFremd(ccs, t) {
  const L = D.laender, V = D.verlauf, alle = new Map();
  for (const cc of ccs) {
    const da = new Map(), c = landVon().get(cc), ev = V?.ev[cc] || []; L.p[cc].forEach((v, i) => { if (v != null) da.set(L.ids[i], v); });
    for (let i = ev.length - 1; i >= 0 && V.days[ev[i][0]] > t; i--) { const [, id, art, von, auf] = ev[i]; if (art === 1) da.set(id, auf); else if (art === 3) { if (da.has(id)) da.set(id, von); } else da.delete(id); }
    for (const [id, v] of da) { const w = nachNummer().get(id); if (!w || w.set) continue; const p = inEuro(c, v), e = alle.get(id); if (!e) alle.set(id, { w, was: "bestand", preis: p, orte: [cc] }); else { e.orte.push(cc); if (p != null && (e.preis == null || p < e.preis)) e.preis = p; } }
  }
  return alle;
}
let bestandMerker = {};
function bestandAm(t, ort) {
  const k = `${t}|${ort}|${meine()}|${meineLaender()}|${D.fassung}`; if (bestandMerker.k === k) return bestandMerker.l;
  let l;
  if (!fremderOrt(ort)) l = bestandDe(t).filter((e) => ort === "de" || imMeinenMarkt(e.w.id));
  else { const m = bestandFremd(laenderAn(ort), t); if (ort === "alle") for (const e of bestandDe(t)) m.set(e.w.id, { ...e, orte: m.get(e.w.id)?.orte }); l = [...m.values()]; if (ort === "ausland") l = l.filter((e) => e.w.p && !e.w.p.maerkte && e.w.p.klasse !== "ausfuehrung"); }
  bestandMerker = { k, l }; return l;
}

/* ---------- Auswerten: ein Durchgang, gezählt werden Produkte ---------- */
const NUR = { des: ["Designer", (w, v) => (D.merkmale?.personen.get(w.id) || []).includes(v)], serie: ["Serie", (w, v) => (w.a ? w.a.serien.includes(v) : fold(w.name.replace(/\s*\b(19|20)\d\d\b/, "")).split(/\s*\/\s*/).includes(fold(v)))], koll: ["Kollektion", (w, v) => !!w.a?.kollektionen.includes(v)], farbe: ["Farbe", (w, v) => w.a?.col.split(/\s*[,/]\s*/)[0] === v], mat: ["Material", (w, v) => D.merkmale?.material.get(w.id) === v], bereich: ["Bereich", (w, v) => { const c = w.a?.cat || w.x?.[9] || ""; return c === v || c.startsWith(`${v} › `); }] };
function zaehler() { const m = new Map(), n = alleWaren().anzahl; return { dazu(k, p) { let e = m.get(k); if (!e) m.set(k, (e = { da: new Uint8Array(n), n: 0 })); if (!e.da[p]) { e.da[p] = 1; e.n++; } }, n: (k) => m.get(k)?.n || 0, werte: () => [...m.keys()] }; }
function auswerten() {
  neueRunde();
  const w0 = worte(z.q), [nk, nv] = z.nur ? [z.nur.split(":")[0], z.nur.slice(z.nur.indexOf(":") + 1)] : [], nur = NUR[nk]?.[1], st = staende(z.ort).map((x) => x[0]), Z = { ort: zaehler(), stand: zaehler(), kat: zaehler(), technik: zaehler(), tag: zaehler(), nur: zaehler() }, treffer = [], orte = (offen ? alleOrte() : [...new Set(["alle", "ausland", "de", "markt", "laender", ...meineLaender(), z.ort])]).map((o) => [o, standDort(o)]), einzeln = new Map(orte.filter(([o]) => o.length === 2 && o !== "de")), gruppen = orte.filter(([o]) => !einzeln.has(o));
  const wort = (w) => w0.every((t) => w.suche.includes(t)), text = (w) => wort(w) && (!nur || nur(w, nv)), kat = (w) => !z.kat || (w.kat || OHNE) === z.kat, technik = (w) => !z.technik || w.technik.includes(z.technik);
  // Designer und Kollektionen für das Filterfeld: gezählt, was nach dem Antippen übrig bliebe
  const zaehleNur = (w, k, drin) => { if (!offen || !drin || !kat(w) || !technik(w)) return; for (const p of designerVon(w.id)) Z.nur.dazu(`des:${p}`, k); for (const c of w.a?.kollektionen || []) Z.nur.dazu(`koll:${c}`, k); };
  const sammle = (e, w, k, drin, standDrin) => {
    const gk = kat(w), gt = technik(w);
    if (gk && gt) for (const s of st) if (standDrin(s)) Z.stand.dazu(s, k);
    if (!drin) return;
    if (gt) { Z.kat.dazu("", k); Z.kat.dazu(w.kat || OHNE, k); } if (gk) for (const t of w.technik) Z.technik.dazu(t, k);
    if (gk && gt) treffer.push(e);
  };
  if (z.tag) {
    if (z.stand !== "bestand") for (const t of tage(z.ort)) for (const e of t.l) if (text(e.w) && kat(e.w) && technik(e.w) && (!z.stand || e.was === z.stand)) Z.tag.dazu(t.tag, schluessel(e.w, z.ort));
    for (const e of [...(tage(z.ort).find((t) => t.tag === z.tag)?.l || []), ...bestandAm(z.tag, z.ort)]) if (wort(e.w)) { const drin = e.was === z.stand || (!z.stand && e.was !== "bestand"), k = schluessel(e.w, z.ort); zaehleNur(e.w, k, drin); if (text(e.w)) sammle(e, e.w, k, drin, (s) => e.was === s || (!s && e.was !== "bestand")); }
  }
  if (!z.tag) for (const w of alleWaren()) {
    if (!wort(w)) continue;
    const drin = passt(w, z.ort, z.stand); zaehleNur(w, schluessel(w, z.ort), drin);
    if (!text(w)) continue;
    sammle(w, w, schluessel(w, z.ort), drin, (s) => passt(w, z.ort, s));
    if (!kat(w) || !technik(w)) continue;                    // an einem früheren Tag stehen an den Orten keine Zahlen: sie gälten für heute
    for (const [o, s] of gruppen) if (passt(w, o, s)) Z.ort.dazu(o, schluessel(w, o));
    for (const o of w.orte) { const s = einzeln.get(o); if (s !== undefined && passt(w, o, s)) Z.ort.dazu(o, w.kW); }
  }
  return { treffer, Z };
}

/* ---------- Produkte ---------- */
const spaeter = (...l) => l.filter(Boolean).sort().pop() || "";
const zeit = (w) => (!fremderOrt(z.ort) ? spaeter(w.a && letzteAenderung(w.a)?.am, w.a?.neuAm) : z.ort === "ausland" ? w.p?.neuAm || "" : z.ort === "alle" ? spaeter(w.a?.neuAm, w.p?.neuAm) : spaeter(...laenderAn(z.ort).map((c) => D.laender.fs?.[w.id]?.[c])));
const letzterPreis = (w) => { const l = w.frueher ? frueherIn(w.id).map((y) => y.e).filter((e) => e != null) : []; return l.length ? [Math.min(...l)] : []; };
function produkte(treffer) {
  const g = new Map(), ort = z.ort, fremd = einLand(ort);
  for (const e of treffer) { const w = e.w || e, k = schluessel(w, ort); (g.get(k) || g.set(k, []).get(k)).push(e); }
  const l = [...g.values()].map((alle) => {
    const hier = !z.tag && !fremd ? alle.filter((e) => (e.w || e).de) : [], es = hier.length ? hier : alle;      // gibt es das Produkt in Deutschland, gelten dessen Preis und Seite
    const ws = es.map((e) => e.w || e), preise = z.tag ? es.map((e) => e.preis) : ws.flatMap((w) => (fremd ? [preisIn(w, ort)] : w.a && (w.de || ort === "de" || !w.p) ? [w.a.price] : w.p ? w.p.euro : w.angebot ? [w.angebot.preis] : letzterPreis(w))).filter((x) => x != null);
    const preis = preise.length ? Math.min(...preise) : null, i = z.tag ? es.findIndex((e) => e.preis === preis) : ws.findIndex((w) => (fremd ? preisIn(w, ort) : w.a?.price) === preis), w = ws[Math.max(i, 0)];
    return { e: es[Math.max(i, 0)], w, n: w.p && !z.tag && !fremd && !w.de && fremderOrt(ort) ? w.p.ids.length : new Set(alle.map((e) => (e.w || e).id)).size, preis, ab: preise.some((x) => x !== preis), am: ws.map(zeit).sort().pop() || "", v: fremd ? verhaeltnis(w, ort) : null, ausland: preise };
  });
  const S = { preis: (a, b) => (a.preis ?? 1e9) - (b.preis ?? 1e9), teuer: (a, b) => (b.preis ?? -1) - (a.preis ?? -1), name: (a, b) => a.w.name.localeCompare(b.w.name, "de") || a.w.art.localeCompare(b.w.art, "de"), bewertet: (a, b) => (b.w.a?.rcount || 0) - (a.w.a?.rcount || 0),
    neu: (a, b) => (fremd && ["guenstiger", "teurer"].includes(z.stand) ? (z.stand === "teurer" ? -1 : 1) * ((a.v ?? 1) - (b.v ?? 1)) : 0) || (z.tag ? weite(b.e) - weite(a.e) : 0) || (ort === "ausland" && ["", "neu", "europa"].includes(z.stand) ? RANG[a.w.p.klasse] - RANG[b.w.p.klasse] : 0) || da(b.w) - da(a.w) || b.am.localeCompare(a.am) || b.w.orte.size - a.w.orte.size };
  return l.sort(S[z.sort] || S.neu);
}
const da = (w) => w.de || w.orte.size > 0 || !!w.angebot || w.markt > 0;
const weite = (e) => (e.was === "neu" ? 3 : e.was === "farbe" ? 2 : e.was === "wieder" ? 1.95 : e.von ? Math.min(1.9, Math.abs(e.preis / e.von - 1)) : 0);
const datum = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`;
const farbig = (p) => `<b class="${p < 0 ? "gut" : p > 0 ? "teurer" : ""}">${prozent(p)}</b>`;
function karte(x) {
  const { w, e } = x, a = w.a, ort = z.ort, fremd = einLand(ort), f = [], n = (angebotsNach().get(w.no) || []).length, c = a && letzteAenderung(a);
  if (z.tag && e.was !== "bestand") f.push(e.von ? `${farbig(Math.round((e.preis / e.von - 1) * 100))} vorher ${euro(e.von)}` : `<b>${{ neu: "neues Produkt", farbe: "neue Farbe oder Größe", weg: "ausgelistet", wieder: "wieder da" }[e.was]}</b>`);
  if (z.tag) { if (e.orte && !(ort.length === 2)) f.push(esc(e.orte.length > 3 ? `in ${e.orte.length} Ländern` : `in ${e.orte.map(land).join(", ")}`)); }
  else if (fremd) {
    const L = D.laender, da = laenderAn(ort).filter((c) => w.orte.has(c)), cc = da.find((c) => inEuro(landVon().get(c), L.p[c][w.i]) === x.preis) || da[0], land1 = landVon().get(cc);
    if (ort === "laender") f.push(da.length > 1 ? `in ${esc(land(cc))}, dazu ${anzahl(da.length - 1, "weiteres", "weitere")}` : `in ${esc(land(cc))}`); else if (land1.cur !== "EUR") f.push(inLandeswaehrung(land1, L.p[cc][w.i]));
    f.push(w.de ? `in DE ${euro(a.price)}${x.v != null ? ` ${farbig(Math.round((x.v - 1) * 100))}` : ""}` : w.markt ? `in Deutschland nur in ${anzahl(w.markt, "Markt", "Märkten")}` : w.p?.klasse === "ausfuehrung" ? "in Deutschland als andere Ausführung" : "<b>nicht in Deutschland</b>");
    if (L.fs?.[w.id]?.[cc]) f.push(`neu am ${datum(L.fs[w.id][cc])}`);
  } else if (w.angebot) f.push("nur in der Fundgrube");
  else if (w.frueher) f.push(`nicht mehr erhältlich, zuletzt in ${esc(frueherIn(w.id).slice(0, 2).map((y) => land(y.cc)).join(", "))}`);
  else if (!w.de && w.p) { f.push(w.markt ? `in Deutschland nur in ${anzahl(w.markt, "Markt", "Märkten")}` : `${esc(inLaendern(w.p.laender))}`); if (w.p.klasse === "farbe" && !w.markt) f.push("hier nur in anderer Farbe oder Größe"); if (w.p.neuAm) f.push(w.p.ids.some((id) => D.laender.fs?.[id]) ? "<b>neu</b>" : "<b>laut IKEA neu</b>"); }
  else if (a?.weg) f.push(`ausgelistet am ${datum(tag(wegSeit(a)))}`);
  else if (neuInDe(w)) f.push(`<b>neu</b> am ${datum(a.neuAm)}`);
  else if (c && c.am >= vor(30) && c.von) f.push(`${farbig(Math.round((c.auf / c.von - 1) * 100))} am ${datum(c.am)}`);
  if (a?.last && w.de && !z.tag) f.push("<b>letzte Chance</b>");
  if (n && !w.angebot) f.push(`<b>${n} in der Fundgrube</b>`);
  if (x.n > 1) f.push(`${x.n} Farben/Größen`);
  // Eine Kachel hat nur eine Zeile dafür: was beim Wischen zählt
  const kurz = z.tag || fremd || w.de || !w.p ? undefined : w.markt ? `nur in ${anzahl(w.markt, "Markt", "Märkten")}` : w.p.klasse === "farbe" ? "hier andere Farbe/Größe" : esc(inLaendern(w.p.laender));
  return { ziel: w.angebot ? zuAngebot(w.angebot.id) : w.de ? zuArtikel(w.id) : zielVon(w), bild: bildVon(a) || w.x?.[2] || w.angebot?.bild || "", name: w.name, art: w.art, no: w.no, preis: x.preis, ab: x.ab, vorher: w.de && !fremd && !z.tag ? a.prev : 0, fakten: f.join(" · "), kurz };
}

/** Dieselbe Auswahl für die Startseite: gleiche Zahl, gleiche Reihenfolge wie nach dem Antippen */
export function vorschau(auswahl, k) {
  neueRunde(); const vorher = z; z = { ...VORGABE, ...auswahl };
  try { const l = produkte(alleWaren().filter((w) => passt(w, z.ort, z.stand))); return { n: l.length, karten: jeName(l, (x) => x.w.name, k).map(karte), ziel: adresse() }; } finally { z = vorher; }
}
const katFolge = einmal(() => { const m = new Map(); for (const w of alleWaren()) if (w.kat) m.set(w.kat, (m.get(w.kat) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k); });
/** Seit wann Zu- und Abgänge im Ausland vollständig erfasst sind */
const vollSeit = (ccs) => { const l = ccs.map((c) => landVon().get(c)?.full || ""); return !l.length ? "" : l.some((t) => !t) ? "offen" : l.sort().pop(); };
export function teile() {
  const { treffer, Z } = auswerten(), l = produkte(treffer), fremd = z.ort.length === 2 && z.ort !== "de", c = fremd && landVon().get(z.ort), eigene = meineLaender(), voll = z.tag && fremderOrt(z.ort) ? vollSeit(laenderAn(z.ort)) : "";
  const wahl = (k, w, t, rest = {}) => ({ wert: w, text: t, n: Z[k].n(w), an: z[k] === w, ...rest }), ort = (w, t) => wahl("ort", w, t, { immer: true, ...(z.tag ? { n: null } : {}) }), inLand = (cc) => ort(cc, `${flagge(cc)} ${land(cc)}`), nachName = (a, b) => land(a).localeCompare(land(b), "de");
  const st = ([w, t]) => ({ ...wahl("stand", w, t, { immer: !w }), wert: `stand|${w}` }), kurz = staende(z.ort).filter(([w]) => !(z.ort === "ausland" && !z.tag && EINORDNUNG.some(([k]) => k === w)));
  const [nk, nv] = z.nur ? [z.nur.split(":")[0], z.nur.slice(z.nur.indexOf(":") + 1)] : [], nummern = new Set(treffer.map((e) => (e.w || e).id)).size, angebote = z.q ? D.angebote.filter((o) => worte(z.q).every((t) => o.suche.includes(t))).length : 0, alarm = z.q && D.regeln.some((r) => r.alarm && fold(r.alarm.v) === fold(z.q));
  const standWahl = kurz.filter(([w]) => w || z.tag).map(st), technikWahl = TECHNIK.map((t) => ({ ...wahl("technik", t, t), wert: `technik|${t}` })), nurWahl = (k) => [...new Set([...Z.nur.werte(), ...(z.nur ? [z.nur] : [])])].filter((w) => w.startsWith(`${k}:`)).map((w) => ({ wert: w, text: w.slice(k.length + 1), n: Z.nur.n(w), an: z.nur === w }));
  const kats = [[wahl("kat", "", "Alle Kategorien", { immer: true }), ...katFolge().map((k) => wahl("kat", k, kategorieName(k))), wahl("kat", OHNE, "Ohne Kategorie")]], einordnung = EINORDNUNG.find(([k]) => z.ort === "ausland" && k === z.stand);
  const aus = [z.q && { tu: "suchwort", wert: "", text: `„${z.q}“` }, NUR[nk] && { tu: "nur", wert: z.nur, text: `${NUR[nk][0]}: ${nv}` }, z.kat && { tu: "kat", wert: z.kat, text: z.kat === OHNE ? "Ohne Kategorie" : kategorieName(z.kat), art: "schmal" }, einordnung && { tu: "wahl", wert: `stand|${z.stand}`, text: einordnung[1] }].filter(Boolean);
  return {
    summe: `${anzahl(l.length, "Produkt", "Produkte")}<span>, ${zahl(nummern)} Farben und Größen</span>`,
    ort: reihe("ort", "Wo", [[ort("alle", "Weltweit"), ort("ausland", "Nicht in Deutschland"), ort("de", "Deutschland"), ...(meine().length ? [ort("markt", "Meine Märkte")] : []), eigene.length ? ort("laender", "Meine Länder") : { ziel: "#/einstellungen", text: "Meine Länder festlegen", immer: true }, ...[...new Set([...eigene, ...(fremd ? [z.ort] : [])])].sort(nachName).map(inLand)]], "linie"),
    tage: z.tag ? reihe("tag", "Time Machine, Tag", [(tage(z.ort).some((t) => t.tag === z.tag) ? tage(z.ort) : [{ tag: z.tag }, ...tage(z.ort)].sort((a, b) => b.tag.localeCompare(a.tag))).map((t) => wahl("tag", t.tag, new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(`${t.tag}T12:00:00Z`)).replace(".,", ""), { immer: true, ...(z.stand === "bestand" ? { n: null } : {}) }))]) : "",
    hinweise: [gewaehlt(aus), D.luecken.length ? hinweis(`Nicht geladen: ${esc(D.luecken.join(", "))}.`) : "",
      z.q ? `<p class="merken">${[z.ort !== "alle" ? `<button data-tu="ort" data-wert="alle">weltweit suchen</button>` : "", angebote ? `<a href="#/fundgrube?markt=alle&q=${encodeURIComponent(z.q)}">${anzahl(angebote, "Angebot", "Angebote")} in der Fundgrube</a>` : "", alarm ? "Alarm ist aktiv" : z.ort === "alle" && !z.kat && !z.technik && !z.stand && !z.tag && !l.length && !angebote && D.verlauf ? `gibt es noch nirgends: <button data-tu="alarm">Alarm anlegen</button>` : ""].filter(Boolean).join(" · ")}</p>` : "",
      z.tag && fremderOrt(z.ort) && !D.verlauf ? `<p class="still">Änderungen im Ausland laden …</p>` : voll ? `<p class="still">${voll === "offen" ? "Im Ausland sind bisher nur Preisänderungen verlässlich; Zu- und Abgänge folgen, sobald jedes Land einmal vollständig gemessen ist." : `Zu- und Abgänge im Ausland sind seit ${datum(voll)} vollständig erfasst, davor nur Preise.`}</p>` : "",
      c && !z.tag ? `<p class="still">${esc(land(z.ort))}: Stand ${datum(tag(c.updated))}, umgerechnet nach EZB-Kurs</p>` : ""].join(""),
    kat: reihe("kat", "Kategorie", kats, "senkrecht"),
    wahl: merkmale(filterknopf(offen, true), reihe("wahl", "Merkmale", z.tag ? [standWahl, technikWahl] : [technikWahl, standWahl])),
    feld: feld(offen, [["Merkmale", reihe("wahl", "Merkmale", z.tag ? [standWahl, technikWahl] : [technikWahl, standWahl], "breit"), "schmal"], ["Designer", langeReihe("nur", "Designer", nurWahl("des"), offen === "designer" || ganz.includes("Designer"))], ["Kollektion", langeReihe("nur", "Kollektion", nurWahl("koll"), ganz.includes("Kollektion"))], ["Kategorie", reihe("kat", "Kategorie", kats, "breit"), "schmal"], ["Art", z.ort === "ausland" && !z.tag ? reihe("wahl", "Art", [EINORDNUNG.map(st)], "breit") : ""], ["Land", reihe("ort", "Land", [(D.laender?.countries || []).map((x) => x.cc).sort(nachName).map(inLand)], "breit")]]),
    sort: `<div class="leiste">${reiter("sort", "Sortieren", [["neu", z.tag || ["guenstiger", "teurer"].includes(z.stand) ? "Größte" : !fremderOrt(z.ort) ? "Geändert" : "Neueste"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["name", "Name"], ...(z.ort === "de" ? [["bewertet", "Beliebt"]] : [])], z.sort)}${zeitknopf(!!z.tag)}${darstellung("sort")}</div>`,
    liste: l.length ? liste(l.slice(0, gezeigt).map(karte), herzen(), alsKacheln("sort")) : leer(z.tag ? "An diesem Tag ist dazu keine Änderung erfasst." : "Dazu gibt es nichts. Tippe eine Auswahl noch einmal an, um sie zu entfernen."),
    mehr: mehr(Math.min(gezeigt, l.length), l.length, SCHRITT),
  };
}

const setze = (k) => (w) => { z[k] = z[k] === w ? "" : w; gezeigt = SCHRITT; };
export const tu = {
  ort(w) { z.stand = z.tag ? z.stand : standDort(w); z.ort = w; if (z.sort === "bewertet" && w !== "de") z.sort = "neu"; gezeigt = SCHRITT; nachladen(); },
  zeit() { neueRunde(); z.tag = z.tag ? "" : tage(z.ort)[0]?.tag || HEUTE; z.stand = ""; gezeigt = SCHRITT; nachladen(); },
  filter(w) { offen = filterWechsel(offen, w); ganz = ""; }, suchwort() { z.q = ""; document.querySelector("[data-suche]").value = ""; gezeigt = SCHRITT; },
  tag(w) { z.tag = w; gezeigt = SCHRITT; }, kat: setze("kat"), nur: setze("nur"), alleWerte(w) { ganz += `|${w}`; }, wahl(w) { const [k, v] = w.split("|"); setze(k)(v); nachladen(); }, sort(w) { z.sort = w; gezeigt = SCHRITT; }, ansicht(w) { setzeDarstellung("sort", w); }, mehr() { gezeigt += SCHRITT; },
  async alarm() { await speichereRegeln({ dazu: [{ id: neueId(), name: `Alarm: ${z.q}`, enabled: true, notify: true, keywords: [z.q], alarm: { v: z.q, since: HEUTE } }] }); melde(`Alarm für „${esc(z.q)}“ angelegt.`); },
};

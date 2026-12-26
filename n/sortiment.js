// Neubau, Seite Sortiment: Deutschland, jedes andere Land, nur im Ausland, alles zusammen (Suche) und frühere Tage. Eine Liste, dieselben Filter.
import { HEUTE, esc, zahl, anzahl, euro, fold, melde, tag } from "./basis.js?v=9ead8ce";
import { D, TECHNIK, einmal, herzen, inMaerkten, letzteAenderung, verlauf, wegSeit, neueId, speichereRegeln, kategorieZu, technikVon } from "./daten.js?v=9ead8ce";
import { worte, jeName, ausAdresse, alsAdresse } from "./filter.js?v=9ead8ce";
import { EUROPA, kategorieName, land, flagge, vor, inEuro, inLandeswaehrung, vergleichbar, lateinisch, artIn, auslandNach, KLASSEN, RANG, bildVon, prozent, suchtext, suchtextAusland, angebotsNach } from "./waren.js?v=9ead8ce";
import { zuArtikel, zielVon, zuAngebot, inLaendern } from "./karten.js?v=9ead8ce";
import { suchfeld, reihe, reiter, hinweis, leer, liste, mehr, alsKacheln, darstellung, setzeDarstellung } from "./bausteine.js?v=9ead8ce";

export const titel = "Sortiment";
const VORGABE = { ort: "de", tag: "", stand: "", kat: "", technik: "", nur: "", sort: "neu", q: "" }, SCHRITT = innerWidth < 700 ? 40 : 120, OHNE = "ohne";
let z = { ...VORGABE }, gezeigt = SCHRITT;
export function oeffne(p, shown) { z = ausAdresse(p, VORGABE); if (z.tag && !tage().some((t) => t.tag === z.tag)) z.tag = tage()[0]?.tag || ""; if (z.tag) z.ort = "de"; if (!alleOrte().includes(z.ort)) z.ort = "de"; if (!staende(z.ort).some(([w]) => w === z.stand)) z.stand = ""; gezeigt = Math.max(SCHRITT, shown || 0); }
export const lage = () => gezeigt;
export const adresse = () => alsAdresse("sortiment", z, VORGABE);
export const suche = (text) => { z.q = text.trim(); gezeigt = SCHRITT; };
export const neuGeladen = () => {};
export const geruest = () => `<div class="titel"><div><h1>Sortiment</h1><p data-teil="summe"></p></div>${suchfeld(z.q, "Im Sortiment suchen")}</div>
  <div data-teil="hinweise"></div><div data-teil="ort"></div><div data-teil="tage"></div>
  <div class="spalten"><aside data-teil="kat"></aside><div><div data-teil="wahl"></div><div data-teil="sort"></div><div data-teil="liste"></div><div data-teil="mehr"></div></div></div>`;

/* ---------- Jede Artikelnummer genau einmal, egal wo es sie gibt ---------- */
const alleWaren = einmal(() => {
  const L = D.laender, A = auslandNach(), nr = new Map(), l = [], nummer = (k) => nr.get(k) ?? nr.set(k, nr.size).get(k);
  const dazu = (id, a) => {
    const i = L?.pos.get(id), x = L?.x?.[id], de = !!a && !a.huelle && !a.weg, p = de ? null : A.get(id) || null, orte = i == null ? [] : L.countries.filter((c) => L.p[c.cc]?.[i] != null).map((c) => c.cc);
    if (!(a && !a.huelle) && !orte.length) return;
    const da = a && !a.huelle ? a : null, set = !!a?.istSet || id[0] === "s"; if (set && !da) return;
    l.push({ id, i, a: da, x, p, de, set, orte: new Set(set ? [] : orte), kat: kategorieZu(id), technik: technikVon(id), name: da ? da.name : lateinisch(x?.[0]) || id, art: da ? da.kind : artIn(x), no: id.replace(/^s/, ""),
      kD: da ? nummer(`d${da.produkt}`) : -1, kA: nummer(p ? `a${p.k}` : da ? `d${da.produkt}` : `n${id}`), markt: de ? 0 : inMaerkten(id) || 0, suche: `${da ? suchtext(da) : ""} ${p ? suchtextAusland(p) : ""}` });
  };
  for (const a of D.artikel.values()) dazu(a.id, a);
  for (const id of L?.ids || []) if (id[0] !== "s" && !D.artikel.has(id)) dazu(id, null);
  // Angebote zu Nummern, die in keinem Sortiment stehen: nur bei „Überall“
  for (const [no, os] of angebotsNach()) if (no && !D.nummern.has(no) && !L?.pos.has(no) && !L?.pos.has(`s${no}`)) { const o = os[0]; l.push({ id: no, i: null, a: null, x: null, p: null, de: false, orte: new Set(), kat: o.kat, technik: o.technik, name: o.name, art: o.art, no, kD: -1, kA: nummer(`o${no}`), markt: 0, angebot: o, suche: o.suche }); }
  l.anzahl = nr.size; return l;
});
const schluessel = (w, ort) => (ort === "de" ? w.kD : w.de ? w.kD : w.kA);
const alleOrte = () => ["de", "ausland", "alle", ...(D.laender?.countries || []).map((c) => c.cc)];

/* ---------- Was an einem Ort zur Wahl steht ---------- */
const DE = [["", "Im Sortiment"], ["neu", "Neu"], ["gesenkt", "Preis gesenkt"], ["erhoeht", "Preis erhöht"], ["reduziert", "Reduziert"], ["letzte", "Letzte Chance"], ["weg", "Ausgelistet"], ["sets", "Sets"]];
const TAG = [["", "Alle Änderungen"], ["neu", "Neue Produkte"], ["farbe", "Neue Farben und Größen"], ["gesenkt", "Preis gesenkt"], ["erhoeht", "Preis erhöht"], ["weg", "Ausgelistet"], ["bestand", "Ganzes Sortiment an diesem Tag"]];
const AUSLAND = [["", "Nicht in Deutschland"], ["neu", "Zuletzt neu"], ["europa", "Neu in Europa"], ...KLASSEN.map(([k, t]) => [k, t[0].toUpperCase() + t.slice(1)])];
const LAND = [["", "Alles"], ["neu", "Neu"], ["nurdort", "Nicht in Deutschland"], ["auchde", "Auch in Deutschland"], ["guenstiger", "Günstiger als in DE"], ["teurer", "Teurer als in DE"]];
const ALLES = [["", "Alles"], ["neu", "Neu"], ["weg", "Nicht mehr erhältlich"]];
const staendeHeute = (ort) => (ort === "de" ? DE : ort === "ausland" ? AUSLAND : ort === "alle" ? ALLES : LAND), staende = (ort) => (z.tag ? TAG : staendeHeute(ort));
/** Diese Auswahl gilt nach dem Wechsel zu einem Ort, wenn es sie dort gibt */
const standDort = (ort) => (staendeHeute(ort).some(([s]) => s === z.stand) ? z.stand : "");
const preisIn = (w, cc) => { const L = D.laender, e = w.i == null ? null : inEuro(L.countries.find((c) => c.cc === cc), L.p[cc][w.i]); return e != null && e >= 0.05 ? e : null; };
const verhaeltnis = (w, cc) => { if (!w.de) return null; const e = preisIn(w, cc); return vergleichbar(e, w.a.price) ? e / w.a.price : null; };
const kuerzlich = (w, richtung) => { const c = w.de && letzteAenderung(w.a); return !!c && c.am >= vor(30) && (richtung < 0 ? c.auf < c.von : c.auf > c.von); };
const neuInDe = (w) => w.de && !!w.a.neuAm && w.a.neuAm >= vor(30);
/** Gehört die Ware zu diesem Ort und dieser Auswahl? */
function passt(w, ort, s) {
  if (w.set) return ort === "de" && s === "sets" && w.de;
  if (ort === "de") return !w.a || s === "sets" ? false : s === "weg" ? w.a.weg : w.de && (!s || (s === "neu" ? neuInDe(w) : s === "gesenkt" ? kuerzlich(w, -1) : s === "erhoeht" ? kuerzlich(w, 1) : s === "reduziert" ? !!w.a.prev : !!w.a.last));
  if (ort === "ausland") return !!w.p && !w.p.maerkte && (s === "neu" || s === "europa" ? !!w.p.neuAm && w.p.klasse !== "ausfuehrung" && (s === "neu" || w.p.neuIn.some((cc) => EUROPA.has(cc))) : s ? w.p.klasse === s : w.p.klasse !== "ausfuehrung");
  if (ort === "alle") return s === "weg" ? !w.de && !w.orte.size && !!w.a?.weg : (w.de || w.orte.size > 0 || !!w.angebot) && (!s || neuInDe(w) || !!w.p?.neuAm);
  if (!w.orte.has(ort)) return false;
  if (!s) return true;
  if (s === "neu") return !!D.laender.fs?.[w.id]?.[ort];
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
const tage = einmal(() => [...ereignisse()].map(([t, l]) => ({ tag: t, l })).sort((a, b) => b.tag.localeCompare(a.tag)));
/** Zahl der Änderungen eines Tages, mit Sets, für die Prüfung gegen die bisherige App */
const mitSets = einmal(() => ereignisseVon(alleWaren().filter((w) => w.a)));
export const amTag = (t) => { const l = mitSets().get(t) || [], n = (...k) => l.filter((e) => k.includes(e.was)).length; return [n("neu"), n("farbe"), n("gesenkt", "erhoeht"), n("weg")]; };
const preisAm = (a, t) => { let v = verlauf(a)[0]?.[1]; for (const [d, p] of verlauf(a)) if (tag(d) <= t && p != null) v = p; return v; };
const bestandAm = (t) => alleWaren().filter((w) => w.a && !w.set && tag(w.a.neuAm || w.a.first_seen) <= t && (!w.a.weg || tag(wegSeit(w.a)) > t)).map((w) => ({ w, was: "bestand", preis: preisAm(w.a, t) }));

/* ---------- Auswerten: ein Durchgang, gezählt werden Produkte ---------- */
const NUR = { des: ["Design", (w, v) => (D.merkmale?.personen.get(w.id) || []).includes(v)], serie: ["Serie", (w, v) => !!w.a?.serien.includes(v)], koll: ["Kollektion", (w, v) => !!w.a?.kollektionen.includes(v)], farbe: ["Farbe", (w, v) => w.a?.col.split(/\s*[,/]\s*/)[0] === v], mat: ["Material", (w, v) => D.merkmale?.material.get(w.id) === v], bereich: ["Bereich", (w, v) => !!w.a?.cat && (w.a.cat === v || w.a.cat.startsWith(`${v} › `))] };
function zaehler() { const m = new Map(), n = alleWaren().anzahl; return { dazu(k, p) { let e = m.get(k); if (!e) m.set(k, (e = { da: new Uint8Array(n), n: 0 })); if (!e.da[p]) { e.da[p] = 1; e.n++; } }, n: (k) => m.get(k)?.n || 0, werte: () => [...m.keys()] }; }
function auswerten() {
  const w0 = worte(z.q), [nk, nv] = z.nur ? [z.nur.split(":")[0], z.nur.slice(z.nur.indexOf(":") + 1)] : [], nur = NUR[nk]?.[1], st = staende(z.ort).map((x) => x[0]), Z = { ort: zaehler(), stand: zaehler(), kat: zaehler(), technik: zaehler(), tag: zaehler() }, treffer = [], orte = alleOrte().map((o) => [o, standDort(o)]);
  const text = (w) => w0.every((t) => w.suche.includes(t)) && (!nur || nur(w, nv)), kat = (w) => !z.kat || (w.kat || OHNE) === z.kat, technik = (w) => !z.technik || w.technik.includes(z.technik);
  const sammle = (e, w, k, drin, standDrin) => {
    const gk = kat(w), gt = technik(w);
    if (gk && gt) for (const s of st) if (standDrin(s)) Z.stand.dazu(s, k);
    if (!drin) return;
    if (gt) { Z.kat.dazu("", k); Z.kat.dazu(w.kat || OHNE, k); } if (gk) for (const t of w.technik) Z.technik.dazu(t, k);
    if (gk && gt) treffer.push(e);
  };
  if (z.tag) {
    for (const t of tage()) for (const e of t.l) if (text(e.w) && kat(e.w) && technik(e.w) && (!z.stand || z.stand === "bestand" || e.was === z.stand)) Z.tag.dazu(t.tag, e.w.kD);
    for (const e of [...(tage().find((t) => t.tag === z.tag)?.l || []), ...bestandAm(z.tag)]) if (text(e.w)) sammle(e, e.w, e.w.kD, e.was === z.stand || (!z.stand && e.was !== "bestand"), (s) => e.was === s || (!s && e.was !== "bestand"));
  }
  for (const w of alleWaren()) {
    if (!text(w)) continue;
    if (!z.tag) sammle(w, w, schluessel(w, z.ort), passt(w, z.ort, z.stand), (s) => passt(w, z.ort, s));
    if (kat(w) && technik(w)) for (const [o, s] of orte) if (o.length > 2 || o === "de" || w.orte.has(o)) if (passt(w, o, s)) Z.ort.dazu(o, schluessel(w, o));
  }
  return { treffer, Z };
}

/* ---------- Produkte ---------- */
const zeit = (w) => (z.ort === "de" ? letzteAenderung(w.a)?.am || w.a.neuAm || "" : z.ort === "ausland" ? w.p.neuAm : z.ort === "alle" ? [w.a?.neuAm, w.p?.neuAm].filter(Boolean).sort().pop() || "" : D.laender.fs?.[w.id]?.[z.ort] || "");
function produkte(treffer) {
  const g = new Map(), ort = z.ort, fremd = ort.length === 2 && ort !== "de";
  for (const e of treffer) { const w = e.w || e, k = schluessel(w, ort); (g.get(k) || g.set(k, []).get(k)).push(e); }
  const l = [...g.values()].map((es) => {
    const ws = es.map((e) => e.w || e), preise = z.tag ? es.map((e) => e.preis) : ws.flatMap((w) => (fremd ? [preisIn(w, ort)] : w.a && (w.de || ort === "de" || !w.p) ? [w.a.price] : w.p ? w.p.euro : w.angebot ? [w.angebot.preis] : [])).filter((x) => x != null);
    const preis = preise.length ? Math.min(...preise) : null, i = z.tag ? es.findIndex((e) => e.preis === preis) : ws.findIndex((w) => (fremd ? preisIn(w, ort) : w.a?.price) === preis), w = ws[Math.max(i, 0)];
    return { e: es[Math.max(i, 0)], w, n: w.p && !fremd && !w.de && ort !== "de" ? w.p.ids.length : new Set(ws.map((x) => x.id)).size, preis, ab: preise.some((x) => x !== preis), am: ws.map(zeit).sort().pop() || "", v: fremd ? verhaeltnis(w, ort) : null, ausland: preise };
  });
  const S = { preis: (a, b) => (a.preis ?? 1e9) - (b.preis ?? 1e9), teuer: (a, b) => (b.preis ?? -1) - (a.preis ?? -1), name: (a, b) => a.w.name.localeCompare(b.w.name, "de") || a.w.art.localeCompare(b.w.art, "de"), bewertet: (a, b) => (b.w.a?.rcount || 0) - (a.w.a?.rcount || 0),
    neu: (a, b) => (fremd && ["guenstiger", "teurer"].includes(z.stand) ? (z.stand === "teurer" ? -1 : 1) * ((a.v ?? 1) - (b.v ?? 1)) : 0) || (z.tag ? weite(b.e) - weite(a.e) : 0) || (ort === "ausland" && ["", "neu", "europa"].includes(z.stand) ? RANG[a.w.p.klasse] - RANG[b.w.p.klasse] : 0) || b.am.localeCompare(a.am) || b.w.orte.size - a.w.orte.size };
  return l.sort(S[z.sort] || S.neu);
}
const weite = (e) => (e.was === "neu" ? 3 : e.was === "farbe" ? 2 : e.von ? Math.min(1.9, Math.abs(e.preis / e.von - 1)) : 0);
const datum = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`;
const farbig = (p) => `<b class="${p < 0 ? "gut" : p > 0 ? "teurer" : ""}">${prozent(p)}</b>`;
function karte(x) {
  const { w, e } = x, a = w.a, ort = z.ort, fremd = ort.length === 2 && ort !== "de", f = [], n = (angebotsNach().get(w.no) || []).length, c = a && letzteAenderung(a);
  if (z.tag && e.was !== "bestand") f.push(e.von ? `${farbig(Math.round((e.preis / e.von - 1) * 100))} vorher ${euro(e.von)}` : `<b>${{ neu: "neues Produkt", farbe: "neue Farbe oder Größe", weg: "ausgelistet" }[e.was]}</b>`);
  else if (fremd) {
    const L = D.laender, land1 = L.countries.find((y) => y.cc === ort);
    if (land1.cur !== "EUR") f.push(inLandeswaehrung(land1, L.p[ort][w.i]));
    f.push(w.de ? `in DE ${euro(a.price)}${x.v != null ? ` ${farbig(Math.round((x.v - 1) * 100))}` : ""}` : w.markt ? `in Deutschland nur in ${anzahl(w.markt, "Markt", "Märkten")}` : w.p?.klasse === "ausfuehrung" ? "in Deutschland als andere Ausführung" : "<b>nicht in Deutschland</b>");
    if (L.fs?.[w.id]?.[ort]) f.push(`neu am ${datum(L.fs[w.id][ort])}`);
  } else if (w.angebot) f.push("nur in der Fundgrube");
  else if (!w.de && w.p) { f.push(w.markt ? `in Deutschland nur in ${anzahl(w.markt, "Markt", "Märkten")}` : `${esc(inLaendern(w.p.laender))}`); if (w.p.neuAm) f.push("<b>neu</b>"); }
  else if (a?.weg) f.push(`ausgelistet am ${datum(tag(wegSeit(a)))}`);
  else if (neuInDe(w)) f.push(`<b>neu</b> am ${datum(a.neuAm)}`);
  else if (c && c.am >= vor(30) && c.von) f.push(`${farbig(Math.round((c.auf / c.von - 1) * 100))} am ${datum(c.am)}`);
  if (a?.last && w.de && !z.tag) f.push("<b>letzte Chance</b>");
  if (x.n > 1) f.push(`${x.n} Farben/Größen`);
  if (n && !w.angebot) f.push(`<b>${n} in der Fundgrube</b>`);
  return { ziel: w.angebot ? zuAngebot(w.angebot.id) : w.de ? zuArtikel(w.id) : zielVon(w), bild: bildVon(a) || w.x?.[2] || w.angebot?.bild || "", name: w.name, art: w.art, no: w.no, preis: x.preis, ab: x.ab, vorher: w.de && !fremd && !z.tag ? a.prev : 0, fakten: f.join(" · ") };
}

/** Dieselbe Auswahl für die Startseite: gleiche Zahl, gleiche Reihenfolge wie nach dem Antippen */
export function vorschau(auswahl, k) {
  const vorher = z; z = { ...VORGABE, ...auswahl };
  try { const l = produkte(alleWaren().filter((w) => passt(w, z.ort, z.stand))); return { n: l.length, karten: jeName(l, (x) => x.w.name, k).map(karte), ziel: adresse() }; } finally { z = vorher; }
}
const katFolge = einmal(() => { const m = new Map(); for (const w of alleWaren()) if (w.kat) m.set(w.kat, (m.get(w.kat) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]).map(([k]) => k); });
export function teile() {
  const { treffer, Z } = auswerten(), l = produkte(treffer), fremd = z.ort.length === 2 && z.ort !== "de", c = fremd && D.laender.countries.find((x) => x.cc === z.ort);
  const wahl = (k, w, t, rest = {}) => ({ wert: w, text: t, n: Z[k].n(w), an: z[k] === w, ...rest }), ort = (w, t) => ({ ...wahl("ort", w, t, { immer: true }), an: !z.tag && z.ort === w });
  const [nk, nv] = z.nur ? [z.nur.split(":")[0], z.nur.slice(z.nur.indexOf(":") + 1)] : [], nummern = new Set(treffer.map((e) => (e.w || e).id)).size, angebote = z.q ? D.angebote.filter((o) => worte(z.q).every((t) => o.suche.includes(t))).length : 0, alarm = z.q && D.regeln.some((r) => r.alarm && fold(r.alarm.v) === fold(z.q));
  return {
    summe: `${anzahl(l.length, "Produkt", "Produkte")}<span>, ${zahl(nummern)} Artikelnummern</span>`,
    hinweise: [D.luecken.length ? hinweis(`Nicht geladen: ${esc(D.luecken.join(", "))}.`) : "", NUR[nk] ? `<p class="merken">${NUR[nk][0]}: <b>${esc(nv)}</b> <button data-tu="nur">aufheben</button></p>` : "",
      z.q ? `<p class="merken">„${esc(z.q)}“${z.ort !== "alle" ? ` · <button data-tu="ort" data-wert="alle">überall suchen</button>` : ""}${angebote ? ` · <a href="#/fundgrube?markt=alle&q=${encodeURIComponent(z.q)}">${anzahl(angebote, "Angebot", "Angebote")} in der Fundgrube</a>` : ""}${alarm ? " · Alarm ist aktiv" : z.ort === "alle" && !z.kat && !z.technik && !z.stand && !l.length && !angebote ? ` · gibt es noch nirgends: <button data-tu="alarm">Alarm anlegen</button>` : ""}</p>` : "",
      c ? `<p class="still">${esc(land(z.ort))}: Stand ${datum(tag(c.updated))}, umgerechnet nach EZB-Kurs</p>` : ""].join(""),
    ort: reihe("ort", "Wo", [[ort("de", "Deutschland"), ort("ausland", "Nur im Ausland"), ort("alle", "Überall"), { wert: "tage", text: "Frühere Tage", n: tage().length, an: !!z.tag }], (D.laender?.countries || []).map((x) => ort(x.cc, `${flagge(x.cc)} ${land(x.cc)}`)).sort((a, b) => land(a.wert).localeCompare(land(b.wert), "de"))], "linie"),
    tage: z.tag ? reihe("tag", "Tag", [tage().map((t) => wahl("tag", t.tag, new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(new Date(`${t.tag}T12:00:00Z`)).replace(".,", "")))]) : "",
    kat: reihe("kat", "Kategorie", [[wahl("kat", "", "Alle Kategorien", { immer: true }), ...katFolge().map((k) => wahl("kat", k, kategorieName(k))), wahl("kat", OHNE, "Ohne Kategorie")]], "senkrecht"),
    wahl: reihe("wahl", "Merkmale", [staende(z.ort).map(([w, t]) => ({ ...wahl("stand", w, t, { immer: !w }), wert: `stand|${w}` })), TECHNIK.map((t) => ({ ...wahl("technik", t, t), wert: `technik|${t}` }))]),
    sort: `<div class="leiste">${reiter("sort", "Sortieren", [["neu", z.tag || ["guenstiger", "teurer"].includes(z.stand) ? "Größte" : z.ort === "de" ? "Geändert" : "Neueste"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["name", "Name"], ...(z.ort === "de" ? [["bewertet", "Beliebt"]] : [])], z.sort)}${darstellung("sort")}</div>`,
    liste: l.length ? liste(l.slice(0, gezeigt).map(karte), herzen(), alsKacheln("sort")) : leer("Dazu gibt es nichts. Tippe eine Auswahl noch einmal an, um sie zu entfernen."),
    mehr: mehr(Math.min(gezeigt, l.length), l.length, SCHRITT),
  };
}

const setze = (k) => (w) => { z[k] = z[k] === w ? "" : w; gezeigt = SCHRITT; };
export const tu = {
  ort(w) { const vorher = z.tag ? "tage" : z.ort; z.tag = w === "tage" ? tage()[0]?.tag || "" : ""; z.ort = w === "tage" ? "de" : w; if (vorher !== w) z.stand = z.tag ? "" : standDort(z.ort); if (z.sort === "bewertet" && z.ort !== "de") z.sort = "neu"; gezeigt = SCHRITT; },
  tag(w) { z.tag = w; gezeigt = SCHRITT; }, kat: setze("kat"), nur() { z.nur = ""; }, wahl(w) { const [k, v] = w.split("|"); setze(k)(v); }, sort(w) { z.sort = w; gezeigt = SCHRITT; }, ansicht(w) { setzeDarstellung("sort", w); }, mehr() { gezeigt += SCHRITT; },
  async alarm() { await speichereRegeln({ dazu: [{ id: neueId(), name: `Alarm: ${z.q}`, enabled: true, notify: true, keywords: [z.q], alarm: { v: z.q, since: HEUTE } }] }); melde(`Alarm für „${esc(z.q)}“ angelegt.`); },
};

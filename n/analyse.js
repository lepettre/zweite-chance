// Neubau, Seite Analyse: vier Fragen, je Frage zuerst die Antwort in einem Satz, dann die Zahlen mit Namen. Alles antippbar.
import { esc, zahl, anzahl, tageBis, euro, tag } from "./basis.js?v=3577439";
import { D, einmal, herzen, meine, meineLaender, marktName, TECHNIK, technikVon, kategorieZu, ladeArchiv, inMaerkten } from "./daten.js?v=3577439";
import { ausAdresse, alsAdresse, weltweit } from "./filter.js?v=3577439";
import { land, flagge, kategorieName, laenderVon, vergleichbar, klasse, RANG, fehltHier, auslandNach, lateinisch, artIn, bildVon, ware } from "./waren.js?v=3577439";
import { zuArtikel, warenKarte } from "./karten.js?v=3577439";
import { punktreihe, balken } from "./bilder.js?v=3577439";
import { filterknopf, filterWechsel, merkmale, feld, gewaehlt, reihe, unterseiten, liste, leer, alsKacheln, darstellung, setzeDarstellung, mehr } from "./bausteine.js?v=3577439";

export const titel = "Analyse";
const FRAGEN = [["neu", "Neu", "Was ist neu und wo zuerst?"], ["preise", "Preise", "Was kostet es wo?"], ["sortiment", "Sortiment", "Woraus besteht das Sortiment?"], ["fundgrube", "Fundgrube", "Was läuft in der Fundgrube?"]];
const VORGABE = { frage: "neu", kat: "", technik: "", land: "" }, OHNE = "ohne", SCHRITT = innerWidth < 700 ? 20 : 48;
let z = { ...VORGABE }, gezeigt = SCHRITT, offen = "";
export function oeffne(p, shown) { z = ausAdresse(p, VORGABE); if (!FRAGEN.some(([f]) => f === z.frage)) z.frage = "neu"; gezeigt = Math.max(SCHRITT, shown || 0); if (!D.archiv) ladeArchiv().then(() => document.dispatchEvent(new Event("nachgeladen"))); }
export const lage = () => gezeigt;
export const adresse = () => alsAdresse("analyse", z, VORGABE);
export const suche = weltweit;
export const neuGeladen = () => { ladeArchiv().then(() => document.dispatchEvent(new Event("nachgeladen"))); };
export const geruest = () => `<h1 class="vorlesen">Analyse</h1><div data-teil="frage"></div><h2 class="vorlesen" data-teil="wort"></h2><p class="vorlesen" data-teil="summe"></p><div data-teil="technik"></div><div data-teil="kat"></div><div data-teil="antwort"></div><div class="umfeld" data-teil="bilder"></div><div data-teil="liste"></div><div data-teil="mehr"></div>`;

const mitte = (l, p = 0.5) => { if (!l.length) return null; const s = l.slice().sort((a, b) => a - b), i = (s.length - 1) * p, u = Math.floor(i); return s[u] + (s[Math.min(u + 1, s.length - 1)] - s[u]) * (i - u); };
const block = (name, unter, inhalt) => `<section><h2>${esc(name)}</h2><p class="still">${unter}</p>${inhalt}</section>`;
let ganz = "";
/** Lange Ränge: die ersten sieben und alles Eigene, der Rest auf Wunsch */
const rang = (k, zeilen, eigene = () => false) => (ganz === k || zeilen.length <= 8 ? balken(zeilen) : `${balken(zeilen.filter((x, i) => i < 7 || eigene(x)), Math.max(...zeilen.map((x) => x.n)))}<p class="merken"><button data-tu="ganz" data-wert="${k}">alle ${zeilen.length} zeigen</button></p>`);
const satz = (html) => `<p class="antwort">${html}</p>`;
const fahne = (cc) => `${flagge(cc)} ${cc === "de" ? "Deutschland" : land(cc)}`;
const zaehle = (l, f) => { const m = new Map(); for (const x of l) for (const k of [f(x)].flat()) m.set(k, (m.get(k) || 0) + 1); return [...m].sort((a, b) => b[1] - a[1]); };
const inDe = (a) => !!a && !a.huelle && !a.weg, da = (x) => (!z.kat || (x.kat || OHNE) === z.kat) && (!z.technik || x.technik.includes(z.technik));
/** Kategorie und Technik mit Trefferzahl, gezählt wie die Seite selbst zählt */
function filter(alle, schluessel = (x) => x) {
  const n = (f) => new Set(alle.filter(f).map(schluessel)).size, kat = (x) => !z.kat || (x.kat || OHNE) === z.kat, technik = (x) => !z.technik || x.technik.includes(z.technik), kats = [...new Set(alle.map((x) => x.kat || OHNE))];
  return { kat: feld(offen, [["Kategorie", reihe("kat", "Kategorie", [[{ wert: "", text: "Alle Kategorien", n: n(technik), an: !z.kat, immer: true }, ...kats.map((k) => ({ wert: k, text: k === OHNE ? "Ohne Kategorie" : kategorieName(k), n: n((x) => technik(x) && (x.kat || OHNE) === k), an: z.kat === k })).sort((a, b) => (a.wert === OHNE) - (b.wert === OHNE) || b.n - a.n)]], "breit")]]) + gewaehlt(z.kat ? [{ tu: "kat", wert: z.kat, text: z.kat === OHNE ? "Ohne Kategorie" : kategorieName(z.kat) }] : []),
    technik: merkmale(filterknopf(offen), reihe("technik", "Technik", [TECHNIK.map((t) => ({ wert: t, text: t, n: n((x) => kat(x) && x.technik.includes(t)), an: z.technik === t }))])) };
}
const mehrsprachig = (id) => { const a = D.artikel.get(id), x = D.laender?.x?.[id]; return a && !a.huelle ? { name: a.name, art: a.kind, bild: bildVon(a) } : { name: lateinisch(x?.[0]) || id, art: artIn(x), bild: x?.[2] || "" }; };

/* ---------- 1. Neu ---------- */
const neuling = (id, orte) => { const a = D.artikel.get(id), hier = inDe(a); return { id, orte, hier, kl: hier || inMaerkten(id) ? "de" : klasse(id), kat: kategorieZu(id), technik: technikVon(id) }; };
/** Artikelnummern, die nach dem Startbestand eines Landes zum ersten Mal auftauchten: { id, orte: [[cc, Tag]] } */
export const erschienen = einmal(() => Object.entries(D.laender?.fs || {}).filter(([id]) => id[0] !== "s").map(([id, m]) => {
  const a = D.artikel.get(id), orte = Object.entries({ ...m, ...(a && !a.huelle && a.neuAm ? { de: a.neuAm } : {}) }).sort((x, y) => x[1].localeCompare(y[1]));
  return neuling(id, orte);
}).concat([...D.artikel.values()].filter((a) => a.neuAm && !a.huelle && a.id[0] !== "s" && !laenderVon(a.id).length && !D.laender?.fs?.[a.id]).map((a) => neuling(a.id, [["de", a.neuAm]]))));
/** Farben und Größen desselben Produkts zusammen, je Land der früheste Tag */
const schluesselVon = (id) => { const a = D.artikel.get(id); return inDe(a) ? `d${a.produkt}` : auslandNach().get(id)?.k || id; };
const neueProdukte = einmal(() => { const g = new Map(); for (const x of erschienen()) { const k = schluesselVon(x.id); (g.get(k) || g.set(k, []).get(k)).push(x); }
  return [...g.values()].map((l) => { const m = new Map(); for (const [cc, t] of l.flatMap((x) => x.orte)) if (!m.has(cc) || t < m.get(cc)) m.set(cc, t);
    const orte = [...m].sort((a, b) => a[1].localeCompare(b[1])), erst = l.find((x) => x.orte[0][1] === orte[0][1]) || l[0];
    return { ...erst, orte, hier: l.some((x) => x.hier), kl: l.some((x) => x.kl === "de") ? "de" : l.map((x) => x.kl).sort((a, b) => RANG[a] - RANG[b])[0], technik: [...new Set(l.flatMap((x) => x.technik))] }; }); });
const spaeter = einmal(() => [...D.artikel.values()].filter((a) => a.neuAm && inDe(a) && a.id[0] !== "s" && !D.laender?.fs?.[a.id] && laenderVon(a.id).length).map((a) => ({ id: a.id, kat: kategorieZu(a.id), technik: technikVon(a.id) })));
function neues() {
  const alle = neueProdukte(), l = alle.filter(da), viele = l.filter((x) => x.orte.length > 1), einzeln = erschienen().filter(da).filter((x) => x.orte.length > 1), zuerst = zaehle(viele, (x) => x.orte.filter((o) => o[1] === x.orte[0][1]).map((o) => o[0])), abstand = einzeln.flatMap((x) => x.orte.filter((o) => o[1] !== x.orte[0][1]).map((o) => tageBis(x.orte[0][1], o[1])));
  const nichtHier = l.filter((x) => !x.hier && fehltHier(x.kl)), je = zaehle(l, (x) => x.orte.map((o) => o[0])), tage = abstand.length ? Math.round(mitte(abstand)) : null;
  const wahlen = [["mehrere", "in mehreren Ländern", (x) => x.orte.length > 1], ["nichtde", "noch nicht in Deutschland", (x) => nichtHier.includes(x)], ...je.map(([cc]) => [cc, fahne(cc), (x) => x.orte.some((o) => o[0] === cc)])], passt = wahlen.find((w) => w[0] === z.land)?.[2] || (() => true);
  const sort = l.filter(passt).sort((a, b) => b.orte[0][1].localeCompare(a.orte[0][1]) || b.orte.length - a.orte.length), kurz = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`;
  return { ...filter(alle),
    antwort: satz(`<b>${anzahl(l.length, "Produkt", "Produkte")}</b> sind neu erschienen, ganz neu oder in neuer Farbe oder Größe, ${zahl(viele.length)} davon in mehreren Ländern${tage != null ? `, das nächste Land folgt meist nach <b>${anzahl(tage, "Tag", "Tagen")}</b>` : ""}. ${zahl(nichtHier.length)} gibt es noch nicht in Deutschland. ${zahl(new Set(spaeter().filter(da).map((x) => D.artikel.get(x.id).produkt)).size)} weitere sind neu in Deutschland, waren aber anderswo schon zu haben.`),
    summe: `${zahl(l.length)} Produkte, neu seit ${tag(D.ersterTag).split("-").reverse().join(".")}`,
    bilder: (viele.length < 5 ? "" : block("Zuerst erschienen in", "Produkte, die in mehreren Ländern neu sind; bei gleichem Tag zählt jedes Land", zuerst.length ? rang("zuerst", zuerst.map(([cc, n]) => ({ name: fahne(cc), n, ziel: `#/sortiment?ort=${cc}&stand=neu` }))) : leer("Noch keine.")))
      + block("Neu erschienen je Land", "antippen filtert die Liste darunter", rang("je", je.map(([cc, n]) => ({ name: fahne(cc), n, tu: "land", wert: cc, an: z.land === cc })))),
    liste: `<h2>Neu erschienen</h2>${reihe("land", "Wo", [[{ wert: "", text: "Überall", n: l.length, an: !z.land, immer: true }, ...wahlen.map(([w, t, f]) => ({ wert: w, text: t, n: l.filter(f).length, an: z.land === w }))]])}<p class="still"><span data-zahl="land">${zahl(sort.length)}</span> Produkte, neueste zuerst</p>${sort.length ? liste(sort.slice(0, gezeigt).map((x) => ({ ...mehrsprachig(x.id), no: x.id, ziel: zuArtikel(x.id), preis: ware(x.id).preis, ab: ware(x.id).ab, kurz: `${kurz(x.orte[0][1])} ${esc(fahne(x.orte[0][0]))}`, fakten: `zuerst ${kurz(x.orte[0][1])} ${esc(fahne(x.orte[0][0]))}${x.orte.length > 1 ? ", dann " : ""}${x.orte.slice(1, 4).map(([cc, t]) => `${esc(cc === "de" ? "Deutschland" : land(cc))} ${tageBis(x.orte[0][1], t) ? `nach ${anzahl(tageBis(x.orte[0][1], t), "Tag", "Tagen")}` : "am selben Tag"}`).join(", ")}${x.orte.length > 4 ? ` und ${x.orte.length - 4} weitere` : ""}` })), herzen(), alsKacheln("ana")) : leer("Dazu gibt es nichts.")}`,
    mehr: mehr(Math.min(gezeigt, sort.length), sort.length, SCHRITT) };
}

/* ---------- 2. Preise ---------- */
/** Jeder deutsche Artikel, den es auch anderswo zu vergleichbarem Preis gibt */
export const vergleiche = einmal(() => { const r = []; for (const a of D.artikel.values()) { if (!inDe(a) || a.id[0] === "s") continue; const l = laenderVon(a.id).filter((x) => vergleichbar(x.e, a.price)); if (l.length) r.push({ id: a.id, a, l, kat: kategorieZu(a.id), technik: technikVon(a.id) }); } return r; });
export function niveau(l) { const m = new Map(); for (const x of l) for (const y of x.l) (m.get(y.cc) || m.set(y.cc, []).get(y.cc)).push(y.e / x.a.price); return [...m].map(([cc, v]) => ({ cc, n: v.length, mitte: mitte(v), von: mitte(v, 0.25), bis: mitte(v, 0.75) })).sort((a, b) => a.mitte - b.mitte); }
function preise() {
  const alle = vergleiche(), l = alle.filter(da), N = niveau(l).filter((x) => x.n >= 20), p = (v) => `${Math.round(v * 100)}\u00a0%`, billig = N.filter((x) => x.mitte < 0.995).length;
  const ersparnis = l.map((x) => { const y = x.l.reduce((a, b) => (b.e < a.e ? b : a)); return { x, y, d: x.a.price - y.e }; }).filter((x) => x.d > 0 && (!z.land || x.y.cc === z.land)).sort((a, b) => b.d - a.d), eins = [...new Map(ersparnis.slice().reverse().map((e) => [e.x.a.produkt, e])).values()].sort((a, b) => b.d - a.d);
  const punkte = N.map((x) => ({ name: fahne(x.cc), wert: x.mitte, text: p(x.mitte), eigen: meineLaender().includes(x.cc), art: x.mitte < 0.95 ? "gut" : x.mitte > 1.05 ? "teurer" : "", ziel: `#/sortiment?ort=${x.cc}${x.mitte < 1 ? "&stand=guenstiger" : "&stand=teurer"}` })), alleMit = [...punkte, { name: fahne("de"), wert: 1, text: "100\u00a0%", art: "hier" }].sort((a, b) => a.wert - b.wert), achse = [Math.min(...alleMit.map((x) => x.wert)) - 0.03, Math.max(...alleMit.map((x) => x.wert)) + 0.03];
  const billigste = l.map((x) => ({ p: x.a.produkt, y: x.l.reduce((a, b) => (b.e < a.e ? b : a)), preis: x.a.price })).filter((x) => x.y.e < x.preis), orte = zaehle([...new Map(billigste.map((x) => [`${x.p}|${x.y.cc}`, x])).values()], (x) => x.y.cc);
  return { ...filter(alle, (x) => x.a.produkt), summe: `${zahl(new Set(l.map((x) => x.a.produkt)).size)} Produkte mit Vergleichspreis`,
    antwort: N.length ? satz(`Am günstigsten ist <b>${esc(land(N[0].cc))}</b> mit ${p(N[0].mitte)} des deutschen Preises, am teuersten <b>${esc(land(N.at(-1).cc))}</b> mit ${p(N.at(-1).mitte)}. In ${billig} von ${N.length} Ländern kostet derselbe Artikel meist weniger als hier.`) : satz("Zu wenige gleiche Artikel für einen Vergleich (mindestens 20 je Land)."),
    bilder: N.length ? `<section class="breit"><h2>Preisniveau je Land</h2><p class="still">mittleres Preisverhältnis bei gleicher Artikelnummer, Deutschland = 100 %, umgerechnet nach EZB-Kurs. Preise über dem Doppelten oder unter der Hälfte zählen nicht mit; USA und Kanada zeigen Preise ohne Umsatzsteuer.</p>${punktreihe(ganz === "preise" ? alleMit : alleMit.filter((x, i) => i < 6 || i >= alleMit.length - 6 || x.art === "hier" || x.eigen), 1, achse)}${alleMit.length > 14 && ganz !== "preise" ? `<p class="merken"><button data-tu="ganz" data-wert="preise">alle ${alleMit.length} zeigen</button></p>` : ""}</section>` : "",
    liste: `<h2>Größte Ersparnis im Ausland</h2>${reihe("land", "Günstigstes Land", [[{ wert: "", text: "Alle Länder", n: new Set(billigste.map((x) => x.p)).size, an: !z.land, immer: true }, ...orte.map(([cc, n]) => ({ wert: cc, text: fahne(cc), n, an: z.land === cc }))]])}<p class="still"><span data-zahl="land">${zahl(eins.length)}</span> Produkte, größte Ersparnis zuerst</p>${eins.length ? liste(eins.slice(0, gezeigt).map(({ x, y, d }) => ({ ziel: zuArtikel(x.id), bild: bildVon(x.a), name: x.a.name, art: x.a.kind, no: x.a.no, preis: y.e, vorher: 0, kurz: `<b class="gut">${euro(d)} weniger</b>`, fakten: `<b>in ${esc(land(y.cc))}</b> · in DE ${euro(x.a.price)} · <b class="gut">${euro(d)} weniger</b>` })), herzen(), alsKacheln("ana")) : leer("Dazu gibt es nichts.")}`,
    mehr: mehr(Math.min(gezeigt, eins.length), eins.length, SCHRITT) };
}

/* ---------- 3. Sortiment ---------- */
const bestand = einmal(() => [...D.artikel.values()].filter((a) => inDe(a) && !a.istSet).map((a) => ({ id: a.id, a, kat: kategorieZu(a.id), technik: technikVon(a.id) })));
const produkteJe = (l, f) => { const m = new Map(); for (const x of l) for (const k of [f(x)].flat()) if (k) (m.get(k) || m.set(k, new Set()).get(k)).add(x.a.produkt); return [...m].map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1]); };
function sortiment() {
  const alle = bestand(), l = alle.filter(da), n = new Set(l.map((x) => x.a.produkt)).size, M = D.merkmale, preise1 = l.map((x) => x.a.price).filter((v) => v > 0), kats = produkteJe(l, (x) => x.kat || OHNE);
  const anteil = (k) => `${zahl(k)}${k / n >= 0.01 ? ` <small>${Math.round((k / n) * 100)} %</small>` : ""}`, reihen = (l1, nur, k0) => (l1.length ? rang(k0, l1.slice(0, 20).map(([k, v]) => ({ name: k, n: v, text: anteil(v), ziel: nur(k) }))) : leer("Keine Angaben."));
  const erfasst = (D.laender?.countries || []).length > 0 && D.laender.countries.every((c) => c.full);      // vorher fehlen dort Farben und Größen, der Vergleich wäre falsch
  const groesse = [...(D.laender?.countries || [])].map((c) => [c.cc, erfasst ? new Set(D.laender.ids.filter((id, i) => id[0] !== "s" && D.laender.p[c.cc][i] != null).map(schluesselVon)).size : 0]).concat([["de", new Set(alle.map((x) => x.a.produkt)).size]]).sort((a, b) => b[1] - a[1]), platz = groesse.findIndex((g) => g[0] === "de") + 1;
  const K = z.kat ? `&kat=${encodeURIComponent(z.kat)}` : "", T = z.technik ? `&technik=${z.technik}` : "";
  return { ...filter(alle, (x) => x.a.produkt), summe: `${zahl(n)} Produkte ohne Sets`,
    antwort: satz(`<b>${zahl(n)} Produkte</b> in ${zahl(l.length)} Farben und Größen, die Hälfte kostet höchstens <b>${euro(mitte(preise1))}</b>. ${!z.kat && kats[0] ? `Am größten ist ${esc(kategorieName(kats[0][0]))}. ` : ""}${erfasst ? `Nach Zahl der Produkte liegt Deutschland auf Platz ${platz} von ${groesse.length} Ländern.` : ""}`),
    bilder: (z.kat ? "" : block("Kategorien", "Produkte im deutschen Sortiment", rang("kats", kats.map(([k, v]) => ({ name: k === OHNE ? "Ohne Kategorie" : kategorieName(k), n: v, text: anteil(v), ziel: `#/sortiment?ort=de&kat=${encodeURIComponent(k)}${T}` })))))
      + (z.kat ? "" : block("Mittlerer Preis je Kategorie", "die Hälfte der Farben und Größen kostet weniger", rang("mitte", kats.map(([k]) => [k, mitte(l.filter((x) => (x.kat || OHNE) === k && x.a.price > 0).map((x) => x.a.price))]).filter((x) => x[1] != null).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ name: k === OHNE ? "Ohne Kategorie" : kategorieName(k), n: v, text: euro(v), ziel: `#/sortiment?ort=de&kat=${encodeURIComponent(k)}&sort=teuer${T}` })))))
      + block("Kollektionen", "laut IKEA, mit den meisten Produkten", reihen(produkteJe(l, (x) => x.a.kollektionen), (k) => `#/sortiment?ort=de&nur=${encodeURIComponent(`koll:${k}`)}${K}${T}`, "kolls"))
      + block("Designer", "mit den meisten Produkten; nur wo IKEA Namen nennt", reihen(produkteJe(l, (x) => M?.personen.get(x.id) || []), (k) => `#/sortiment?ort=de&nur=${encodeURIComponent(`des:${k}`)}${K}${T}`, "designer"))
      + block("Farben", "erste Farbe laut IKEA", reihen(produkteJe(l, (x) => x.a.col.split(/\s*[,/]\s*/)[0]), (k) => `#/sortiment?ort=de&nur=${encodeURIComponent(`farbe:${k}`)}${K}${T}`, "farben"))
      + block("Material", "laut Produktseite", reihen(produkteJe(l, (x) => M?.material.get(x.id)), (k) => `#/sortiment?ort=de&nur=${encodeURIComponent(`mat:${k}`)}${K}${T}`, "material"))
      + (z.kat || z.technik || !erfasst ? "" : block("Größe je Land", "Produkte ohne Sets", rang("land", groesse.map(([cc, v]) => ({ name: fahne(cc), n: v, ziel: cc === "de" ? "#/sortiment?ort=de" : `#/sortiment?ort=${cc}` }))))), liste: "", mehr: "" };
}

/* ---------- 4. Fundgrube ---------- */
function fundgrube() {
  const alle = D.angebote, l = alle.filter(da), eigene = meine(), frueher = (D.archiv || []).filter(da).filter((o) => o.alter !== null && o.bis && o.seit), dauer = (os) => os.map((o) => tageBis(tag(o.seit), o.bis)), typ = mitte(dauer(frueher)), rabatt = mitte(l.map((o) => o.rabatt).filter((v) => v != null));
  const jeMarkt = [...new Set(l.map((o) => o.markt))].map((m) => ({ m, n: new Set(l.filter((o) => o.markt === m).map((o) => o.produkt)).size, r: mitte(l.filter((o) => o.markt === m && o.rabatt != null).map((o) => o.rabatt)) })).sort((a, b) => b.n - a.n), K = z.kat ? `&kat=${encodeURIComponent(z.kat)}` : "", T = z.technik ? `&technik=${z.technik}` : "", stern = (m) => (eigene.includes(m) ? `${marktName(m)} (dein Markt)` : marktName(m));
  const jeKat = [...new Set(frueher.map((o) => o.kat))].filter(Boolean).map((k) => ({ k, d: dauer(frueher.filter((o) => o.kat === k)) })).filter((x) => x.d.length >= 20).map((x) => ({ ...x, t: mitte(x.d) })).sort((a, b) => a.t - b.t), oft = zaehle([...l, ...frueher].filter((o) => o.no), (o) => o.produkt).slice(0, 12).map(([k, n]) => [[...l, ...frueher].find((o) => o.no && o.produkt === k).no, n]);
  const T1 = (v) => `${String(Math.round(v * 10) / 10).replace(".", ",")} Tage`;
  return { ...filter(alle, (o) => o.produkt), summe: `${zahl(new Set(l.map((o) => o.produkt)).size)} Produkte`,
    antwort: satz(`<b>${zahl(l.length)} Angebote</b> zu ${zahl(new Set(l.map((o) => o.produkt)).size)} Produkten stehen gerade in ${jeMarkt.length} Märkten, im Mittel <b>${rabatt == null ? "–" : Math.round(rabatt)} %</b> unter dem regulären Preis.${typ != null ? ` Ein Angebot ist meist nach <b>${anzahl(Math.round(typ), "Tag", "Tagen")}</b> weg.` : D.archiv ? "" : " Frühere Angebote laden …"}`),
    bilder: block("Auswahl je Markt", "verschiedene Produkte, dahinter der mittlere Rabatt", rang("markt", jeMarkt.map((x) => ({ m: x.m, name: stern(x.m), n: x.n, text: `${zahl(x.n)} <small>−${Math.round(x.r ?? 0)} %</small>`, ziel: `#/fundgrube?markt=${encodeURIComponent(x.m)}${K}${T}` })), (x) => eigene.includes(x.m)))
      + (jeKat.length && !z.kat ? block("Wie schnell ist es weg?", "mittlere Zeit von eingestellt bis verschwunden, nur bereits beendete Angebote", rang("weg", jeKat.map((x) => ({ name: kategorieName(x.k), n: x.t, text: T1(x.t), ziel: `#/fundgrube?markt=alle&kat=${encodeURIComponent(x.k)}${T}` })))) : ""),
    liste: oft.length ? `<h2>Am häufigsten angeboten</h2><p class="still">seit Beginn der Erfassung, alle Märkte zusammen</p>${liste(oft.map(([no, n]) => { const w = ware(no); return { ...warenKarte(w), name: w.name || alle.find((o) => o.no === no)?.name || no, fakten: `<b>${zahl(n)} Angebote</b> insgesamt` }; }), herzen(), alsKacheln("ana"))}` : "", mehr: "" };
}

const SEITE = { neu: neues, preise, sortiment, fundgrube };
export function teile() {
  const t = SEITE[z.frage]();
  return { ...t, frage: unterseiten("frage", "Frage", [FRAGEN.map(([wert, text]) => ({ wert, text, an: wert === z.frage, immer: true }))]), wort: esc(FRAGEN.find(([f]) => f === z.frage)[2]), liste: t.liste ? t.liste.replace("<h2>", `<div class="listenkopf"><h2>`).replace("</h2>", `</h2>${darstellung("ana")}</div>`) : "" };
}
const setze = (k) => (w) => { z[k] = z[k] === w ? "" : w; gezeigt = SCHRITT; };
export const tu = { filter(w) { offen = filterWechsel(offen, w); }, ganz(k) { ganz = k; }, frage(w) { ganz = ""; z = { ...VORGABE, frage: w }; gezeigt = SCHRITT; }, kat: setze("kat"), technik: setze("technik"), land: setze("land"), ansicht(w) { setzeDarstellung("ana", w); }, mehr() { gezeigt += SCHRITT; } };

// Neubau, Seite Fundgrube. Alle Filter stehen direkt auf der Seite, jede Zahl sagt vorher, wie viele Produkte übrig bleiben.
import { LS, esc, anzahl, vorTagen, zeitpunkt, merke, melde } from "./basis.js?v=3577439";
import { D, melder, meine, marktName, entfernung, standort, veraltet, herzen, speichereRegeln, neueId, TECHNIK, designerVon, designerRoh } from "./daten.js?v=3577439";
import { auswerten, jeName } from "./filter.js?v=3577439";
import { KATEGORIE, kategorieName } from "./waren.js?v=3577439";
import { treffer as trefferZu, nameVon, verstanden, alleTreffer } from "./auftraege.js?v=3577439";
import { zuArtikel, zuNummer, zuAngebot } from "./karten.js?v=3577439";
import { unterseiten, filterknopf, filterWechsel, merkmale, feld, gewaehlt, kopfzeile, langeReihe, reihe, hinweis, leer, liste, mehr, alsKacheln, sortierzeile, setzeDarstellung } from "./bausteine.js?v=3577439";

export const titel = "Fundgrube";
const OHNE = "ohne", ALLE = { alle: true }, SUCHEN = { suchen: true };
const merkmalTrifft = (o, v) => (v === "neu" ? o.alter !== null && o.alter < 3 : v === "rabatt" ? (o.rabatt ?? 0) >= 50 : o.weg);
const SORTIERUNG = [["neu", "Neueste"], ["preis", "Günstigste"], ["teuer", "Teuerste"], ["rabatt", "Höchster Rabatt"], ["nah", "Nächster Markt"]];
const SCHRITT = innerWidth < 700 ? 40 : 120;

const AUSWAHL = {
  markt: { trifft: (o, v) => (v === "meine" ? meine().includes(o.markt) : v === "alle" || v.split(",").includes(o.markt)), werte: (o) => ["alle", o.markt, ...(meine().includes(o.markt) ? ["meine"] : [])] },
  kat: { trifft: (o, v) => (o.kat || OHNE) === v, werte: (o) => ["", o.kat || OHNE] },
  merkmal: { trifft: merkmalTrifft, werte: (o) => ["neu", "rabatt", "weg"].filter((v) => merkmalTrifft(o, v)) },
  technik: { trifft: (o, v) => o.technik.includes(v), werte: (o) => o.technik },
  designer: { trifft: (o, v) => designerVon(o.a?.id).includes(v), werte: (o) => designerVon(o.a?.id) },
  zustand: { trifft: (o, v) => (o.zustand || OHNE) === v, werte: (o) => [o.zustand || OHNE] },
};

/* ---------- Produkte: gleiche Artikel, Farben und Größen in einer Kachel ---------- */
const VERGLEICH = { neu: (a, b) => b.seit.localeCompare(a.seit), preis: (a, b) => a.preis - b.preis, teuer: (a, b) => b.preis - a.preis, rabatt: (a, b) => (b.rabatt ?? -1) - (a.rabatt ?? -1), nah: (a, b) => (entfernung(a.markt) ?? 1e9) - (entfernung(b.markt) ?? 1e9) || a.preis - b.preis };
export function produkte(treffer, sort) {
  const g = new Map();
  for (const o of treffer.slice().sort(VERGLEICH[sort])) (g.get(o.produkt) || g.set(o.produkt, []).get(o.produkt)).push(o);
  const l = [...g.values()].map((os) => ({ os, o: os.reduce((x, y) => (y.preis < x.preis ? y : x)) }));    // gezeigt wird das günstigste Angebot
  return ["preis", "teuer", "rabatt"].includes(sort) ? l.sort((x, y) => VERGLEICH[sort](x.o, y.o)) : l;     // und nach genau diesem wird sortiert
}
function karte({ os, o }) {
  const eigene = meine(), orte = [...new Set(os.map((x) => x.markt))].sort((x, y) => eigene.includes(y) - eigene.includes(x)), mehrere = new Set(os.map((x) => x.no)).size > 1;
  return { ziel: os.length === 1 ? zuAngebot(o.id) : mehrere && o.a ? zuArtikel(o.a.id) : zuNummer(o.no), bild: o.bild, name: o.name, art: o.art, preis: o.preis, ab: os.some((x) => x.preis !== o.preis), vorher: o.vorher, rabatt: o.rabatt, no: o.no, zeichen: "ware", neu: os.some((x) => x.neuFuerMich),
    fakten: `${os.length > 1 ? `<b>${os.length} Angebote</b> · ` : ""}${esc(orte.slice(0, 2).map(marktName).join(", "))}${orte.length > 2 ? ` und ${orte.length - 2} weitere` : ""}`,
    kurz: os.length > 1 ? `<b>${os.length} Angebote</b>${orte.length > 1 ? ` in ${orte.length} Märkten` : ""}` : esc(marktName(o.markt)),
    dazu: os.length === 1 ? [o.zustand, o.alter === null ? "" : vorTagen(o.alter)].filter(Boolean).join(" · ") : "" };
}

/* ---------- Zustand der Seite steht in der Adresse: Zurück und Lesezeichen führen genau hierher ---------- */
let z = {}, gezeigt = SCHRITT, offen = "", ganz = "";
export function oeffne(p, shown) {
 ganz = "";
  z = { markt: p.get("markt") || (meine().length ? "meine" : "alle"), kat: p.get("kat") || "", merkmal: p.get("merkmal") || "", technik: p.get("technik") || "", zustand: p.get("zustand") || "", designer: p.get("designer") || "", q: p.get("q") || "", auftrag: p.get("auftrag") || "", sort: VERGLEICH[p.get("sort")] ? p.get("sort") : "neu" };
  gezeigt = Math.max(SCHRITT, shown || 0);
}
export const lage = () => gezeigt;
export function adresse() {
  const p = new URLSearchParams(), vorgabe = { markt: meine().length ? "meine" : "alle", sort: "neu" };
  for (const [k, v] of Object.entries(z)) if (v && v !== vorgabe[k]) p.set(k, v);
  return `#/fundgrube${p.size ? `?${p}` : ""}`;
}

export const geruest = () => `${kopfzeile("Fundgrube")}
  <div data-teil="markt"></div><div data-teil="hinweise"></div>
  <div class="spalten"><aside data-teil="kat"></aside><div><div data-teil="merkmal"></div><div data-teil="feld"></div><div data-teil="sort"></div><div data-teil="suche"></div><div data-teil="liste"></div><div data-teil="mehr"></div></div></div>`;

let katFolge;
export function teile() {
  const auftrag = z.auftrag === "alle" ? ALLE : z.auftrag === "suchen" ? SUCHEN : z.auftrag && D.regeln.find((r) => r.id === z.auftrag && verstanden(r)), { treffer, n, werte } = auswerten(auftrag ? (auftrag === ALLE || auftrag === SUCHEN ? alleTreffer(auftrag === SUCHEN) : trefferZu(auftrag)) : D.angebote, z, AUSWAHL, (o) => o.produkt), alle = produkte(treffer, z.sort), eigene = meine();
  if (!auftrag) z.auftrag = "";
  const wahl = (k, wert, text, rest = {}) => ({ wert, text, n: n(k, wert), an: z[k] === wert, ...rest });
  const nachName = (x, y) => marktName(x).localeCompare(marktName(y), "de"), andere = [...new Set((D.meta.stores || []).map((m) => m.id))].filter((id) => !eigene.includes(id)).sort(nachName);
  katFolge ||= [...D.angebote.reduce((m, o) => m.set(o.kat, (m.get(o.kat) || new Set()).add(o.produkt)), new Map())].filter(([k]) => k).sort((x, y) => y[1].size - x[1].size).map(([k]) => k);   // feste Reihenfolge, damit beim Filtern nichts wandert
  const zustaende = [...new Set([...werte("zustand"), ...(z.zustand ? [z.zustand] : [])])].sort((x, y) => (x === OHNE) - (y === OHNE) || x.localeCompare(y, "de"));
  const kats = [[wahl("kat", "", "Alle Kategorien", { immer: true }), ...katFolge.map((k) => wahl("kat", k, kategorieName(k))), wahl("kat", OHNE, "Ohne Kategorie")]];
  const merkmalWahl = [["neu", "Seit 3 Tagen"], ["rabatt", "Ab 50 % Rabatt"], ["weg", "Nicht mehr im Sortiment"]].map(([w, t]) => ({ ...wahl("merkmal", w, t), wert: `merkmal|${w}` })), technikWahl = TECHNIK.map((t) => ({ ...wahl("technik", t, t), wert: `technik|${t}` }));
  const alt = veraltet(z.markt === "alle" ? [] : z.markt === "meine" ? eigene : z.markt.split(","));
  return {
    summe: `${anzahl(alle.length, "Produkt", "Produkte")}<span>, ${anzahl(treffer.length, "Angebot", "Angebote")}</span>`,
    hinweise: [D.dienst.ok ? "" : hinweis(`${esc(D.dienst.fehler)} Herzen und Suchen lassen sich gerade nicht ändern.`), D.luecken.length ? hinweis(`Nicht geladen: ${esc(D.luecken.join(", "))}. Kategorien oder Namen können fehlen.`) : "",
      ...alt.map((m) => hinweis(`<b>${esc(m.name)}:</b> Stand vom ${zeitpunkt(m.last_ok)}. IKEA liefert dort seitdem keine Angebote.`)), gewaehlt([auftrag && { tu: "auftrag", wert: "", text: auftrag === ALLE ? "Treffer zu deiner Merkliste" : auftrag === SUCHEN ? "Treffer deiner Suchaufträge" : `Suchauftrag „${nameVon(auftrag)}“` }, z.q && { tu: "suchwort", wert: "", text: `„${z.q}“` }, z.kat && { tu: "kat", wert: z.kat, text: z.kat === OHNE ? "Ohne Kategorie" : kategorieName(z.kat), art: "schmal" }, z.zustand && { tu: "merkmal", wert: `zustand|${z.zustand}`, text: z.zustand === OHNE ? "Zustand unbekannt" : z.zustand }, z.designer && { tu: "merkmal", wert: `designer|${z.designer}`, text: `Designer: ${z.designer}` }].filter(Boolean)), eigene.length ? "" : hinweis(`<a href="#/einstellungen">Meine Märkte festlegen</a>`)].join(""),
    markt: unterseiten("markt", "Markt", [[...(eigene.length ? [wahl("markt", "meine", "Meine Märkte", { immer: true })] : []), wahl("markt", "alle", "Alle Märkte", { immer: true }), ...(eigene.length > 1 ? eigene.map((id) => wahl("markt", id, marktName(id))) : []), ...(andere.includes(z.markt) ? [wahl("markt", z.markt, marktName(z.markt))] : [])]]),
    kat: reihe("kat", "Kategorie", kats, "senkrecht"),
    feld: feld(offen, [["Technik", reihe("merkmal", "Technik", [technikWahl], "breit"), "schmal"], ["Neu, Rabatt und Bestand", reihe("merkmal", "Neu, Rabatt und Bestand", [merkmalWahl], "breit"), "schmal"], ["Designer", langeReihe("merkmal", "Designer", [...new Set([...werte("designer"), ...(z.designer ? [z.designer] : [])])].map((d) => ({ ...wahl("designer", d, d), wert: `designer|${d}` })), offen === "designer" || ganz.includes("Designer"))], ["Kategorie", reihe("kat", "Kategorie", kats, "breit"), "schmal"], ["Zustand", reihe("merkmal", "Zustand", [zustaende.map((t) => ({ ...wahl("zustand", t, t === OHNE ? "Unbekannt" : t), wert: `zustand|${t}` }))], "breit")], [eigene.length ? "Andere Märkte" : "Markt", reihe("markt", "Markt", [andere.map((id) => wahl("markt", id, marktName(id)))], "breit")]]),
    merkmal: merkmale(filterknopf(offen, werte("designer").length > 0 || !!z.designer), reihe("merkmal", "Merkmale", [technikWahl, merkmalWahl])),
    sort: sortierzeile(SORTIERUNG, z.sort, "fund"),
    suche: suchenZeile(),
    liste: alle.length ? liste(alle.slice(0, gezeigt).map(karte), herzen(), alsKacheln("fund")) : leer("Dazu gibt es gerade nichts. Tippe eine Auswahl noch einmal an, um sie zu entfernen."),
    mehr: mehr(Math.min(gezeigt, alle.length), alle.length, SCHRITT),
  };
}

/** Dieselbe Auswahl für die Startseite */
export function vorschau(auswahl, k) {
  const vorher = z; z = { markt: meine().length ? "meine" : "alle", sort: "neu", ...auswahl };
  try { const t = auswerten(z.auftrag ? (z.auftrag.length > 6 ? trefferZu(D.regeln.find((r) => r.id === z.auftrag)) : alleTreffer(z.auftrag === "suchen")) : D.angebote, z, AUSWAHL, (o) => o.produkt).treffer, l = produkte(t, z.sort); return { n: l.length, treffer: t, karten: jeName(l, (x) => x.o.name, k).map(karte), ziel: adresse() }; } finally { z = vorher; }
}

/* ---------- Als Suche merken: Telegram kennt nur Suchwort, Markt, Zustand und Rabatt ---------- */
const NICHT_TELEGRAM = { kat: "Kategorie", technik: "Technik", neu: "Neu", weg: "Ausgelistet" };
const ohneTelegram = () => [z.kat && "kat", z.technik && "technik", ["neu", "weg"].includes(z.merkmal) && z.merkmal, z.zustand === OHNE && "zustand"].filter(Boolean).map((k) => NICHT_TELEGRAM[k] || "Zustand unbekannt");
const nurDesigner = () => z.designer && !z.q && !z.kat && !z.technik && !z.merkmal && !z.zustand;
function suchenZeile() {
  if (z.auftrag || (!z.q && !z.kat && !z.technik && !z.merkmal && !z.zustand && !z.designer)) return "";
  if (z.designer) return nurDesigner() ? `<p class="merken"><button data-tu="merken">${esc(z.designer)} folgen</button> ${melder()} meldet neue Angebote</p>` : `<p class="merken">Einem Designer folgen geht ohne weitere Filter.</p>`;
  const o = ohneTelegram();
  return `<p class="merken"><button data-tu="merken">Als Suche merken</button> ${o.length ? `ohne Nachricht, denn Meldungen gehen noch nicht nach ${esc(o.join(" und "))}` : `${melder()} meldet neue Treffer`}${z.q ? ` · <a href="#/sortiment?q=${encodeURIComponent(z.q)}">„${esc(z.q)}“ im weltweiten Sortiment</a>` : ""}</p>`;
}
export function alsRegel(z, eigene) {
  const markt = z.markt === "alle" ? [] : z.markt === "meine" ? [...eigene] : z.markt.split(","), ui = {};
  if (markt.length) ui.markt = markt;
  if (z.kat) ui.hfb = [z.kat]; if (z.technik) ui.tech = [z.technik === "Licht" ? "LED/Licht" : z.technik]; if (z.zustand) ui.zust = [z.zustand === OHNE ? "ohne Angabe" : z.zustand];
  if (z.merkmal === "neu") ui.seit = "3"; if (z.merkmal === "rabatt") ui.rabatt = "50"; if (z.merkmal === "weg") ui.regulaer = "weg"; if (z.q) ui.q = z.q;
  const name = [z.q && `„${z.q}“`, KATEGORIE[z.kat] || (z.kat && "Ohne Kategorie"), z.technik, { neu: "Neu", rabatt: "ab 50 % Rabatt", weg: "Ausgelistet" }[z.merkmal], z.zustand && (z.zustand === OHNE ? "Zustand unbekannt" : z.zustand), z.markt === "alle" ? "alle Märkte" : z.markt === "meine" ? "meine Märkte" : markt.map(marktName).join(", ")].filter(Boolean).join(", ");
  return { name: name.slice(0, 120), ui, keywords: z.q ? [z.q] : [], stores: markt, conditions: z.zustand && z.zustand !== OHNE ? [z.zustand] : [], min_price: null, max_price: null, min_discount_pct: z.merkmal === "rabatt" ? 50 : null };
}

/* ---------- Antippen ---------- */
const umschalten = (k, w) => { z[k] = z[k] === w ? "" : w; gezeigt = SCHRITT; };
export const tu = {
  markt(w) { z.markt = ["meine", "alle"].includes(w) || z.markt !== w ? w : meine().length ? "meine" : "alle"; gezeigt = SCHRITT; },
  kat(w) { if (!w) z.kat = ""; else umschalten("kat", w); gezeigt = SCHRITT; },
  merkmal(w) { const [k, v] = w.split("|"); umschalten(k, v); },
  sort(w) {
    if (w !== "nah" || standort()) { z.sort = w; gezeigt = SCHRITT; return; }
    if (!navigator.geolocation) { melde("Dein Browser gibt keinen Standort heraus."); return; }
    melde("Standort wird ermittelt …");
    return new Promise((fertig) => navigator.geolocation.getCurrentPosition(
      (p) => { merke(LS.geo, { lat: p.coords.latitude, lng: p.coords.longitude }); z.sort = "nah"; fertig(); },
      () => { melde("Standort nicht freigegeben. Nach Nähe sortieren geht nur damit."); fertig(); }, { timeout: 15000, maximumAge: 36e5 }));
  },
  alleWerte(w) { ganz += `|${w}`; }, filter(w) { offen = filterWechsel(offen, w); ganz = ""; }, suchwort() { z.q = ""; gezeigt = SCHRITT; },
  auftrag() { z.auftrag = ""; gezeigt = SCHRITT; },
  ansicht(w) { setzeDarstellung("fund", w); },
  mehr() { gezeigt += SCHRITT; },
  async merken() {
    if (nurDesigner()) { const markt = z.markt === "alle" ? [] : z.markt === "meine" ? [...meine()] : z.markt.split(","); await speichereRegeln({ dazu: [{ id: neueId(), name: `Folgen: Designer ${z.designer}`, enabled: true, notify: true, sub: { k: "des", v: z.designer, raw: designerRoh(z.designer) }, stores: markt }] }); melde(`Du folgst ${z.designer}.`); return; }
    const o = ohneTelegram();
    await speichereRegeln({ dazu: [{ id: neueId(), enabled: true, notify: !o.length, ...alsRegel(z, meine()) }] });
    melde(`Gemerkt. ${o.length ? "Du findest sie bei deinen Suchaufträgen." : `${melder()} meldet neue Treffer.`}`);
  },
};
export const suche = (text) => { z.q = text.trim(); gezeigt = SCHRITT; };
export const sucht = () => z.q;
export const suchort = () => ["Fundgrube", z.markt === "meine" ? "Meine Märkte" : z.markt === "alle" ? "" : z.markt.split(",").map(marktName).join(", ")].filter(Boolean);
export const neuGeladen = () => { katFolge = null; };

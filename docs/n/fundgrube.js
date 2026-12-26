// Neubau, Seite Fundgrube. Alle Filter stehen direkt auf der Seite, jede Zahl sagt vorher, wie viele Produkte übrig bleiben.
import { LS, esc, anzahl, fold, vorTagen, zeitpunkt, merke, melde } from "./basis.js";
import { D, meine, marktName, entfernung, standort, veraltet, herzen, speichereRegeln, neueId } from "./daten.js";
import { ALT, suchfeld, reihe, reiter, hinweis, leer, liste, mehr, alsKacheln, darstellung, setzeDarstellung } from "./bausteine.js";

export const titel = "Fundgrube";
const KATEGORIE = { "Bedroom furniture": "Schlafzimmermöbel", "Kitchen & appliances": "Küche & Elektrogeräte", "Living room seating": "Wohnzimmer-Sitzmöbel", "Decoration": "Dekoration", "Living room storage": "Wohnzimmer-Aufbewahrung", "Children's IKEA": "Kinder-IKEA", "Home organisation": "Ordnung & Aufbewahrung", "Lighting & Home electronics": "Beleuchtung & Heimelektronik", "Eating": "Essen", "Cooking": "Kochen", "Workspaces": "Arbeitsplätze", "Outdoor": "Outdoor", "Bed and bath textiles": "Bett- und Badtextilien", "Dining": "Esszimmer", "Bathroom": "Bad", "Home textiles": "Heimtextilien", "Beds & Mattresses": "Betten & Matratzen", "Rugs": "Teppiche", "Consumer packaged food goods": "Lebensmittel", "Other business opportunities": "Sonstiges" };
const TECHNIK = ["Elektro", "USB", "Bluetooth", "Matter", "Licht", "Smart"], OHNE = "ohne";
const SORTIERUNG = [["neu", "Neueste"], ["preis", "Preis ↑"], ["teuer", "Preis ↓"], ["rabatt", "Rabatt"], ["nah", "Nähe"]];
const SCHRITT = innerWidth < 700 ? 40 : 120;

/* ---------- Filter: innerhalb einer Reihe eine Auswahl, zwischen den Reihen UND ---------- */
const FILTER = {
  markt: (o, v) => (v === "meine" ? meine().includes(o.markt) : v === "alle" || v.split(",").includes(o.markt)),
  kat: (o, v) => (o.kat || OHNE) === v,
  merkmal: (o, v) => (v === "neu" ? o.alter !== null && o.alter < 3 : v === "rabatt" ? (o.rabatt ?? 0) >= 50 : o.weg),
  technik: (o, v) => o.technik.includes(v),
  zustand: (o, v) => (o.zustand || OHNE) === v,
};
const WERTE = {
  markt: (o) => ["alle", o.markt, ...(meine().includes(o.markt) ? ["meine"] : [])],
  kat: (o) => ["", o.kat || OHNE],
  merkmal: (o) => ["neu", "rabatt", "weg"].filter((v) => FILTER.merkmal(o, v)),
  technik: (o) => o.technik,
  zustand: (o) => [o.zustand || OHNE],
};
/** Ein Durchgang über alle Angebote: Treffer und, je Filter, was bei jeder anderen Auswahl übrig bliebe (in Produkten). */
export function auswerten(angebote, z) {
  const worte = fold(z.q || "").split(/\s+/).filter(Boolean), namen = Object.keys(FILTER), treffer = [], zahlen = Object.fromEntries(namen.map((k) => [k, new Map()]));
  const dazu = (k, o) => { for (const w of WERTE[k](o)) (zahlen[k].get(w) || zahlen[k].set(w, new Set()).get(w)).add(o.produkt); };
  for (const o of angebote) {
    if (!worte.every((w) => o.suche.includes(w))) continue;
    const daneben = namen.filter((k) => z[k] && !FILTER[k](o, z[k]));
    if (!daneben.length) { treffer.push(o); for (const k of namen) dazu(k, o); } else if (daneben.length === 1) dazu(daneben[0], o);
  }
  return { treffer, n: (k, w) => zahlen[k].get(w)?.size || 0, werte: (k) => [...zahlen[k].keys()] };
}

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
  const pfad = os.length === 1 ? `angebot?id=${encodeURIComponent(o.id)}` : mehrere && o.a ? `artikel?id=${encodeURIComponent(o.a.id)}` : `produkt?art=${encodeURIComponent(o.no)}`;
  return { ziel: ALT(pfad), bild: o.bild, name: o.name, art: o.art, preis: o.preis, ab: os.some((x) => x.preis !== o.preis), vorher: o.vorher, rabatt: o.rabatt, no: o.no, neu: os.some((x) => x.neuFuerMich),
    fakten: `${os.length > 1 ? `<b>${os.length} Angebote</b> · ` : ""}${esc(orte.slice(0, 2).map(marktName).join(", "))}${orte.length > 2 ? ` und ${orte.length - 2} weitere` : ""}`,
    dazu: os.length === 1 ? [o.zustand, o.alter === null ? "" : vorTagen(o.alter)].filter(Boolean).join(" · ") : "" };
}

/* ---------- Zustand der Seite steht in der Adresse: Zurück und Lesezeichen führen genau hierher ---------- */
let z = {}, gezeigt = SCHRITT;
export function oeffne(p, shown) {
  z = { markt: p.get("markt") || (meine().length ? "meine" : "alle"), kat: p.get("kat") || "", merkmal: p.get("merkmal") || "", technik: p.get("technik") || "", zustand: p.get("zustand") || "", q: p.get("q") || "", sort: VERGLEICH[p.get("sort")] ? p.get("sort") : "neu" };
  gezeigt = Math.max(SCHRITT, shown || 0);
}
export const lage = () => gezeigt;
export function adresse() {
  const p = new URLSearchParams(), vorgabe = { markt: meine().length ? "meine" : "alle", sort: "neu" };
  for (const [k, v] of Object.entries(z)) if (v && v !== vorgabe[k]) p.set(k, v);
  return `#/fundgrube${p.size ? `?${p}` : ""}`;
}

export const geruest = () => `<div class="titel"><div><h1>Fundgrube</h1><p data-teil="summe"></p></div>${suchfeld(z.q, "In der Fundgrube suchen")}</div>
  <div data-teil="hinweise"></div><div data-teil="markt"></div>
  <div class="spalten"><aside data-teil="kat"></aside><div><div data-teil="merkmal"></div><div data-teil="sort"></div><div data-teil="suche"></div><div data-teil="liste"></div><div data-teil="mehr"></div></div></div>`;

let katFolge;
export function teile() {
  const { treffer, n, werte } = auswerten(D.angebote, z), alle = produkte(treffer, z.sort), eigene = meine();
  const wahl = (k, wert, text, rest = {}) => ({ wert, text, n: n(k, wert), an: z[k] === wert, ...rest });
  const nachName = (x, y) => marktName(x).localeCompare(marktName(y), "de"), andere = [...new Set((D.meta.stores || []).map((m) => m.id))].filter((id) => !eigene.includes(id)).sort(nachName);
  katFolge ||= [...D.angebote.reduce((m, o) => m.set(o.kat, (m.get(o.kat) || new Set()).add(o.produkt)), new Map())].filter(([k]) => k).sort((x, y) => y[1].size - x[1].size).map(([k]) => k);   // feste Reihenfolge, damit beim Filtern nichts wandert
  const zustaende = [...new Set([...werte("zustand"), ...(z.zustand ? [z.zustand] : [])])].sort((x, y) => (x === OHNE) - (y === OHNE) || x.localeCompare(y, "de"));
  const alt = veraltet(z.markt === "alle" ? [] : z.markt === "meine" ? eigene : z.markt.split(","));
  return {
    summe: `${anzahl(alle.length, "Produkt", "Produkte")}<span>, ${anzahl(treffer.length, "Angebot", "Angebote")}</span>`,
    hinweise: [D.dienst.ok ? "" : hinweis(`${esc(D.dienst.fehler)} Herzen und Suchen lassen sich gerade nicht ändern.`), D.luecken.length ? hinweis(`Nicht geladen: ${esc(D.luecken.join(", "))}. Kategorien oder Namen können fehlen.`) : "",
      ...alt.map((m) => hinweis(`<b>${esc(m.name)}:</b> Stand vom ${zeitpunkt(m.last_ok)}. IKEA liefert dort seitdem keine Angebote.`)), eigene.length ? "" : hinweis(`<a href="${ALT("einstellungen")}">Meine Märkte festlegen</a>`)].join(""),
    markt: reihe("markt", "Markt", [[...(eigene.length ? [wahl("markt", "meine", "Meine Märkte", { immer: true })] : []), wahl("markt", "alle", "Alle Märkte", { immer: true }), ...(eigene.length > 1 ? eigene.map((id) => wahl("markt", id, marktName(id))) : [])], andere.map((id) => wahl("markt", id, marktName(id)))], "linie"),
    kat: reihe("kat", "Kategorie", [[wahl("kat", "", "Alle Kategorien", { immer: true }), ...katFolge.map((k) => wahl("kat", k, KATEGORIE[k] || k)), wahl("kat", OHNE, "Ohne Kategorie")]], "senkrecht"),
    merkmal: reihe("merkmal", "Merkmale", [
      [["neu", "Neu"], ["rabatt", "Ab 50 % Rabatt"], ["weg", "Ausgelistet"]].map(([w, t]) => ({ ...wahl("merkmal", w, t), wert: `merkmal|${w}` })),
      TECHNIK.map((t) => ({ ...wahl("technik", t, t), wert: `technik|${t}` })),
      zustaende.map((t) => ({ ...wahl("zustand", t, t === OHNE ? "Zustand unbekannt" : t), wert: `zustand|${t}` }))]),
    sort: `<div class="leiste">${reiter("sort", "Sortieren", SORTIERUNG, z.sort)}${darstellung("fund")}</div>`,
    suche: suchenZeile(),
    liste: alle.length ? liste(alle.slice(0, gezeigt).map(karte), herzen(), alsKacheln("fund")) : leer("Dazu gibt es gerade nichts. Tippe eine Auswahl noch einmal an, um sie zu entfernen."),
    mehr: mehr(Math.min(gezeigt, alle.length), alle.length, SCHRITT),
  };
}

/* ---------- Als Suche merken: Telegram kennt nur Suchwort, Markt, Zustand und Rabatt ---------- */
const NICHT_TELEGRAM = { kat: "Kategorie", technik: "Technik", neu: "Neu", weg: "Ausgelistet" };
const ohneTelegram = () => [z.kat && "kat", z.technik && "technik", ["neu", "weg"].includes(z.merkmal) && z.merkmal, z.zustand === OHNE && "zustand"].filter(Boolean).map((k) => NICHT_TELEGRAM[k] || "Zustand unbekannt");
function suchenZeile() {
  if (!z.q && !z.kat && !z.technik && !z.merkmal && !z.zustand) return "";
  const o = ohneTelegram();
  return `<p class="merken"><button data-tu="merken">Als Suche merken</button> ${o.length ? `ohne Nachricht, denn Telegram kann noch nicht nach ${esc(o.join(" und "))} filtern` : "Telegram meldet neue Treffer"}${z.q ? ` · <a href="${ALT("sortiment")}?q=${encodeURIComponent(z.q)}">„${esc(z.q)}“ im Sortiment</a>` : ""}</p>`;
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
  ansicht(w) { setzeDarstellung("fund", w); },
  mehr() { gezeigt += SCHRITT; },
  async merken() {
    const o = ohneTelegram();
    await speichereRegeln({ dazu: [{ id: neueId(), enabled: true, notify: !o.length, ...alsRegel(z, meine()) }] });
    melde(`Gemerkt. ${o.length ? "Du findest sie bei deinen Suchaufträgen." : "Telegram meldet neue Treffer."}`);
  },
};
export const suche = (text) => { z.q = text.trim(); gezeigt = SCHRITT; };
export const neuGeladen = () => { katFolge = null; };

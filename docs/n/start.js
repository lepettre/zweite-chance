// Neubau, Startseite: was ist neu, in fester Reihenfolge. Jede Zahl führt zu genau dieser Auswahl auf der jeweiligen Seite.
import { esc, zeitpunkt } from "./basis.js";
import { D, meine, marktName, herzen, veraltet, einmal } from "./daten.js";
import { alarme } from "./auftraege.js";
import * as fundgrube from "./fundgrube.js";
import * as sortiment from "./sortiment.js";
import * as merkliste from "./merkliste.js";
import { suchfeld, reihe, hinweis, abschnitt, alarmreihe } from "./bausteine.js";

export const titel = "Start";
const PREISE = [["gesenkt", "Preis gesenkt"], ["erhoeht", "Preis erhöht"], ["letzte", "Letzte Chance"], ["weg", "Ausgelistet"]], K = 16;
let preis = "gesenkt";
export function oeffne(p) { preis = PREISE.some(([w]) => w === p.get("preis")) ? p.get("preis") : "gesenkt"; }
export const lage = () => 0;
export const adresse = () => `#/start${preis === "gesenkt" ? "" : `?preis=${preis}`}`;
export const neuGeladen = () => {};
export const suche = (text) => (text.trim().length > 1 ? `#/sortiment?ort=alle&q=${encodeURIComponent(text.trim())}` : "");
export const geruest = () => `<div class="titel"><div><h1>Start</h1><p data-teil="summe"></p></div>${suchfeld("", "In Sortiment, Fundgrube und 42 Ländern suchen")}</div>
  <div data-teil="hinweise"></div><div data-teil="alarme"></div><div data-teil="fund"></div><div data-teil="de"></div><div data-teil="europa"></div><div data-teil="merk"></div><div data-teil="preise"></div>`;

const neu = einmal(() => ({ fund: fundgrube.vorschau({ merkmal: "neu" }, K), de: sortiment.vorschau({ stand: "neu" }, K), europa: sortiment.vorschau({ ort: "ausland", stand: "europa" }, K), preise: Object.fromEntries(PREISE.map(([w]) => [w, sortiment.vorschau({ stand: w }, K)])) }));
export function teile() {
  const v = neu(), h = herzen(), m = fundgrube.vorschau({ markt: "alle", auftrag: "alle" }, K), eigene = meine(), p = v.preise[preis];
  const orte = [...m.treffer.reduce((q, o) => q.set(o.markt, (q.get(o.markt) || new Set()).add(o.produkt)), new Map())].sort((a, b) => eigene.includes(b[0]) - eigene.includes(a[0]) || b[1].size - a[1].size);
  return {
    summe: `Stand ${zeitpunkt(D.meta.updated)}`,
    hinweise: [`<p class="still"><a href="#/fuerdich">Vorlage „Für dich“ ansehen: das Wichtigste zuerst, mit Grund und Weg jedes Produkts</a></p>`, D.dienst.ok ? "" : hinweis(esc(D.dienst.fehler)), ...veraltet(eigene).map((x) => hinweis(`<b>${esc(x.name)}:</b> Stand vom ${zeitpunkt(x.last_ok)}. IKEA liefert dort seitdem keine Angebote.`))].join(""),
    alarme: alarmreihe(alarme()),
    fund: abschnitt(eigene.length ? "Neu in deinen Märkten" : "Neu in der Fundgrube", "in den letzten drei Tagen", v.fund.n, v.fund.ziel, v.fund.karten, h),
    de: abschnitt("Neu in Deutschland", "in den letzten 30 Tagen", v.de.n, v.de.ziel, v.de.karten, h),
    europa: abschnitt("Neu in Europa, nicht in Deutschland", "ganz neue Serien zuerst", v.europa.n, v.europa.ziel, v.europa.karten, h),
    merk: abschnitt("Zu deiner Merkliste in der Fundgrube", "gemerkte Artikel und Suchen", m.n, m.ziel, m.karten, h, orte.length ? `<div class="reihe" role="group" aria-label="Markt">${orte.map(([id, s]) => `<a href="#/fundgrube?auftrag=alle&markt=${encodeURIComponent(id)}">${esc(marktName(id))} <small>${s.size}</small></a>`).join("")}</div>` : ""),
    preise: abschnitt("Preise und Auslaufendes", "im deutschen Sortiment", p.n, p.ziel, p.karten, h, reihe("preis", "Auswahl", [PREISE.map(([w, t]) => ({ wert: w, text: t, n: v.preise[w].n, an: preis === w }))])),
  };
}
export const tu = { preis(w) { preis = w; }, entfernen: merkliste.tu.entfernen, alarm: merkliste.tu.alarm };

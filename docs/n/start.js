// Neubau, Startseite: neue Produkte (noch nicht hier, neu hier) zum Wischen, dann die Ergebnisse der Suchaufträge. Gemerkte Artikel stehen in der Merkliste.
import { esc, zeitpunkt } from "./basis.js";
import { D, meine, herzen, veraltet, einmal } from "./daten.js";
import { alarme, suchauftraege, treffer, nameVon, verstanden } from "./auftraege.js";
import * as fundgrube from "./fundgrube.js";
import * as sortiment from "./sortiment.js";
import { suchfeld, reihe, hinweis, abschnitt } from "./bausteine.js";

export const titel = "Start";
const K = 20;
let auftrag = "suchen";
export function oeffne(p) { auftrag = p.get("auftrag") || "suchen"; }
export const lage = () => 0;
export const adresse = () => `#/start${auftrag === "suchen" ? "" : `?auftrag=${encodeURIComponent(auftrag)}`}`;
export const neuGeladen = () => {};
export const suche = (text) => (text.trim() ? `#/sortiment?q=${encodeURIComponent(text.trim())}` : "");
export const geruest = () => `<div class="titel"><div><h1>Start</h1><p data-teil="summe"></p></div>${suchfeld("", "Name, Art oder Artikelnummer, weltweit")}</div>
  <div data-teil="hinweise"></div><div data-teil="fremd"></div><div data-teil="de"></div><div data-teil="suchen"></div>`;

const neu = einmal(() => ({ fremd: sortiment.vorschau({ ort: "ausland", stand: "neu" }, K), de: sortiment.vorschau({ ort: "de", stand: "neu" }, K) }));
export function teile() {
  const v = neu(), h = herzen(), da = suchauftraege().filter(verstanden).map((r) => ({ r, n: new Set(treffer(r).map((o) => o.produkt)).size })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (!da.some((x) => x.r.id === auftrag)) auftrag = "suchen";
  const s = fundgrube.vorschau({ markt: "alle", auftrag }, K), alle = auftrag === "suchen" ? s.n : fundgrube.vorschau({ markt: "alle", auftrag: "suchen" }, 1).n, gefunden = alarme().filter((x) => x.da);
  return {
    summe: `Stand ${zeitpunkt(D.meta.updated)}`,
    hinweise: [D.dienst.ok ? "" : hinweis(esc(D.dienst.fehler)), ...veraltet(meine()).map((x) => hinweis(`<b>${esc(x.name)}:</b> Stand vom ${zeitpunkt(x.last_ok)}. IKEA liefert dort seitdem keine Angebote.`)),
      gefunden.length ? hinweis(`<b>Alarm:</b> ${gefunden.map((x) => `<a href="${esc(x.ziel)}">${esc(x.name)}</a> ${esc(x.text)}`).join("; ")}`) : ""].join(""),
    fremd: abschnitt("Neu, noch nicht in Deutschland", "ganze Serien zuerst", v.fremd.n, v.fremd.ziel, v.fremd.karten, h),
    de: abschnitt("Neu in Deutschland", "in den letzten 30 Tagen", v.de.n, v.de.ziel, v.de.karten, h),
    suchen: suchauftraege().length ? abschnitt("Deine Suchaufträge", "jetzt in der Fundgrube", s.n, s.ziel, s.karten, h, da.length > 1 ? reihe("auftrag", "Suchauftrag", [[{ wert: "suchen", text: "Alle", n: alle, an: auftrag === "suchen" }, ...da.map((x) => ({ wert: x.r.id, text: nameVon(x.r), n: x.n, an: auftrag === x.r.id }))]]) : "")
      : `<p class="still">Noch keine Suchaufträge: <a href="#/fundgrube">in der Fundgrube filtern und merken</a></p>`,
  };
}
export const tu = { auftrag(w) { auftrag = w; } };

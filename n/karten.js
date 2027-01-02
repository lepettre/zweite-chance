// Neubau, Karten: macht aus Artikeln das, was liste() zeigt. Überall derselbe Aufbau und dasselbe Ziel; Deutschland geht vor.
import { esc, euro, anzahl } from "./basis.js?v=3577439";
import { land, zwillingArtikel, nochImMarkt, angebotsNach } from "./waren.js?v=3577439";

export const zuArtikel = (id) => `#/artikel?id=${encodeURIComponent(id)}`;
export const zuNummer = (no) => `#/artikel?no=${encodeURIComponent(no)}`;
export const zuAngebot = (id) => `#/artikel?angebot=${encodeURIComponent(id)}`;
export function zielVon(w) {
  if (w.a && !w.a.weg) return zuArtikel(w.a.id);
  const z = w.a ? null : zwillingArtikel(w.id);
  return z ? zuArtikel(z.id) : w.a ? zuArtikel(w.a.id) : w.x ? zuArtikel(w.id) : zuNummer(w.no);
}
export const spanne = (e) => (!e.length ? "" : Math.min(...e) === Math.max(...e) ? euro(e[0]) : `${euro(Math.min(...e))} bis ${euro(Math.max(...e))}`);
export const inLaendern = (cc) => (cc.length === 1 ? `nur in ${land(cc[0])}` : cc.length < 4 ? `nur in ${cc.map(land).join(", ")}` : `in ${cc.length} anderen Ländern`);
/** Wo gibt es den Artikel? Ein Satzteil, überall gleich */
export function wo(w) {
  if (w.stand === "weg") return "nicht mehr erhältlich";
  if (w.klasse === "hier") return "doch bei IKEA Deutschland";
  const rest = !w.a && nochImMarkt(w.id); if (rest) return `in Deutschland nur noch in ${anzahl(rest.n, "Markt", "Märkten")}`;
  if (w.stand === "ausland") return `${inLaendern(w.laender.map((l) => l.cc))}${w.klasse === "unklar" ? ", Zuordnung zu Deutschland unklar" : ""}`;
  if (w.a && !w.a.weg) return w.euro.length ? `Ausland ${spanne(w.euro)}` : "";
  return w.klasse === "ausfuehrung" ? "in Deutschland als andere Ausführung" : `in Deutschland nur in ${anzahl(w.maerkte, "Markt", "Märkten")}`;
}
/** Dasselbe für die eine Zeile einer Kachel */
const woKurz = (w) => (!w.a && nochImMarkt(w.id) ? wo(w) : w.klasse === "hier" || w.klasse === "unklar" ? { hier: "doch in Deutschland", unklar: "Zuordnung unklar" }[w.klasse] : w.stand === "de" && w.a && !w.a.weg ? (w.euro.length ? `Ausland ab ${euro(Math.min(...w.euro))}` : "") : w.stand === "de" && w.klasse !== "ausfuehrung" ? `nur in ${anzahl(w.maerkte, "Markt", "Märkten")}` : w.klasse === "ausfuehrung" ? "hier andere Ausführung" : wo(w));
export function warenKarte(w, cc = "") {
  const l = cc && w.laender.find((x) => x.cc === cc), n = (angebotsNach().get(w.no) || []).length;
  return { ziel: zielVon(w), bild: w.bild, name: w.name, art: w.art, no: w.no, preis: l?.e ?? w.preis, ab: !l && w.ab, vorher: !l && w.a && !w.a.weg ? w.a.prev : 0,
    fakten: [n ? `<b>${n} in der Fundgrube</b>` : "", w.neu ? "<b>neu</b>" : "", l ? `Preis in ${esc(land(cc))}` : esc(wo(w))].filter(Boolean).join(" · "),
    kurz: n ? `<b>${n} in der Fundgrube</b>` : l ? `Preis in ${esc(land(cc))}` : esc(woKurz(w)) };
}

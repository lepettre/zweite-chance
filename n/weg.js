// Neubau, Weg eines Produkts: alle datierten Ereignisse aus Ländern, Sortiment, Preis und Fundgrube in einer Reihe. Nur Gemessenes, nichts geschätzt.
import { esc, euro, tag, anzahl, HEUTE } from "./basis.js?v=3577439";
import { D, einmal, verlauf, wegSeit, inMaerkten, marktName, meine } from "./daten.js?v=3577439";
import { laenderVon, land, flagge, auslandNach, ware } from "./waren.js?v=3577439";

const jeProdukt = einmal(() => { const m = new Map(); for (const a of D.artikel.values()) if (!a.huelle) (m.get(a.produkt) || m.set(a.produkt, []).get(a.produkt)).push(a.id); return m; });
/** Alle Artikelnummern desselben Produkts, Farben und Größen zusammen */
export const nummernVon = (id) => { const a = D.artikel.get(id); return a && !a.huelle ? jeProdukt().get(a.produkt) : auslandNach().get(id)?.ids || [id]; };
export const kurz = (t) => `${t.slice(8, 10)}.${t.slice(5, 7)}.`;
const namen = (cc, max = 4) => cc.length > max ? `${cc.slice(0, max).map((c) => `${flagge(c)} ${land(c)}`).join(", ")} und ${cc.length - max} weitere` : cc.map((c) => `${flagge(c)} ${land(c)}`).join(", ");

/** Stationen: [{ am, art: vorher|land|marke|de|preis|fund|weg|offen, titel, text (HTML) }], nach Tag geordnet */
export function wegVon(id) {
  const ids = nummernVon(id), L = D.laender, start = D.ersterTag, r = [], de = ids.map((i) => D.artikel.get(i)).filter((a) => a && !a.huelle), tage = new Map(), marken = new Map(), vorher = new Set();
  for (const i of ids) {
    const fs = L?.fs?.[i] || {}, nw = L?.nw?.[i] || {};
    for (const { cc } of laenderVon(i)) if (!fs[cc]) vorher.add(cc);
    for (const [cc, t] of Object.entries(fs)) (tage.get(tag(t)) || tage.set(tag(t), new Set()).get(tag(t))).add(cc);
    for (const [cc, t] of Object.entries(nw)) if (!fs[cc] && !(marken.get(cc) <= tag(t))) marken.set(cc, tag(t));
  }
  const deVorher = de.some((a) => !a.neuAm), alt = [...(deVorher ? ["de"] : []), ...vorher];
  if (alt.length) r.push({ am: "", art: "vorher", titel: `schon vor dem ${kurz(start)}`, text: alt.length > 3 ? `in ${deVorher ? "Deutschland und " : ""}${anzahl(vorher.size, "anderen Land", "anderen Ländern")}` : `in ${namen(alt)}`, cc: alt });
  for (const [am, cc] of tage) { const neu = [...cc].filter((c) => !vorher.has(c)), dort = [...cc].filter((c) => vorher.has(c)); if (dort.length) r.push({ am, art: "land", titel: "neue Farbe oder Größe", text: `in ${namen(dort)}`, cc: dort, farbe: true }); if (neu.length) r.push({ am, art: "land", titel: "erscheint in", text: namen(neu), cc: neu }); }
  const jeTag = new Map(); for (const [cc, t] of marken) (jeTag.get(t) || jeTag.set(t, []).get(t)).push(cc);
  for (const [am, cc] of jeTag) r.push({ am, art: "marke", titel: "von IKEA als neu markiert", text: `in ${namen(cc)}`, cc });
  const neuDe = new Map(); for (const a of de) if (a.neuAm) (neuDe.get(a.neuAm) || neuDe.set(a.neuAm, []).get(a.neuAm)).push(a);
  let erste = !deVorher; for (const am of [...neuDe.keys()].sort()) { const l = neuDe.get(am); r.push({ am, art: "de", titel: erste ? "neu in Deutschland" : l.length > 1 ? `${l.length} neue Farben oder Größen` : "neue Farbe oder Größe", text: erste ? `für ${euro(Math.min(...l.map((a) => verlauf(a)[0]?.[1] ?? a.price)))}` : esc([...new Set(l.map((a) => [a.col, a.measure].filter(Boolean).join(", ")))].slice(0, 2).join(" · ")) }); erste = false; }
  const preise = new Map(); for (const a of de) verlauf(a).forEach(([t, v], i, l) => { if (i && v != null && l[i - 1][1] != null && v !== l[i - 1][1]) (preise.get(tag(t)) || preise.set(tag(t), []).get(tag(t))).push([l[i - 1][1], v]); });
  for (const [am, l] of preise) { const [von, auf] = l[0], runter = auf < von; r.push({ am, art: "preis", gut: runter, titel: runter ? "Preis gesenkt" : "Preis erhöht", text: `${euro(von)} auf <b class="${runter ? "gut" : "teurer"}">${euro(auf)}</b>${l.length > 1 ? `, ${l.length} Farben oder Größen` : ""}` }); }
  const nos = new Set(ids.map((i) => i.replace(/^s/, ""))), da = D.angebote.filter((o) => nos.has(o.no)), alle = [...da, ...(D.archiv || []).filter((o) => nos.has(o.no))];
  if (alle.length) { const eig = da.filter((o) => meine().includes(o.markt)), erst = alle.map((o) => (o.alter === null ? "" : tag(o.seit || ""))).sort()[0]; r.push({ am: erst || start, art: "fund", titel: erst ? "erstmals in der Fundgrube" : "in der Fundgrube", text: `${anzahl(alle.length, "Angebot", "Angebote")} ab ${euro(Math.min(...alle.map((o) => o.preis)))}${da.length ? `, jetzt ${da.length}${eig.length ? `, auch in ${esc(marktName(eig[0].markt))}` : ""}` : ", gerade keins"}` }); }
  const weg = de.length && de.every((a) => a.weg) ? de.map((a) => tag(wegSeit(a) || "")).sort().pop() : ""; if (weg) r.push({ am: weg, art: "weg", titel: "in Deutschland ausgelistet", text: "" });
  r.sort((a, b) => a.am.localeCompare(b.am) || (a.art === "fund") - (b.art === "fund"));
  const maerkte = ids.reduce((s, i) => Math.max(s, inMaerkten(i) || 0), 0), w = ware(ids[0].replace(/^s/, ""));
  if (!de.length) r.push({ am: HEUTE, art: "offen", titel: maerkte ? "in Deutschland nur im Markt" : w.klasse === "ausfuehrung" ? "in Deutschland als andere Ausführung" : w.klasse === "farbe" ? "in Deutschland nicht in dieser Farbe oder Größe" : "noch nicht in Deutschland", text: maerkte ? anzahl(maerkte, "Markt", "Märkte") : "" });
  else if (!weg) { const lebt = de.filter((a) => !a.weg), p = lebt.map((a) => a.price); r.push({ am: HEUTE, art: "heute", titel: "heute in Deutschland", text: `${p.length > 1 && Math.min(...p) !== Math.max(...p) ? "ab " : ""}${euro(Math.min(...p))}${lebt.some((a) => a.last) ? ", läuft aus" : ""}` }); }
  return r;
}

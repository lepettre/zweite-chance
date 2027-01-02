// Neubau, Schaubilder. Jeder Punkt hat Name und Wert, Reihenfolge ist die Aussage, Farbe wiederholt sie nur.
import { esc, euro, zahl, tag, HEUTE } from "./basis.js?v=3577439";

const lage = (v, von, bis) => `${Math.max(0, Math.min(100, ((v - von) / (bis - von || 1)) * 100)).toFixed(1)}%`;
/** Punktreihe: zeilen = [{ name, wert, text, dazu (HTML), ziel, art: gut | teurer | hier }], strich = Vergleichswert */
export function punktreihe(zeilen, strich, achse = null) {
  const w = [...zeilen.map((z) => z.wert), ...(strich != null ? [strich] : [])], lo = achse ? achse[0] : Math.min(...w), hi = achse ? achse[1] : Math.max(...w), rand = achse ? 0 : (hi - lo) * 0.05 || hi * 0.05 || 1, a = lo - rand, b = hi + rand;
  return `<div class="punkte">${zeilen.map((z) => `<${z.ziel ? `a href="${esc(z.ziel)}"${z.extern ? ' target="_blank" rel="noopener"' : ""}` : "p"} class="${z.art || ""}"><span class="wer">${esc(z.name)}</span><span class="bahn">${strich != null ? `<u style="left:${lage(strich, a, b)}"></u>` : ""}<i style="left:${lage(z.wert, a, b)}"></i></span><span class="wert">${esc(z.text)}</span><span class="dazu">${z.dazu || ""}</span></${z.ziel ? "a" : "p"}>`).join("")}</div>`;
}
/** Balken: zeilen = [{ name, n, text, ziel }], vom größten Wert aus gemessen */
export function balken(zeilen, max = Math.max(...zeilen.map((z) => z.n), 1)) {
  const art = (z) => (z.ziel ? `a href="${esc(z.ziel)}"` : z.tu ? `button data-tu="${z.tu}" data-wert="${esc(z.wert)}" aria-pressed="${!!z.an}"` : "p"), zu = (z) => (z.ziel ? "a" : z.tu ? "button" : "p");
  return `<div class="balken">${zeilen.map((z) => `<${art(z)}><span class="wer">${esc(z.name)}</span><span class="bahn"><i style="width:${lage(z.n, 0, max)}"></i></span><span class="wert">${z.text ?? zahl(z.n)}</span></${zu(z)}>`).join("")}</div>`;
}
/** Preisverlauf: Stufenlinie = regulärer Preis, kurze Striche = Angebote der Fundgrube in ihrer Laufzeit */
export function verlaufsbild(preise, ende, angebote, ab) {
  const B = innerWidth < 700 ? 360 : 640, H = 170, L = 8, R = 8, O = 22, U = 24, t = (d) => Date.parse(`${tag(d)}T12:00:00Z`), t0 = t(ab), t1 = Math.max(t(HEUTE), t0 + 864e5), x = (d) => L + ((Math.min(Math.max(t(d), t0), t1) - t0) / (t1 - t0)) * (B - L - R);
  const alle = [...preise.map((p) => p[1]), ...angebote.map((o) => o.preis)].filter((v) => v != null), hi = Math.max(...alle) * 1.08, lo = Math.min(...alle) * 0.85, y = (v) => O + (1 - (v - lo) / (hi - lo)) * (H - O - U);
  let d = ""; preise.forEach(([am, v], i) => { d += i ? `H${x(am).toFixed(1)}V${y(v).toFixed(1)}` : `M${L} ${y(v).toFixed(1)}`; }); if (preise.length) d += `H${x(ende || HEUTE).toFixed(1)}`;
  const kurz = (s) => `${tag(s).slice(8, 10)}.${tag(s).slice(5, 7)}.`;
  return `<svg class="verlauf" viewBox="0 0 ${B} ${H}" role="img" aria-label="Preisverlauf seit ${kurz(ab)}">${angebote.map((o) => `<line class="fund" x1="${x(o.von).toFixed(1)}" x2="${Math.max(x(o.bis || HEUTE), x(o.von) + 4).toFixed(1)}" y1="${y(o.preis).toFixed(1)}" y2="${y(o.preis).toFixed(1)}"><title>${esc(o.name)}: ${euro(o.preis)}</title></line>`).join("")}<path d="${d}"/>${preise.map(([am, v], i) => (i === 0 || i > preise.length - 4 ? `<text x="${Math.min(x(i ? am : ab) + 2, B - 70).toFixed(1)}" y="${(y(v) + (i && v < preise[i - 1][1] ? 17 : -7)).toFixed(1)}">${euro(v)}</text>` : "")).join("")}<text class="achse" x="${L}" y="${H - 4}">${kurz(ab)}</text><text class="achse" x="${B - R}" y="${H - 4}" text-anchor="end">heute</text></svg>`;
}
/** Weg eines Produkts als Strecke: jede Station mit Tag, Ereignis und Namen. lang = untereinander */
export function strecke(stationen, lang = false) {
  return `<ol class="strecke${lang ? " lang" : ""}">${stationen.map((s) => `<li class="st-${s.art}${s.gut ? " st-gut" : ""}"><time>${s.am ? (s.am === HEUTE ? "heute" : `${s.am.slice(8, 10)}.${s.am.slice(5, 7)}.`) : "vorher"}</time><i></i><span><b>${s.titel}</b>${s.text ? ` <span>${s.text.replace(/(\d) €/g, "$1\u00a0€")}</span>` : ""}</span></li>`).join("")}</ol>`;
}

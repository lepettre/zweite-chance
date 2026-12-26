// Neubau, Filter: ein Durchgang für alle Seiten. Innerhalb einer Reihe eine Auswahl, zwischen den Reihen UND.
// auswahl = { name: { trifft(x, wert), werte(x) } }; gezählt wird je Schlüssel (Produkt) nur einmal.
import { fold } from "./basis.js?v=9ead8ce";

export const worte = (frage) => fold(frage || "").split(/\s+/).filter(Boolean);
/** Treffer und, je Filter, was bei jeder anderen Auswahl übrig bliebe. */
export function auswerten(liste, z, auswahl, schluessel) {
  const w = worte(z.q), namen = Object.keys(auswahl), treffer = [], zahlen = Object.fromEntries(namen.map((k) => [k, new Map()]));
  const dazu = (k, x) => { for (const v of auswahl[k].werte(x)) (zahlen[k].get(v) || zahlen[k].set(v, new Set()).get(v)).add(schluessel(x)); };
  for (const x of liste) {
    if (!w.every((t) => x.suche.includes(t))) continue;
    const daneben = namen.filter((k) => z[k] && !auswahl[k].trifft(x, z[k]));
    if (!daneben.length) { treffer.push(x); for (const k of namen) dazu(k, x); } else if (daneben.length === 1) dazu(daneben[0], x);
  }
  return { treffer, n: (k, v) => zahlen[k].get(v)?.size || 0, werte: (k) => [...zahlen[k].keys()] };
}
/** Die ersten k Einträge, jeder Name nur einmal: eine Vorschau zeigt Verschiedenes */
export const jeName = (l, name, k) => { const da = new Set(), r = []; for (const x of l) { if (r.length === k) break; if (!da.has(name(x))) { da.add(name(x)); r.push(x); } } return r; };
/** Zustand einer Seite <-> Adresse. vorgabe = { name: Standardwert } */
export const ausAdresse = (p, vorgabe) => Object.fromEntries(Object.entries(vorgabe).map(([k, v]) => [k, p.get(k) || v]));
export function alsAdresse(name, z, vorgabe) {
  const p = new URLSearchParams(); for (const [k, v] of Object.entries(z)) if (v && v !== vorgabe[k]) p.set(k, v);
  return `#/${name}${p.size ? `?${p}` : ""}`;
}

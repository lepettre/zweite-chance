// Neubau, Grundlagen: Schreibweisen, Zahlen, Speicher, Meldungen. Keine Daten, keine Seiten.
export const ZC = window.ZC;
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fold = (t) => ZC.fold(String(t || ""));

const NF = new Intl.NumberFormat("de-DE"), NF2 = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const zahl = (v) => (v == null ? "–" : NF.format(v));
export const euro = (v) => (v == null ? "–" : `${NF2.format(v)} €`);
export const anzahl = (n, eins, viele) => `${zahl(n)} ${n === 1 ? eins : viele}`;
export function preis(v) {
  if (v == null) return "–";
  const [e, c] = Number(v).toFixed(2).split(".");
  return `<span class="preis">${NF.format(+e)}<sup>,${c === "00" ? "–" : c}</sup><small>€</small></span>`;
}

export const tag = (ts) => (ts ? String(ts).slice(0, 10) : "");
export const HEUTE = new Date().toISOString().slice(0, 10);
export const tageBis = (von, bis = HEUTE) => Math.round((Date.parse(`${tag(bis)}T12:00:00Z`) - Date.parse(`${tag(von)}T12:00:00Z`)) / 864e5);
export const vorTagen = (n) => (n <= 0 ? "heute" : n === 1 ? "gestern" : `vor ${n} Tagen`);
export const zeitpunkt = (ts) => (ts ? `${new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(ts))} Uhr` : "–");

// Dieselben Schlüssel wie die bisherige App: Anmeldung, Märkte und Einstellungen gelten in beiden.
export const LS = { key: "zc.k", pw: "zc.p", rules: "zc.rules", lastVisit: "zc.lastVisit", mine: "zc.mymarkets", workerUrl: "zc.w", view: "zc.v3.view", notes: "zc.notes", geo: "zc.geo", countries: "zc.mycountries" };
export const lies = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } };
export const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* privater Modus */ } };

export function melde(html, ms = 5000) {
  const el = document.createElement("div");
  el.innerHTML = html;
  $("#meldungen").append(el);
  setTimeout(() => el.remove(), ms);
}
export const doppeltBestaetigt = (was) => confirm(`${was}\n\nBestätigung 1 von 2.`) && confirm(`Wirklich? ${was}\n\nBestätigung 2 von 2. Der frühere Stand bleibt wiederherstellbar.`);

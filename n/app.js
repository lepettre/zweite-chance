// Neubau, Start: Anmeldung, Seitenwahl, Klicks, Zurück-Stellung. Jede Seite liefert titel, oeffne, adresse, geruest, teile, tu, suche.
import { $, ZC, LS, esc, merke, lies, melde, doppeltBestaetigt } from "./basis.js?v=3577439";
import { D, FalschesPasswort, anmelden, schonAngemeldet, ladeAlles, gibtNeues, ladeProtokoll, neueNachrichten, ladeBefunde, offeneBefunde, herzRegeln, speichereRegeln, neueId, gesichertesFoto } from "./daten.js?v=3577439";
import { kopf, zeichne, suchfeld, suchmarke } from "./bausteine.js?v=3577439";
import { weltweit } from "./filter.js?v=3577439";
import * as start from "./start.js?v=3577439";
import * as fundgrube from "./fundgrube.js?v=3577439";
import * as merkliste from "./merkliste.js?v=3577439";
import * as sortiment from "./sortiment.js?v=3577439";
import * as analyse from "./analyse.js?v=3577439";
import * as fuerdich from "./fuerdich.js?v=3577439";
import * as einstellungen from "./einstellungen.js?v=3577439";
import * as artikel from "./artikel.js?v=3577439";

export const VERSION = "2.109";
const SEITEN = { start, fundgrube, merkliste, sortiment, artikel, analyse, fuerdich, einstellungen }, STAND = "zc.n.stand";
let seite = null, bereich = "", vorwaerts = false;

const zeigeKopf = () => { const h = kopf(seite.bereich?.() || bereich, VERSION, neueNachrichten(), offeneBefunde().length), el = $("#kopf"); if (el._html !== h) { el.innerHTML = el._html = h; $("[data-platz]", el).replaceWith(feldImKopf); } };
/** Ein Suchfeld für alle Seiten: bleibt beim Neuzeichnen des Kopfs stehen, damit nichts Getipptes verloren geht */
const feldImKopf = (() => { const d = document.createElement("div"); d.innerHTML = suchfeld(); return d.firstElementChild; })();
let ueberall = false;                                    // Marke weggetippt: die nächste Suche gilt weltweit
const zeigeOrt = () => { const ort = ueberall ? [] : seite.suchort?.() || [], el = $("[data-ort]", feldImKopf), h = suchmarke(ort); if (el._html !== h) el.innerHTML = el._html = h; $("input", feldImKopf).setAttribute("aria-label", `${ort.join(", ") || "Weltweit"} suchen`); };
const zeigeSuche = () => { ueberall = false; zeigeOrt(); $("input", feldImKopf).value = seite.sucht?.() || ""; };
const zeige = () => { zeichne($("#seite"), seite.teile()); zeigeOrt(); document.title = `${seite.titel} · Överblick`; };
const staende = () => { try { return JSON.parse(sessionStorage.getItem(STAND)) || {}; } catch { return {}; } };
const merkeStand = () => { if (seite) try { sessionStorage.setItem(STAND, JSON.stringify({ ...staende(), [seite.adresse()]: { y: scrollY, gezeigt: seite.lage() } })); } catch { /* privater Modus */ } };
/** Safari erlaubt nur 100 Adressänderungen in 30 Sekunden und wirft sonst einen Fehler. Der darf nie das Zeichnen verhindern; die Adresse folgt dann später. */
let spaeter = 0;
function schreibeAdresse() {
  clearTimeout(spaeter); const h = seite.adresse(); if (location.hash === h) return;
  try { history.replaceState(null, "", h); } catch { spaeter = setTimeout(schreibeAdresse, 5000); }
}
function oeffne(zurueck) {
  const [name, frage] = location.hash.replace(/^#\/?/, "").split("?");
  bereich = SEITEN[name] ? name : "start"; seite = SEITEN[bereich];
  const hier = zurueck && staende()[location.hash];
  seite.oeffne(new URLSearchParams(frage || ""), hier ? hier.gezeigt : 0);
  $("#seite").innerHTML = seite.geruest(); zeigeKopf(); zeigeSuche(); zeige();
  schreibeAdresse();
  scrollTo(0, hier ? hier.y : 0);
  for (const b of document.querySelectorAll('.reihe [aria-pressed="true"]')) { const r = b.parentElement; if (b.offsetLeft + b.offsetWidth > r.clientWidth) r.scrollLeft = b.offsetLeft - 16; }   // Gewähltes sichtbar
}

async function herz(no, name) {
  const alt = herzRegeln(no);
  if (alt.length) { if (!doppeltBestaetigt(`„${name}“ nicht mehr merken?`)) return; await speichereRegeln({ weg: alt }); melde("Entfernt. Der frühere Stand bleibt unter Einstellungen wiederherstellbar."); return; }
  await speichereRegeln({ dazu: [{ id: neueId(), name: `${name} ${ZC.fmtArticle(no)}`, enabled: true, notify: false, article_numbers: [ZC.fmtArticle(no)] }] });
  melde(`„${esc(name)}“ gemerkt.`);
}

document.addEventListener("click", async (e) => {
  if (e.target.closest('a[href^="#/"]')) { vorwaerts = true; setTimeout(() => { vorwaerts = false; }, 500); }
  const an = e.target.closest("[data-an]"); if (an) { an.setAttribute("aria-pressed", an.getAttribute("aria-pressed") !== "true"); return; }      // Auswahl in einem Formular, gilt erst mit Speichern
  const b = e.target.closest("[data-tu]"); if (!b || !seite) return;
  const { tu, wert, name } = b.dataset;
  try { await (tu === "herz" ? herz(wert, name) : seite.tu[tu]?.(wert)); } catch (f) { melde(`<b>Nicht gespeichert.</b> ${esc(f.message)}`, 8000); }
  schreibeAdresse(); if (tu === "suchwort") zeigeSuche(); zeige();
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  const werte = new FormData(f); for (const b of f.querySelectorAll('[data-an][aria-pressed="true"]')) werte.append(b.dataset.an, b.value);
  try { await seite.tu[f.dataset.form](f.dataset.wert, werte); } catch (x) { melde(`<b>Nicht gespeichert.</b> ${esc(x.message)}`, 8000); return; }
  f.reset(); zeige();
});
document.addEventListener("nachgeladen", () => { if (seite) { zeigeKopf(); zeige(); } });      // eine Seite hat Daten nachgeladen
// Gesucht wird erst mit Eingabetaste oder Lupe, nie beim Tippen; ein geleertes Feld hebt die Suche auf
function suche(feld) {
  const text = feld.value, ziel = ueberall && text.trim() ? weltweit(text) : seite.suche(text); feld.blur();
  if (!ziel) { schreibeAdresse(); zeige(); return; }
  merkeStand(); try { history.pushState(null, "", ziel); } catch { location.hash = ziel; return; } oeffne(false);
}
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[data-suche]")) { e.preventDefault(); suche(e.target); } });
document.addEventListener("click", (e) => { const l = e.target.closest("[data-suchen]"); if (l) { e.preventDefault(); suche($("[data-suche]", l.parentElement)); } });
document.addEventListener("click", (e) => {             // × an der Marke: steht schon ein Wort da, gleich weltweit suchen, sonst weiterschreiben
  if (!e.target.closest("[data-weltweit]")) return; e.preventDefault();
  const feld = $("[data-suche]", feldImKopf); ueberall = true; zeigeOrt(); if (feld.value.trim()) suche(feld); else feld.focus();
});
document.addEventListener("input", (e) => { if (e.target.matches("[data-suche]") && !e.target.value && seite.sucht?.()) { seite.suche(""); schreibeAdresse(); zeige(); } });
document.addEventListener("error", async (e) => {        // Bild bei IKEA nicht mehr da: gesichertes Foto, sonst leere Fläche
  const im = e.target; if (!(im instanceof HTMLImageElement) || im.dataset.ersatz) return;
  im.dataset.ersatz = "1"; const b = await gesichertesFoto(im.src).catch(() => null); if (b) im.src = b; else im.hidden = true;
}, true);
addEventListener("hashchange", () => { const vor = vorwaerts; vorwaerts = false; merkeStand(); oeffne(!vor); });      // gilt nur für diesen einen Wechsel
addEventListener("pagehide", merkeStand);

function anmeldung() {
  document.title = "Zugang"; $("#kopf").innerHTML = "";
  $("#seite").innerHTML = `<form class="zugang"><h1>Zugang</h1><input type="password" autocomplete="current-password" placeholder="Passwort" aria-label="Passwort" required><button>Öffnen</button><p role="status"></p></form>`;
  const f = $(".zugang"), feld = $("input", f);
  feld.focus();
  return new Promise((fertig) => { f.onsubmit = async (e) => {
    e.preventDefault(); $("p", f).textContent = "Wird geprüft …"; $("button", f).disabled = true;
    try { await anmelden(feld.value); $("#seite").innerHTML = `<p class="still">Lade …</p>`; fertig(); }
    catch (x) { $("p", f).textContent = x instanceof FalschesPasswort ? "Passwort stimmt nicht." : `Fehler: ${x.message}`; $("button", f).disabled = false; feld.select(); }
  }; });
}
/** Eine offene App bekam bisher nur neue Daten, nie die neue Version. Beim Zurückkehren wird sie geladen, Seite und Stelle bleiben. */
const meineFassung = /app\.js\?v=(\w+)/.exec(import.meta.url)?.[1];
async function neueVersion() {
  if (!meineFassung || !navigator.onLine) return;
  const da = /n\/app\.js\?v=(\w+)/.exec(await fetch("neubau.html", { cache: "no-store" }).then((r) => (r.ok ? r.text() : "")))?.[1];
  if (!da || da === meineFassung || sessionStorage.getItem("zc.n.geladen") === da) return;
  if (feldImKopf.contains(document.activeElement) || document.querySelector("form :focus")) return;      // nie beim Tippen
  sessionStorage.setItem("zc.n.geladen", da); merkeStand(); location.reload();
}
async function auffrischen() { if (!(await gibtNeues())) return; await ladeAlles(); await Promise.all([ladeProtokoll(), ladeBefunde()]); zeigeKopf(); for (const s of Object.values(SEITEN)) s.neuGeladen(); zeige(); melde("Neue Daten geladen."); }

(async () => {
  history.scrollRestoration = "manual";
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  neueVersion().catch(() => {});
  if (!(await schonAngemeldet())) await anmeldung();
  await ladeAlles();
  oeffne(performance.getEntriesByType("navigation")[0]?.type !== "navigate");
  ladeProtokoll().then(() => { if (D.protokoll && lies(LS.notes, null) == null) merke(LS.notes, D.protokoll.sent?.at(-1)?.ts || new Date().toISOString()); zeigeKopf(); });
  ladeBefunde().then(() => document.dispatchEvent(new Event("nachgeladen")));
  const besuch = () => merke(LS.lastVisit, new Date().toISOString());
  setTimeout(besuch, 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) besuch(); else neueVersion().catch(() => {}).then(auffrischen).catch(() => {}); });
  setInterval(() => auffrischen().catch(() => {}), 6e5);
})().catch((e) => { $("#seite").innerHTML = `<p class="hinweis"><b>Start fehlgeschlagen:</b> ${esc(e.message)}</p>`; });

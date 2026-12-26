// Neubau, Start: Anmeldung, Seitenwahl, Klicks, Zurück-Stellung. Jede Seite liefert titel, oeffne, adresse, geruest, teile, tu, suche.
import { $, ZC, LS, esc, merke, lies, melde, doppeltBestaetigt } from "./basis.js?v=9ead8ce";
import { D, FalschesPasswort, anmelden, schonAngemeldet, ladeAlles, gibtNeues, ladeProtokoll, neueNachrichten, herzRegeln, speichereRegeln, neueId, gesichertesFoto } from "./daten.js?v=9ead8ce";
import { kopf, zeichne } from "./bausteine.js?v=9ead8ce";
import * as start from "./start.js?v=9ead8ce";
import * as fundgrube from "./fundgrube.js?v=9ead8ce";
import * as merkliste from "./merkliste.js?v=9ead8ce";
import * as sortiment from "./sortiment.js?v=9ead8ce";
import * as analyse from "./analyse.js?v=9ead8ce";
import * as artikel from "./artikel.js?v=9ead8ce";

export const VERSION = "2.91";
const SEITEN = { start, fundgrube, merkliste, sortiment, artikel, analyse }, STAND = "zc.n.stand";
let seite = null, bereich = "", vorwaerts = false;

const zeigeKopf = () => { const h = kopf(seite.bereich?.() || bereich, VERSION, neueNachrichten()), el = $("#kopf"); if (el._html !== h) el.innerHTML = el._html = h; };
const zeige = () => { zeichne($("#seite"), seite.teile()); document.title = `${seite.titel} · Överblick`; };
const staende = () => { try { return JSON.parse(sessionStorage.getItem(STAND)) || {}; } catch { return {}; } };
const merkeStand = () => { if (seite) try { sessionStorage.setItem(STAND, JSON.stringify({ ...staende(), [seite.adresse()]: { y: scrollY, gezeigt: seite.lage() } })); } catch { /* privater Modus */ } };
function oeffne(zurueck) {
  const [name, frage] = location.hash.replace(/^#\/?/, "").split("?");
  bereich = SEITEN[name] ? name : "start"; seite = SEITEN[bereich];
  const hier = zurueck && staende()[location.hash];
  seite.oeffne(new URLSearchParams(frage || ""), hier ? hier.gezeigt : 0);
  $("#seite").innerHTML = seite.geruest(); zeigeKopf(); zeige();
  history.replaceState(null, "", seite.adresse());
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
  const b = e.target.closest("[data-tu]"); if (!b || !seite) return;
  const { tu, wert, name } = b.dataset;
  try { await (tu === "herz" ? herz(wert, name) : seite.tu[tu]?.(wert)); } catch (f) { melde(`<b>Nicht gespeichert.</b> ${esc(f.message)}`, 8000); }
  history.replaceState(null, "", seite.adresse()); zeige();
});
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("[data-form]"); if (!f) return; e.preventDefault();
  try { await seite.tu[f.dataset.form](f.dataset.wert, new FormData(f)); } catch (x) { melde(`<b>Nicht gespeichert.</b> ${esc(x.message)}`, 8000); return; }
  f.reset(); zeige();
});
document.addEventListener("nachgeladen", () => { if (seite) { zeigeKopf(); zeige(); } });      // eine Seite hat Daten nachgeladen
let warte;
document.addEventListener("input", (e) => { if (!e.target.matches("[data-suche]")) return; clearTimeout(warte); warte = setTimeout(() => {
  const text = e.target.value, ziel = seite.suche(text);
  if (!ziel) { history.replaceState(null, "", seite.adresse()); zeige(); return; }
  merkeStand(); history.pushState(null, "", ziel); oeffne(false); const f = $("[data-suche]"); f.focus(); f.value = text; f.setSelectionRange(text.length, text.length);      // Suche der Startseite geht im Sortiment weiter
}, 120); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[data-suche]")) e.target.blur(); });
document.addEventListener("error", async (e) => {        // Bild bei IKEA nicht mehr da: gesichertes Foto, sonst leere Fläche
  const im = e.target; if (!(im instanceof HTMLImageElement) || im.dataset.ersatz) return;
  im.dataset.ersatz = "1"; const b = await gesichertesFoto(im.src).catch(() => null); if (b) im.src = b; else im.hidden = true;
}, true);
addEventListener("hashchange", () => { merkeStand(); oeffne(!vorwaerts); });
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
async function auffrischen() { if (!(await gibtNeues())) return; await ladeAlles(); for (const s of Object.values(SEITEN)) s.neuGeladen(); zeige(); melde("Neue Daten geladen."); }

(async () => {
  history.scrollRestoration = "manual";
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (!(await schonAngemeldet())) await anmeldung();
  await ladeAlles();
  oeffne(performance.getEntriesByType("navigation")[0]?.type !== "navigate");
  ladeProtokoll().then(() => { if (D.protokoll && lies(LS.notes, null) == null) merke(LS.notes, D.protokoll.sent?.at(-1)?.ts || new Date().toISOString()); zeigeKopf(); });
  const besuch = () => merke(LS.lastVisit, new Date().toISOString());
  setTimeout(besuch, 60000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) besuch(); else auffrischen().catch(() => {}); });
  setInterval(() => auffrischen().catch(() => {}), 6e5);
})().catch((e) => { $("#seite").innerHTML = `<p class="hinweis"><b>Start fehlgeschlagen:</b> ${esc(e.message)}</p>`; });

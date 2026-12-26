// Neubau, Start: Anmeldung, Seitenwahl, Klicks, Zurück-Stellung. Jede Seite liefert titel, oeffne, adresse, geruest, teile, tu, suche.
import { $, ZC, LS, esc, merke, lies, melde, doppeltBestaetigt } from "./basis.js";
import { D, FalschesPasswort, anmelden, schonAngemeldet, ladeAlles, gibtNeues, ladeProtokoll, neueNachrichten, herzRegeln, speichereRegeln, neueId, gesichertesFoto } from "./daten.js";
import { kopf, zeichne } from "./bausteine.js";
import * as fundgrube from "./fundgrube.js";

export const VERSION = "2.89";
const SEITEN = { fundgrube }, STAND = "zc.n.stand";
let seite = null;

const zeigeKopf = () => { const h = kopf("fundgrube", VERSION, neueNachrichten()), el = $("#kopf"); if (el._html !== h) el.innerHTML = el._html = h; };
const zeige = () => zeichne($("#seite"), seite.teile());
function oeffne(zurueck) {
  const [name, frage] = location.hash.replace(/^#\/?/, "").split("?");
  seite = SEITEN[name] || fundgrube;
  let alt = {}; try { alt = JSON.parse(sessionStorage.getItem(STAND)) || {}; } catch { /* ohne Merker von oben */ }
  const hier = zurueck && alt.adresse === location.hash;
  seite.oeffne(new URLSearchParams(frage || ""), hier ? alt.gezeigt : 0);
  $("#seite").innerHTML = seite.geruest(); zeigeKopf(); zeige();
  document.title = `${seite.titel} · Överblick`;
  history.replaceState(null, "", seite.adresse());
  scrollTo(0, hier ? alt.y : 0);
  for (const b of document.querySelectorAll('.reihe [aria-pressed="true"]')) { const r = b.parentElement; if (b.offsetLeft + b.offsetWidth > r.clientWidth) r.scrollLeft = b.offsetLeft - 16; }   // Gewähltes sichtbar
}
const merkeStand = () => { if (seite) try { sessionStorage.setItem(STAND, JSON.stringify({ adresse: seite.adresse(), y: scrollY, gezeigt: seite.lage() })); } catch { /* privater Modus */ } };

async function herz(no, name) {
  const alt = herzRegeln(no);
  if (alt.length) { if (!doppeltBestaetigt(`„${name}“ nicht mehr merken?`)) return; await speichereRegeln({ weg: alt }); melde("Entfernt. Der frühere Stand bleibt unter Einstellungen wiederherstellbar."); return; }
  await speichereRegeln({ dazu: [{ id: neueId(), name: `${name} ${ZC.fmtArticle(no)}`, enabled: true, notify: false, article_numbers: [ZC.fmtArticle(no)] }] });
  melde(`„${esc(name)}“ gemerkt.`);
}

document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-tu]"); if (!b || !seite) return;
  const { tu, wert, name } = b.dataset;
  try { await (tu === "herz" ? herz(wert, name) : seite.tu[tu]?.(wert)); } catch (f) { melde(`<b>Nicht gespeichert.</b> ${esc(f.message)}`, 8000); }
  history.replaceState(null, "", seite.adresse()); zeige();
});
let warte;
document.addEventListener("input", (e) => { if (!e.target.matches("[data-suche]")) return; clearTimeout(warte); warte = setTimeout(() => { seite.suche(e.target.value); history.replaceState(null, "", seite.adresse()); zeige(); }, 120); });
document.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.matches("[data-suche]")) e.target.blur(); });
document.addEventListener("error", async (e) => {        // Bild bei IKEA nicht mehr da: gesichertes Foto, sonst leere Fläche
  const im = e.target; if (!(im instanceof HTMLImageElement) || im.dataset.ersatz) return;
  im.dataset.ersatz = "1"; const b = await gesichertesFoto(im.src).catch(() => null); if (b) im.src = b; else im.hidden = true;
}, true);
addEventListener("hashchange", () => oeffne(false));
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
async function auffrischen() { if (!(await gibtNeues())) return; await ladeAlles(); fundgrube.neuGeladen(); zeige(); melde("Neue Daten geladen."); }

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

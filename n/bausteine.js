// Neubau, Bausteine: Jede Aufgabe hat genau ein Aussehen, und alle Seiten benutzen dieselben.
//   reihe()   Auswahl zum Antippen, immer mit Trefferzahl      reiter()  Sortierung und Darstellung
//   liste()   Produkte als Kacheln oder Zeilen                 hinweis() Meldung auf der Seite
import { klartext } from "./worte.js?v=3577439";
import { D } from "./daten.js?v=3577439";
import { kennzeichen } from "./waren.js?v=3577439";
import { $, LS, esc, zahl, euro, preis, lies, merke } from "./basis.js?v=3577439";

const HERZ = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3S3 14.8 3 9.2C3 6.4 5.1 4.5 7.6 4.5c1.9 0 3.5 1.1 4.4 2.7.9-1.6 2.5-2.7 4.4-2.7 2.5 0 4.6 1.9 4.6 4.7 0 5.6-9 11.1-9 11.1z"/></svg>';
const GLOCKE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a5 5 0 0 0-5 5v3.6L5.4 16h13.2L17 12.6V9a5 5 0 0 0-5-5zM10 18.5a2 2 0 0 0 4 0"/></svg>';
const RAD = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></svg>';
const ZEILEN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>', KACHELN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z"/></svg>';
const LUPE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg>';

/** Seiten, die noch nicht umgezogen sind, öffnen in der bisherigen App. */
export const ALT = (pfad) => `index.html#/${pfad}`;
const BEREICHE = [["start", "Start", "#/start"], ["fundgrube", "Fundgrube", "#/fundgrube"], ["merkliste", "Merkliste", "#/merkliste"], ["sortiment", "Sortiment", "#/sortiment"], ["zeit", "Time Machine", "#/sortiment?tag=neu"], ["analyse", "Analyse", "#/analyse"]];
export function kopf(aktiv, version, neu = 0, befunde = 0) {
  return `<div class="kopf"><a class="marke" href="#/start" aria-label="Überblick, zur Startseite"><img src="icons/icon.svg" alt="" width="22" height="22"><b>ÖVERBLICK</b> <small>${version}</small></a>
    <nav aria-label="Bereiche">${BEREICHE.map(([k, n, h]) => `<a href="${h}"${k === aktiv ? ' aria-current="page"' : ""}>${n}</a>`).join("")}</nav>
    <div data-platz></div>
    <div class="dienste"><a href="#/merkliste?teil=nachrichten" aria-label="Benachrichtigungen${neu ? `, ${neu} neue` : ""}">${GLOCKE}${neu ? `<i>${neu}</i>` : ""}</a><a href="#/einstellungen" aria-label="Einstellungen${befunde ? `, ${befunde} offene Probleme` : ""}"${aktiv === "einstellungen" ? ' aria-current="page"' : ""}>${RAD}${befunde ? `<i>${befunde}</i>` : ""}</a></div></div>`;
}

/** Genau eines, im Kopf; app.js setzt je Seite, was es durchsucht */
export const suchfeld = () => `<label class="suche"><button data-suchen aria-label="Suchen">${LUPE}</button><span data-ort></span><input type="search" data-suche autocomplete="off" enterkeyhint="search"></label>`;

/** Wo gesucht wird, steht als Marke vor dem Feld: ort = ["Fundgrube", "Meine Märkte"]; × sucht überall. Ohne Marke gilt die Suche weltweit. */
export const suchmarke = (ort) => (ort.length ? `<button data-weltweit aria-label="Nicht nur in ${esc(ort.join(", "))} suchen, sondern weltweit">${ort.map((t) => `<span>${esc(t)}</span>`).join("")} ×</button>` : "");

/** Kopf einer Hauptseite: Der Name steht schon in der Navigation und die Trefferzahl an der Auswahl, beide werden hier nur vorgelesen */
export const kopfzeile = (name) => `<h1 class="vorlesen">${esc(name)}</h1><p class="vorlesen" data-teil="summe" aria-live="polite"></p>`;
/** Lange Auswahl für das Feld: die häufigsten zuerst, der Rest auf Wunsch. werte = [{ wert, text, n, an }] */
export function langeReihe(name, titel, werte, ganz) {
  const l = werte.filter((x) => x.n || x.an).sort((a, b) => b.n - a.n || a.text.localeCompare(b.text, "de")), kurz = ganz || l.length <= 14 ? l : l.filter((x, i) => i < 12 || x.an);
  return reihe(name, titel, [[...kurz, ...(kurz.length < l.length ? [{ tu: "alleWerte", wert: titel, text: `alle ${l.length} zeigen`, immer: true }] : [])]], "breit");
}

/** Auswahl: gruppen = [[{ wert, text, n, an }]]. Einträge ohne Treffer fehlen, außer sie sind gewählt. */
export const reihe = (name, titel, gruppen, art = "") => `<div class="reihe ${art}" role="group" aria-label="${esc(titel)}">${gruppen
  .map((g) => g.filter((x) => x.n || x.an || x.immer).map((x) => (x.ziel ? `<a href="${esc(x.ziel)}">${esc(x.text)}</a>` : `<button data-tu="${x.tu || name}" data-wert="${esc(x.wert)}" aria-pressed="${!!x.an}">${esc(x.text)}${x.n == null ? "" : ` <small>${zahl(x.n)}</small>`}</button>`)).join("")).filter(Boolean).join("<i></i>")}</div>`;
/** Unterseiten eines Bereichs: Karteireiter direkt unter der Navigation, damit sie nie wie Filter (Knöpfe) oder Sortierung (Wörter) aussehen */
export const unterseiten = (name, titel, gruppen) => reihe(name, titel, gruppen, "seiten");
/** Alles, was im Alltag selten gebraucht wird, hinter einem Knopf am Anfang der Merkmalreihe. Offen bleibt offen, bis man es schließt. */
export const filterknopf = (offen, designer = false) => `<button class="filter" data-tu="filter" data-wert="alles" aria-expanded="${offen === "alles"}">Filter</button>${designer ? `<button class="filter" data-tu="filter" data-wert="designer" aria-expanded="${offen === "designer"}">Designer</button>` : ""}`;
/** Nächster Zustand des Felds: derselbe Knopf schließt, der andere wechselt */
export const filterWechsel = (offen, w) => (!w || offen === w ? "" : w);
export const merkmale = (knopf, inhalt) => (inhalt || `<div class="reihe" role="group"></div>`).replace(/^(<div[^>]*>)/, `$1${knopf}`);
/** Das geöffnete Feld: bereiche = [[Überschrift, reihe(…), Art]] */
export const feld = (offen, bereiche) => (offen ? `<div class="feld">${bereiche.filter((b) => b[1].includes("<button") && (offen !== "designer" || b[0] === "Designer")).map(([t, h, art]) => `<section class="${art || ""}"><h2>${esc(t)}</h2>${h}</section>`).join("")}<p class="merken"><button data-tu="filter" data-wert="">Schließen</button></p></div>` : "");
/** Was aus dem Feld gewählt ist, bleibt sichtbar und lässt sich mit einem Tippen entfernen: l = [{ tu, wert, text, art }] */
export const gewaehlt = (l) => (l.length ? `<p class="gewaehlt">${l.map((x) => `<button class="${x.art || ""}" data-tu="${x.tu}" data-wert="${esc(x.wert)}" aria-label="${esc(x.text)} entfernen">${esc(x.text)} ×</button>`).join("")}</p>` : "");
/** Tage der Time Machine als Karten zum Wischen: t = { wert, an, tag, n, bilder, text }; Fotos zeigen die größten Änderungen, der Text fasst den Tag zusammen */
export const tageskarten = (titel, l) => `<div class="reihe tage" role="group" aria-label="${esc(titel)}">${l.map((t) => `<button data-tu="tag" data-wert="${esc(t.wert)}" aria-pressed="${!!t.an}"><span><b>${esc(t.tag)}</b>${t.n == null ? "" : ` <small>${zahl(t.n)}</small>`}</span>${t.bilder ? `<span class="bilder">${t.bilder.map((b) => `<img src="${esc(b)}?f=xs" alt="" loading="lazy" decoding="async">`).join("")}</span>` : ""}${t.text ? `<span class="inhalt">${esc(t.text)}</span>` : ""}</button>`).join("")}</div>`;
export const reiter = (name, titel, werte, aktiv) => `<div class="reiter" role="group" aria-label="${esc(titel)}">${werte.map(([w, t]) => `<button data-tu="${name}" data-wert="${w}" aria-pressed="${w === aktiv}">${t}</button>`).join("")}</div>`;
export const hinweis = (html) => `<p class="hinweis">${html}</p>`;
export const leer = (text) => `<p class="leer">${esc(text)}</p>`;

export const herz = (no, name, an) => (no ? `<button class="herz" data-tu="herz" data-wert="${esc(no)}" data-name="${esc(name)}" aria-pressed="${an}" aria-label="${esc(name)} ${an ? "ist gemerkt" : "merken"}">${HERZ}</button>` : "");

/** Produkt p = { ziel, bild, name, art, preis, ab, vorher, rabatt, fakten (HTML), kurz (HTML), no, neu }; eine Kachel zeigt genau eine Zeile dazu: kurz, sonst den ersten Teil von fakten */
const kosten = (p) => `${p.ab ? "<small>ab</small> " : ""}${preis(p.preis)}`;
const nachlass = (p) => `${p.vorher > p.preis ? `<s>${euro(p.vorher)}</s>` : ""}${p.rabatt ? ` <b class="gut">−${p.rabatt} %</b>` : ""}`;
/** p.zeichen: "" = alle, "ware" = ohne Preis-Kennzeichen (Angebote), "keine" = früherer Tag oder Auslandspreis */
export const marken = (a, mitPreis) => { const l = kennzeichen(a, mitPreis); return l.length ? `<span class="zeichen">${l.join(" · ")}</span>` : ""; };
// In Übersichten nie eine eigene Zeile und nichts doppelt: Der durchgestrichene Preis sagt „niedriger“ schon, „neu am“ sagt „neu“ schon
const zeichen = (p) => { const l = p.zeichen === "keine" ? [] : kennzeichen(D.nummern.get(p.no), p.zeichen !== "ware").filter((t) => !(t === "Neuer niedrigerer Preis" && p.vorher > p.preis) && !(t === "Neu bei IKEA" && /\bneu\b/i.test(p.fakten))); return l.length ? `<b class="zeichen">${l.join(" · ")}</b>` : ""; };
const foto = (p, groesse) => (p.bild ? `<img src="${esc(p.bild)}?f=${groesse}" alt="" loading="lazy" decoding="async">` : "");
const punkt = (p) => (p.neu ? '<i class="neu" title="neu seit deinem letzten Besuch"></i>' : "");
const kachel = (p, gemerkt) => `<article><a href="${esc(p.ziel)}"><span class="foto">${foto(p, "s")}</span><b class="name">${punkt(p)}${esc(p.name)}</b><span class="art">${esc(klartext(p.art))}</span><span class="kosten">${kosten(p)} ${nachlass(p)}</span><span class="fakten">${zeichen(p) || (p.kurz ?? p.fakten.split(" · ")[0])}</span></a>${herz(p.no, p.name, gemerkt.has(p.no))}</article>`;
const zeile = (p, gemerkt) => `<article><a href="${esc(p.ziel)}"><span class="foto">${foto(p, "xs")}</span><span class="text"><span><b class="name">${punkt(p)}${esc(p.name)}</b> ${esc(klartext(p.art))}</span><span class="fakten">${[zeichen(p), p.fakten, p.dazu ? esc(p.dazu) : ""].filter(Boolean).join(" · ")}</span></span><span class="kosten">${kosten(p)}<span>${nachlass(p)}</span></span></a>${herz(p.no, p.name, gemerkt.has(p.no))}</article>`;
export const liste = (produkte, gemerkt, alsKacheln) => `<div class="${alsKacheln ? "kacheln" : "zeilen"}">${produkte.map((p) => (alsKacheln ? kachel : zeile)(p, gemerkt)).join("")}</div>`;
export const mehr = (gezeigt, gesamt, schritt) => (gesamt > gezeigt ? `<button class="mehr" data-tu="mehr">${zahl(Math.min(schritt, gesamt - gezeigt))} weitere zeigen</button><p class="still">${zahl(gezeigt)} von ${zahl(gesamt)} gezeigt</p>` : "");

/** Eintrag mit Schalter: e = { bild, ziel, name, unter (HTML), knoepfe (HTML), id, an, formular (HTML) } */
export const eintrag = (e) => { const auf = e.ziel ? `a href="${esc(e.ziel)}"` : "div", zu = e.ziel ? "a" : "div";
  return `<div class="eintrag"><${auf} class="foto">${foto(e, "xs")}</${zu}><div><${auf} class="name">${esc(e.name)}</${zu}><p class="fakten">${e.unter}</p><p class="knoepfe">${e.knoepfe}</p></div><button class="schalter" role="switch" aria-checked="${e.an}" data-tu="melden" data-wert="${esc(e.id)}" aria-label="Nachricht zu ${esc(e.name)}"></button>${e.formular || ""}</div>`; };
export const knopf = (tu, wert, text) => `<button data-tu="${tu}" data-wert="${esc(wert)}">${esc(text)}</button>`;
/** Alarme in einer schmalen Reihe: roter Punkt = gefunden, antippen zeigt es; schwarz = gibt es noch nicht */
export const alarmreihe = (alarme) => `<div class="reihe alarme" role="group" aria-label="Alarme"><form data-form="alarm"><input name="name" placeholder="Neuer Alarm" aria-label="Produktname, den es noch nicht gibt" autocomplete="off" enterkeyhint="done" required minlength="3"><button aria-label="Alarm anlegen">+</button></form>${alarme.map((x) => `<span class="${x.da ? "da" : ""}">${x.da ? `<a href="${esc(x.ziel)}" title="${esc(x.text)}">${esc(x.name)}</a>` : `<b title="${esc(x.text)}">${esc(x.name)}</b>`}<button data-tu="entfernen" data-wert="${esc(x.id)}" aria-label="Alarm ${esc(x.name)} entfernen">×</button></span>`).join("")}</div>`;
export const zwischentitel = (text) => `<h2>${esc(text)}</h2>`;

/** Liste oder Kacheln: je Übersicht gemerkt, gemeinsam mit der bisherigen App */
export const alsKacheln = (seite) => (lies(LS.view, {})[seite] || "kacheln") === "kacheln";
/** Sortieren ist keine Auswahl: eigene, beschriftete Zeile direkt über den Produkten, rechts davon Liste oder Kacheln */
export const sortierzeile = (werte, aktiv, seite) => `<div class="leiste"><span class="wonach">Sortieren nach</span>${reiter("sort", "Sortieren nach", werte, aktiv)}${darstellung(seite)}</div>`;
export const darstellung = (seite) => reiter("ansicht", "Darstellung", [["liste", `${ZEILEN}<span>Liste</span>`], ["kacheln", `${KACHELN}<span>Kacheln</span>`]], alsKacheln(seite) ? "kacheln" : "liste");
export const setzeDarstellung = (seite, wert) => merke(LS.view, { ...lies(LS.view, {}), [seite]: wert });

/** Abschnitt mit Überschrift, Trefferzahl, Verweis auf genau diese Auswahl und einer Reihe Kacheln zum Wischen */
export const abschnitt = (titel, unter, n, ziel, karten, gemerkt, dazu = "") => `<section class="abschnitt"><a class="titelzeile" href="${esc(ziel)}"><h2>${esc(titel)}</h2><b>${zahl(n)}</b><span>${esc(unter)}</span><em>alle ansehen</em></a>${dazu}${karten.length ? `<div class="band">${liste(karten, gemerkt, true)}</div>` : `<p class="still">Gerade nichts.</p>`}</section>`;

/** Nur Teile neu zeichnen, die sich geändert haben: kein Sprung, Reihen bleiben an ihrer Stelle, der Fokus bleibt. */
export function zeichne(wurzel, teile) {
  const f = document.activeElement?.closest?.("[data-tu]"), merkmal = f && wurzel.contains(f) ? `[data-tu="${f.dataset.tu}"][data-wert="${CSS.escape(f.dataset.wert || "")}"]` : "";
  for (const [k, html] of Object.entries(teile)) {
    const el = $(`[data-teil="${k}"]`, wurzel);
    if (!el || el._html === html) continue;
    const links = [...el.querySelectorAll(".reihe,.band")].map((r) => r.scrollLeft);
    el.innerHTML = el._html = html;
    el.querySelectorAll(".reihe,.band").forEach((r, i) => { if (links[i]) r.scrollLeft = links[i]; });
  }
  if (merkmal && !wurzel.contains(document.activeElement)) $(merkmal, wurzel)?.focus({ preventScroll: true });
}

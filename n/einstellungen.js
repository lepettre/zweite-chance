// Neubau, Seite Einstellungen: oben Stand und Probleme, dann meine Märkte und Länder, zuletzt Sicherung und Rohdaten.
import { weltweit } from "./filter.js?v=3577439";
import { ZC, LS, HEUTE, esc, zahl, anzahl, lies, merke, melde, tag, tageBis, zeitpunkt, doppeltBestaetigt } from "./basis.js?v=3577439";
import { D, einmal, meine, meineLaender, marktName, veraltet, speichereRegeln, inMaerkten, offeneBefunde } from "./daten.js?v=3577439";
import { land, flagge, inEuro } from "./waren.js?v=3577439";
import * as sortiment from "./sortiment.js?v=3577439";
import { ALT, reihe, zwischentitel, knopf } from "./bausteine.js?v=3577439";

export const titel = "Einstellungen";
export const oeffne = () => {};
export const bereich = () => "einstellungen";
export const lage = () => 0;
export const adresse = () => "#/einstellungen";
export const suche = weltweit;
export const neuGeladen = () => {};
export const geruest = () => `<div class="titel eins"><div><h1>Einstellungen</h1><p data-teil="summe"></p></div></div>
  <div data-teil="stand"></div><div data-teil="probleme"></div><div data-teil="maerkte"></div><div data-teil="laender"></div><div data-teil="sicherung"></div>
  <form class="tasten" data-form="einspielen"><input type="file" name="datei" accept=".json,application/json" aria-label="Sicherungsdatei" required><button>Sicherung einspielen</button></form>
  <div data-teil="daten"></div>`;

const TEIL = { "pruefung:code": "Programm", "pruefung:fundgrube": "Fundgrube", "pruefung:ansichten": "bisherige App", "pruefung:abgleich": "Zahlen beider Apps" };
/** Befund in Worten, darunter klein die Einzelheiten */
const befund = (e) => { const lauf = e.was.startsWith("lauf:"); return `${lauf ? esc(e.text[0].replace(/\.$/, "")) : `Prüfung ${esc(TEIL[e.was] || (/iphone/.test(e.was) ? "am iPhone" : "der Ansichten"))}: ${anzahl(e.text.length, "Abweichung", "Abweichungen")}`}, seit ${zeitpunkt(e.von)}.${lauf ? "" : ` <span class="still">${esc(e.text.join(" · "))}</span>`}`; };
const lebt = (a) => !a.huelle && !a.weg;
/** Dieselben Zahlen wie im Sortiment: Produkte, alle Farben und Größen zusammen */
const produktzahlen = einmal(() => Object.fromEntries(["alle", "ausland", "de"].map((ort) => [ort, sortiment.vorschau({ ort }, 1).n])));
function probleme() {
  const l = [], L = D.laender?.countries || [], alt = L.filter((c) => tageBis(c.updated) > 2), halb = L.filter((c) => !c.full);
  for (const e of offeneBefunde()) l.push(befund(e));
  if (D.befunde && tageBis(D.befunde.stand) > 1) l.push(`Seit ${zeitpunkt(D.befunde.stand)} wurde nicht mehr geprüft`);
  if (D.meta.telegram === false) l.push("Telegram ist ausgeschaltet. Neue Treffer stehen unter Merkliste, Nachrichten.");
  if (!D.dienst.ok) l.push(esc(D.dienst.fehler));
  if (D.luecken.length) l.push(`Nicht geladen: ${esc(D.luecken.join(", "))}`);
  for (const m of veraltet([])) l.push(`${esc(m.name)}: IKEA liefert seit ${zeitpunkt(m.last_ok)} keine Angebote`);
  if (alt.length) l.push(`Länger als zwei Tage nicht gemessen: ${alt.map((c) => land(c.cc)).join(", ")}`);
  if (halb.length) l.push(`Noch nicht vollständig erfasst (es fehlen Farben und Größen): ${halb.length === L.length ? "alle Länder" : halb.map((c) => land(c.cc)).join(", ")}`);
  return l;
}
export function teile() {
  const L = D.laender, zahlen = produktzahlen(), wer = meine(), cc = meineLaender(), p = probleme(), nachName = (a, b) => a.text.localeCompare(b.text, "de");
  const zeile = ([k, w, was]) => `<dt>${k}</dt><dd>${w} <span class="still">${was}</span></dd>`, orte = [...D.maerkte.keys()];
  return {
    summe: `Zuletzt aktualisiert ${zeitpunkt(D.meta.updated)}`,
    stand: `${zwischentitel("Stand")}<dl>${[["Fundgrube", zeitpunkt(D.meta.updated), `${zahl(D.angebote.length)} Angebote`], ["Deutschland", tag([...D.artikel.values()].reduce((m, a) => (a.last_seen > m ? a.last_seen : m), "")).split("-").reverse().join("."), `${zahl(zahlen.de)} Produkte`], L && ["Andere Länder", zeitpunkt(L.updated), `${L.countries.length} Länder; mit Deutschland zusammen ${zahl(zahlen.alle)} Produkte, davon ${zahl(zahlen.ausland)} nicht in Deutschland`], D.bestand && ["Märkte", zeitpunkt(D.bestand.stand), `Sortiment von ${D.bestand.maerkte.length} Märkten`]].filter(Boolean).map(zeile).join("")}</dl>`,
    probleme: `${zwischentitel("Mögliche Probleme")}${p.length ? `<ul class="punktliste">${p.map((x) => `<li>${x}</li>`).join("")}</ul>` : `<p class="still">Keine.</p>`}`,
    maerkte: `${zwischentitel(`Meine Märkte (${wer.length})`)}${reihe("markt", "Meine Märkte", [orte.map((id) => ({ wert: id, text: marktName(id), an: wer.includes(id), immer: true })).sort(nachName)], "breit")}`,
    laender: L ? `${zwischentitel(`Meine Länder (${cc.length})`)}${reihe("land", "Meine Länder", [L.countries.map((c) => ({ wert: c.cc, text: `${flagge(c.cc)} ${land(c.cc)}`, name: land(c.cc), an: cc.includes(c.cc), immer: true })).sort((a, b) => a.name.localeCompare(b.name, "de"))], "breit")}` : "",
    sicherung: `${zwischentitel("Sicherung")}<p class="still">Merkliste, Suchaufträge, Alarme, Märkte und Länder in einer Datei, auch für ein anderes Gerät. Einspielen ergänzt nur und löscht nichts.</p><p class="tasten">${knopf("sichern", "", "Sicherung herunterladen")}</p>`,
    daten: `${zwischentitel("Rohdaten")}<p class="tasten">${knopf("tabelle", "sortiment", "Deutschland (CSV)")}${knopf("tabelle", "weltweit", "Preise weltweit (CSV)")}${knopf("tabelle", "fundgrube", "Fundgrube (CSV)")}<a href="${ALT("einstellungen")}">Komplett-Backup, Telegram, Abmelden</a><a href="${ALT("daten")}">Handbuch und Prüfprotokoll</a></p>`,
  };
}

function lade(name, inhalt, typ) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([inhalt], { type: typ })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
const csv = (kopf, zeilen) => "\ufeff" + [kopf, ...zeilen].map((z) => z.map((v) => { const t = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v); return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; }).join(";")).join("\n");
const TABELLE = {
  sortiment: () => csv(["Artikelnummer", "Name", "Art", "Farbe", "Maß", "Kategorie", "Preis", "Preis vorher", "Serie", "Designer", "Material", "zuerst erfasst", "zuletzt gesehen", "Stand", "Märkte"], [...D.artikel.values()].filter((a) => !a.huelle).map((a) => [ZC.fmtArticle(a.no), a.name, a.kind, a.col, a.measure, a.cat, a.price, a.prev || "", a.serien.join(", "), (D.merkmale?.personen.get(a.id) || []).join(", "), D.merkmale?.material.get(a.id) || "", a.first_seen, a.last_seen, a.weg ? "ausgelistet" : "im Sortiment", inMaerkten(a.id)])),
  weltweit: () => { const L = D.laender; return csv(["Artikelnummer", "Name", "Art", "Deutschland", ...L.countries.map((c) => land(c.cc))], L.ids.map((id, i) => { const a = D.artikel.get(id), x = L.x[id]; return [ZC.fmtArticle(id.replace(/^s/, "")), a?.name || x?.[0], a?.kind || x?.[8] || x?.[1], a && lebt(a) ? a.price : "", ...L.countries.map((c) => { const e = inEuro(c, L.p[c.cc][i]); return e == null ? "" : Math.round(e * 100) / 100; })]; })); },
  fundgrube: () => csv(["Artikelnummer", "Name", "Art", "Markt", "Preis", "regulär", "Zustand", "eingestellt"], D.angebote.map((o) => [ZC.fmtArticle(o.no), o.name, o.art, marktName(o.markt), o.preis, o.vorher, o.zustand, tag(o.seit)])),
};
const umschalten = (k, w) => { const l = lies(k, []); merke(k, l.includes(w) ? l.filter((x) => x !== w) : [...l, w]); };
export const tu = {
  markt(w) { umschalten(LS.mine, w); }, land(w) { umschalten(LS.countries, w); },
  tabelle(w) { lade(`oeverblick-${w}-${HEUTE}.csv`, TABELLE[w](), "text/csv"); },
  sichern() { lade(`oeverblick-sicherung-${HEUTE}.json`, JSON.stringify({ art: "oeverblick-sicherung", am: new Date().toISOString(), maerkte: meine(), laender: lies(LS.countries, []), ansicht: lies(LS.view, {}), regeln: D.regeln }, null, 1), "application/json"); },
  async einspielen(_, f) {
    let d; try { d = JSON.parse(await f.get("datei").text()); } catch { throw new Error("Die Datei ist keine Sicherung."); }
    if (d?.art !== "oeverblick-sicherung" || !Array.isArray(d.regeln) || !Array.isArray(d.maerkte) || !Array.isArray(d.laender)) throw new Error("Die Datei ist keine Sicherung.");
    const da = new Set(D.regeln.map((r) => r.id || ZC.ruleKey(r))), neu = d.regeln.filter((r) => !da.has(r.id || ZC.ruleKey(r)));
    if (neu.length && !doppeltBestaetigt(`${anzahl(neu.length, "Eintrag", "Einträge")} aus der Sicherung vom ${tag(d.am).split("-").reverse().join(".")} in die Merkliste übernehmen?`)) return;
    if (neu.length) await speichereRegeln({ dazu: neu });
    merke(LS.mine, [...new Set([...meine(), ...d.maerkte.map(String)])]); merke(LS.countries, [...new Set([...lies(LS.countries, []), ...d.laender.map(String)])]);
    melde(`Übernommen: ${anzahl(neu.length, "neuer Eintrag", "neue Einträge")}, dazu Märkte und Länder.`);
  },
};

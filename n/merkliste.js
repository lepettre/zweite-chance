// Neubau, Seite Merkliste: gemerkte Artikel, Suchaufträge und Nachrichten an einem Ort. Entfernen immer doppelt bestätigt.
import { ZC, HEUTE, esc, zahl, anzahl, fold, melde, zeitpunkt, tag, LS, lies, merke, doppeltBestaetigt } from "./basis.js?v=3577439";
import { D, TECHNIK, melder, gemeldet, meine, marktName, herzen, herzRegeln, speichereRegeln, neueId, meineLaender, designerVon, fuehrt, ladeVerlauf, ladeArchiv, ladeProtokoll, fruehereStaende, frueherenStand } from "./daten.js?v=3577439";
import { auswerten, ausAdresse, alsAdresse } from "./filter.js?v=3577439";
import { ware, kategorieName, land, bildVon } from "./waren.js?v=3577439";
import { artVon, meldet, gemerktAm, nameVon, wortVon, maerkteVon, treffer, alarme, nachrichten, suchwortZu, verstanden } from "./auftraege.js?v=3577439";
import { warenKarte, zielVon, zuAngebot, zuArtikel } from "./karten.js?v=3577439";
import { unterseiten, filterknopf, filterWechsel, merkmale, feld, gewaehlt, kopfzeile, langeReihe, reihe, hinweis, leer, liste, mehr, eintrag, knopf, alarmreihe, zwischentitel, alsKacheln, sortierzeile, setzeDarstellung } from "./bausteine.js?v=3577439";

export const titel = "Merkliste";
const VORGABE = { teil: "artikel", wo: "", kat: "", technik: "", designer: "", ort: "", sort: "zuletzt", art: "suche", stand: "", fuer: "", q: "" }, SCHRITT = 60, OHNE = "ohne";
const SORTIERUNG = [["zuletzt", "Zuletzt gemerkt"], ["preis", "Günstigste"], ["teuer", "Teuerste"], ["name", "Name"]];
let z = { ...VORGABE }, gezeigt = SCHRITT, offen = "", filter = "", ganz = "", staende = null, seit = "";

export function oeffne(p, shown) { ganz = "";  z = ausAdresse(p, VORGABE); gezeigt = Math.max(SCHRITT, shown || 0); offen = ""; seit = lies(LS.notes, null) || "9999"; ladeMeldungen(); if (!D.verlauf) ladeVerlauf().then((d) => d && document.dispatchEvent(new Event("nachgeladen"))); }
export const lage = () => gezeigt;
export const adresse = () => alsAdresse("merkliste", z, VORGABE);
export const suche = (text) => { z.q = text.trim(); gezeigt = SCHRITT; };
export const sucht = () => z.q;
export const suchort = () => ["Merkliste", { auftraege: "Suchen", nachrichten: "Nachrichten" }[z.teil]].filter(Boolean);
export const neuGeladen = () => { meldungen = null; ladeMeldungen(); };
export const geruest = () => `${kopfzeile("Merkliste")}
  <div data-teil="hinweise"></div><div data-teil="teile"></div><div data-teil="alarme"></div><div data-teil="ort"></div>
  <div class="spalten"><aside data-teil="kat"></aside><div><div data-teil="wahl"></div><div data-teil="feld"></div><div data-teil="sort"></div><div data-teil="liste"></div><div data-teil="mehr"></div></div></div>`;

/* ---------- Gemerkte Artikel ---------- */
const AUSWAHL = {
  wo: { trifft: (w, v) => w.wo.includes(v), werte: (w) => ["", ...w.wo] },
  kat: { trifft: (w, v) => (w.kat || OHNE) === v, werte: (w) => ["", w.kat || OHNE] },
  technik: { trifft: (w, v) => w.technik.includes(v), werte: (w) => w.technik },
  designer: { trifft: (w, v) => designerVon(w.id).includes(v), werte: (w) => designerVon(w.id) },
  ort: { trifft: (w, v) => w.orte.includes(v), werte: (w) => w.orte },
};
function gemerkte() {
  const maerkte = (D.bestand?.maerkte || []).map((m) => m.id), eigene = meine();
  return [...herzen()].map((no) => {
    const w = ware(no), r = herzRegeln(no)[0], im = maerkte.filter((m) => fuehrt(w.id, m)), n = treffer(r).length;
    const name = w.name || (r.name || "").replace(/\s*\d{3}\.\d{3}\.\d{2}\s*$/, "").trim() || ZC.fmtArticle(no);
    return { ...w, name, seit: gemerktAm(r), wo: [w.stand, ...(n ? ["fund"] : []), ...(w.neu ? ["neu"] : [])], orte: [...im.map((m) => `m:${m}`), ...(im.some((m) => eigene.includes(m)) ? ["m:meine"] : []), ...w.laender.map((l) => `c:${l.cc}`)], suche: fold(`${name} ${w.art} ${no} ${ZC.fmtArticle(no)} ${w.a?.cat || ""} ${w.a?.col || ""}`) };
  });
}
const REIHENFOLGE = { zuletzt: (a, b) => b.seit - a.seit, preis: (a, b) => (a.karte.preis ?? 1e9) - (b.karte.preis ?? 1e9), teuer: (a, b) => (b.karte.preis ?? -1) - (a.karte.preis ?? -1), name: (a, b) => a.name.localeCompare(b.name, "de") };
function artikelTeile() {
  const alle = gemerkte(), { treffer: l0, n, werte } = auswerten(alle, z, AUSWAHL, (w) => w.no), cc = z.ort.startsWith("c:") ? z.ort.slice(2) : "";
  const l = l0.map((w) => ({ ...w, karte: { ...warenKarte(w, cc), name: w.name } })).sort(REIHENFOLGE[z.sort] || REIHENFOLGE.zuletzt), eigene = meine();
  const wahl = (k, wert, text, rest = {}) => ({ wert, text, n: n(k, wert), an: z[k] === wert, ...rest }), orte = [...new Set([...werte("ort"), ...(z.ort ? [z.ort] : [])])], nach = (a, b) => a.text.localeCompare(b.text, "de");
  const markt = (id) => wahl("ort", `m:${id}`, id === "meine" ? "Meine Märkte" : marktName(id)), kats = [...new Set(alle.map((w) => w.kat))].filter(Boolean).sort((a, b) => kategorieName(a).localeCompare(kategorieName(b), "de"));
  const laender = orte.filter((o) => o.startsWith("c:")), meinLand = (o) => meineLaender().includes(o.slice(2)), landWahl = (o) => wahl("ort", o, land(o.slice(2))), mein = (o) => o === "m:meine" || eigene.includes(o.slice(2)), fremdeOrte = laender.filter((o) => !meinLand(o));
  const katWahl = [[wahl("kat", "", "Alle Kategorien", { immer: true }), ...kats.map((k) => wahl("kat", k, kategorieName(k))), wahl("kat", OHNE, "Ohne Kategorie")]], woWahl = [["de", "In Deutschland"], ["ausland", "Nur im Ausland"], ["fund", "In der Fundgrube"], ["neu", "Neu"], ["weg", "Nicht mehr erhältlich"]].map(([w, t]) => ({ ...wahl("wo", w, t), wert: `wo|${w}` })), technikWahl = TECHNIK.map((t) => ({ ...wahl("technik", t, t), wert: `technik|${t}` })), maerkte1 = orte.filter((o) => o.startsWith("m:") && !mein(o)).map((o) => markt(o.slice(2))).sort(nach);
  return {
    summe: l.length < alle.length ? `${zahl(l.length)} von ${anzahl(alle.length, "Artikel", "Artikeln")}` : anzahl(alle.length, "Artikel", "Artikel"),
    alarme: alarmreihe(alarme()),
    ort: reihe("ort", "Markt oder Land", [[wahl("ort", "", "Überall", { immer: true, n: n("wo", z.wo) }), ...(eigene.length > 1 ? [markt("meine")] : []), ...eigene.map(markt)], [...laender.filter(meinLand).map(landWahl).sort(nach), ...(z.ort && !mein(z.ort) && !(z.ort.startsWith("c:") && meinLand(z.ort)) ? [z.ort.startsWith("c:") ? landWahl(z.ort) : markt(z.ort.slice(2))] : [])]]),
    kat: reihe("kat", "Kategorie", katWahl, "senkrecht"),
    feld: `${feld(filter, [["Technik", reihe("wahl", "Technik", [technikWahl], "breit"), "schmal"], ["Wo erhältlich", reihe("wahl", "Wo erhältlich", [woWahl], "breit"), "schmal"], ["Designer", langeReihe("wahl", "Designer", [...new Set([...werte("designer"), ...(z.designer ? [z.designer] : [])])].map((d) => ({ ...wahl("designer", d, d), wert: `designer|${d}` })), filter === "designer" || ganz.includes("Designer"))], ["Kategorie", reihe("kat", "Kategorie", katWahl, "breit"), "schmal"], ["Land", reihe("ort", "Land", [fremdeOrte.map(landWahl).sort(nach)], "breit")], ["Andere Märkte", reihe("ort", "Markt", [maerkte1], "breit")]])}${gewaehlt([z.q && { tu: "suchwort", wert: "", text: `„${z.q}“` }, z.kat && { tu: "kat", wert: z.kat, text: z.kat === OHNE ? "Ohne Kategorie" : kategorieName(z.kat), art: "schmal" }, z.designer && { tu: "wahl", wert: `designer|${z.designer}`, text: `Designer: ${z.designer}` }].filter(Boolean))}`,
    wahl: merkmale(filterknopf(filter, werte("designer").length > 0 || !!z.designer), reihe("wahl", "Merkmale", [technikWahl, woWahl])),
    sort: sortierzeile(SORTIERUNG, z.sort, "merk"),
    liste: !alle.length ? leer("Noch nichts gemerkt. Das Herz an einem Artikel merkt ihn hier.") : l.length ? liste(l.slice(0, gezeigt).map((w) => w.karte), herzen(), alsKacheln("merk")) : leer("Dazu ist nichts gemerkt. Tippe eine Auswahl noch einmal an, um sie zu entfernen."),
    mehr: mehr(Math.min(gezeigt, l.length), l.length, SCHRITT),
  };
}
const datum = (t) => tag(t).split("-").reverse().join(".");

/* ---------- Suchaufträge ---------- */
const DRINGEND = [["1", "dringend"], ["2", "bald"], ["3", "irgendwann"]];
function auftragsTeile() {
  const arten = [["suche", "Suchen", (r) => ["suche", "folgen"].includes(artVon(r))], ["herz", "Gemerkte Artikel", (r) => artVon(r) === "herz"], ["alarm", "Alarme", (r) => artVon(r) === "alarm"]];
  const passt = (r) => !z.q || fold(`${nameVon(r)} ${wortVon(r)}`).includes(fold(z.q)), l = D.regeln.filter((r) => passt(r) && arten.find((x) => x[0] === z.art)?.[2](r)).map((r) => ({ r, os: r.alarm ? [] : treffer(r) })).sort((a, b) => b.os.length - a.os.length || nameVon(a.r).localeCompare(nameVon(b.r), "de"));
  return {
    summe: `${anzahl(D.regeln.filter(meldet).length, "Eintrag meldet", "Einträge melden")}`, alarme: "", ort: "", kat: "", feld: "",
    wahl: reihe("art", "Art", [arten.map(([w, t, f]) => ({ wert: w, text: t, n: D.regeln.filter((r) => passt(r) && f(r)).length, an: z.art === w, immer: true }))]),
    sort: `<p class="still">Schalter an: ${melder()} meldet, wenn dazu ein Angebot neu in einer Fundgrube steht, wieder auftaucht oder billiger wird.${z.art === "suche" ? ` Neue Suche: <a href="#/fundgrube">in der Fundgrube filtern und merken</a>` : ""}</p>`,
    liste: l.length ? `<div class="eintraege">${l.map(auftrag).join("")}</div>` : leer("Hier steht noch nichts."),
    mehr: fruehere(),
  };
}
function auftrag({ r, os }) {
  const art = artVon(r), no = r.article_numbers?.[0] ? ZC.normArticle(r.article_numbers[0]) : "", w = no ? ware(no) : null, wort = wortVon(r), o = os[0];
  const beispiel = !o && !w && wort ? [...D.artikel.values()].find((a) => !a.huelle && !a.weg && fold(wort).split(/\s+/).every((x) => fold(`${a.name} ${a.kind}`).includes(x))) : null;
  const ziel = art === "herz" ? zielVon(w) : art === "alarm" ? "" : os.length && verstanden(r) ? `#/fundgrube?markt=alle&auftrag=${encodeURIComponent(r.id)}` : "";
  const unter = [art === "herz" ? esc(w.art) : wort ? `sucht „${esc(wort)}“` : no ? `${esc(w.name || "Artikel")} ${ZC.fmtArticle(no)}` : art === "alarm" ? "sobald es ein Produkt mit diesem Namen gibt" : "", art === "suche" || art === "folgen" ? esc(maerkteVon(r)) : "", art === "alarm" ? "" : os.length ? `<b>${anzahl(os.length, "Angebot", "Angebote")}</b>` : "gerade kein Angebot"].filter(Boolean).join(" · ");
  return eintrag({ id: r.id, bild: o?.bild || w?.bild || bildVon(beispiel), ziel, name: art === "herz" ? w.name || r.name : nameVon(r), unter, an: meldet(r), formular: offen === r.id ? formular(r) : "",
    knoepfe: `${art === "herz" ? DRINGEND.map(([v, t]) => `<button data-tu="dringend" data-wert="${esc(r.id)}|${v}" aria-pressed="${String(r.prio || 3) === v}">${t}</button>`).join("") : art === "suche" ? (r.ui ? `<a href="#/fundgrube?markt=alle&auftrag=${encodeURIComponent(r.id)}">ansehen</a>` : knopf("bearbeiten", r.id, "bearbeiten")) : ""}${knopf("entfernen", r.id, "entfernen")}` });
}
const formular = (r) => { const st = (r.stores || []).map(String), orte = [...new Set([...meine(), ...st, ...[...D.maerkte.keys()].sort((a, b) => marktName(a).localeCompare(marktName(b), "de"))])];
  return `<form data-form="aendern" data-wert="${esc(r.id)}"><label>Name <input name="name" value="${esc(r.name || "")}" required></label>${(r.keywords || []).length ? `<label>Suchwort <input name="wort" value="${esc(r.keywords[0])}" required></label>` : ""}<p class="still">Märkte antippen; ohne Auswahl gelten alle</p><div class="reihe breit" role="group" aria-label="Märkte">${orte.map((x) => `<button type="button" data-an="markt" value="${esc(x)}" aria-pressed="${st.includes(x)}">${esc(marktName(x))}</button>`).join("")}</div><p class="knoepfe"><button>Speichern</button>${knopf("bearbeiten", "", "abbrechen")}</p></form>`; };
function fruehere() {
  if (!D.dienst.ok) return "";
  if (!staende) { staende = []; fruehereStaende().then((l) => { staende = l; document.dispatchEvent(new Event("nachgeladen")); }).catch(() => {}); }
  return staende.length ? `${zwischentitel("Frühere Stände der Merkliste")}<p class="still">Jede Änderung bleibt erhalten. Wiederherstellen fragt zweimal nach.</p><div class="tabelle">${staende.slice(0, 12).map((s) => `<p><span>${zeitpunkt(s.ts)}</span><span>${s.count ?? "?"} Einträge</span>${knopf("zurueck", s.id, "wiederherstellen")}</p>`).join("")}</div>` : "";
}

/* ---------- Nachrichten ---------- */
let meldungen = null, laedt = false;
function ladeMeldungen() {
  if (meldungen || laedt) return; laedt = true;
  Promise.all([ladeProtokoll(), ladeArchiv()]).then(() => { meldungen = nachrichten(); laedt = false; document.dispatchEvent(new Event("nachgeladen")); }).catch(() => { laedt = false; });
}
function nachrichtenTeile() {
  if (!meldungen) return { summe: "", alarme: "", ort: "", kat: "", feld: "", wahl: "", sort: "", liste: `<p class="still">Lade …</p>`, mehr: "" };
  if (D.protokoll) merke(LS.notes, gemeldet().map((m) => m.ts || "").sort().pop() || new Date().toISOString());      // ab jetzt gelesen
  const da = (x) => x.os.some((o) => o.aktiv), alle = meldungen.map((x) => ({ ...x, suche: fold(`${x.name} ${x.fuer} ${x.os.map((o) => `${o.name} ${o.art} ${marktName(o.markt)}`).join(" ")}`), stand: [da(x) ? "da" : "weg", x.fehlte ? "fehlte" : x.wartet ? "wartet" : "gesendet"] }));
  const { treffer: l, n, werte } = auswerten(alle, z, { stand: { trifft: (x, v) => x.stand.includes(v), werte: (x) => ["", ...x.stand] }, fuer: { trifft: (x, v) => x.fuer === v, werte: (x) => ["", x.fuer] } }, (x) => x);
  const wahl = (k, w, t, rest = {}) => ({ wert: w, text: t, n: n(k, w), an: z[k] === w, ...rest }), tage = new Map();
  for (const x of l.slice(0, gezeigt)) { const t = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date(x.ts)); (tage.get(t) || tage.set(t, []).get(t)).push(x); }
  return {
    summe: `${zahl(l.length)} Nachrichten`, alarme: "", ort: "", feld: "",
    kat: reihe("fuer", "Eintrag", [[wahl("fuer", "", "Alle Einträge", { immer: true }), ...[...new Set([...werte("fuer"), z.fuer])].filter(Boolean).sort((a, b) => n("fuer", b) - n("fuer", a) || a.localeCompare(b, "de")).map((f) => wahl("fuer", f, f))]], "senkrecht"),
    wahl: reihe("stand", "Stand", [[wahl("stand", "", "Alle", { immer: true }), wahl("stand", "da", "Noch da"), wahl("stand", "gesendet", "Gesendet"), wahl("stand", "wartet", "Nur in der App"), wahl("stand", "fehlte", "Nicht gemeldet")]]),
    sort: z.stand === "fehlte" ? `<p class="still">Bis 25.12.2026 lehnte der Hilfsdienst das Passwort ab. Was du ab dem 23.11. gemerkt hast, kannte Telegram deshalb nicht. Hier stehen die passenden Angebote aus dieser Zeit.</p>` : !D.protokoll ? hinweis("Die gesendeten Nachrichten konnten nicht geladen werden.") : "",
    liste: l.length ? [...tage].map(([t, xs]) => `${zwischentitel(t === HEUTE ? "Heute" : datum(t))}${liste(xs.map(nachricht), herzen(), false)}`).join("") : leer("Dazu gibt es keine Nachricht."),
    mehr: mehr(Math.min(gezeigt, l.length), l.length, SCHRITT),
  };
}
function nachricht(x) {
  const o = x.os.find((y) => y.aktiv) || x.os[0], n = x.os.filter((y) => y.aktiv).length, orte = [...new Set(x.os.map((y) => marktName(y.markt)))], wort = suchwortZu(x.fuer), weg = x.os.map((y) => y.bis).filter(Boolean).sort().pop();
  return { ziel: !o ? "" : x.os.length > 1 && o.a ? zuArtikel(o.a.id) : zuAngebot(o.id), bild: o?.bild || "", name: o?.name || x.name, art: o?.art || "", preis: x.preis, ab: x.ab, no: o?.no || "", zeichen: "ware", neu: x.ts > seit && !x.fehlte,
    fakten: [x.was ? `<b>${esc(x.was)}</b>` : "", !o ? "" : n ? `noch da${x.os.length > 1 ? `: ${n} von ${x.os.length}` : ""}` : `weg seit ${datum(weg)}`, esc(orte.slice(0, 3).join(", ")) + (orte.length > 3 ? ` und ${orte.length - 3} weitere` : ""), x.fuer ? `für „${esc(x.fuer)}“${wort ? `, Suchwort „${esc(wort)}“` : ""}` : ""].filter(Boolean).join(" · ") };
}

const TEILE = { artikel: artikelTeile, auftraege: auftragsTeile, nachrichten: nachrichtenTeile };
export function teile() {
  const t = (w, text, n) => ({ wert: w, text, n, an: z.teil === w, immer: true });
  return { ...(TEILE[z.teil] || artikelTeile)(),
    hinweise: D.dienst.ok ? "" : hinweis(`${esc(D.dienst.fehler)} Gezeigt wird der letzte gesicherte Stand; Änderungen gehen gerade nicht.`),
    teile: unterseiten("teil", "Bereich der Merkliste", [[t("artikel", "Artikel", herzen().size), t("auftraege", "Suchen und Meldungen", D.regeln.length), t("nachrichten", "Nachrichten", meldungen?.length)]]) };
}

/* ---------- Antippen ---------- */
const setze = (k) => (w) => { z[k] = z[k] === w ? VORGABE[k] : w; gezeigt = SCHRITT; }, regel = (id) => D.regeln.find((r) => r.id === id);
export const tu = {
  alleWerte(w) { ganz += `|${w}`; }, filter(w) { filter = filterWechsel(filter, w); ganz = ""; }, suchwort() { z.q = ""; gezeigt = SCHRITT; },
  teil(w) { z = { ...VORGABE, teil: w }; gezeigt = SCHRITT; offen = ""; }, wahl(w) { const [k, v] = w.split("|"); setze(k)(v); },
  ort: setze("ort"), kat: setze("kat"), stand: setze("stand"), fuer: setze("fuer"), art(w) { z.art = w; offen = ""; }, sort(w) { z.sort = w; gezeigt = SCHRITT; },
  ansicht(w) { setzeDarstellung("merk", w); }, mehr() { gezeigt += SCHRITT; }, bearbeiten(id) { offen = offen === id ? "" : id; },
  async melden(id) { const r = regel(id), an = !meldet(r); await speichereRegeln({ dazu: [{ ...r, notify: an, ...(an ? { enabled: true } : {}) }] }); melde(an ? `${melder()} meldet neue Angebote dazu.` : "Keine Nachrichten mehr dazu. Der Eintrag bleibt."); },
  async dringend(w) { const [id, v] = w.split("|"); await speichereRegeln({ dazu: [{ ...regel(id), prio: +v }] }); },
  async entfernen(id) { const r = regel(id); if (!r || !doppeltBestaetigt(`„${nameVon(r)}“ entfernen?`)) return; await speichereRegeln({ weg: [r] }); staende = null; melde("Entfernt. Der frühere Stand bleibt wiederherstellbar."); },
  async alarm(_, f) {
    const name = String(f.get("name")).trim().replace(/\s+/g, " "); if (name.length < 3) throw new Error("Der Name braucht mindestens drei Zeichen.");
    if (D.regeln.some((r) => r.alarm && fold(r.alarm.v) === fold(name))) throw new Error(`Für „${name}“ gibt es schon einen Alarm.`);
    await speichereRegeln({ dazu: [{ id: neueId(), name: `Alarm: ${name}`, enabled: true, notify: true, keywords: [name], alarm: { v: name, since: HEUTE } }] }); melde(`Alarm für „${esc(name)}“ angelegt.`);
  },
  async aendern(id, f) {
    const r = regel(id), name = String(f.get("name")).trim(), wort = f.get("wort"); if (!name || (wort !== null && !String(wort).trim())) throw new Error("Name und Suchwort dürfen nicht leer sein.");
    await speichereRegeln({ dazu: [{ ...r, name, stores: f.getAll("markt"), ...(wort !== null ? { keywords: [String(wort).trim(), ...r.keywords.slice(1)] } : {}) }] }); offen = ""; staende = null; melde("Geändert. Der frühere Stand bleibt wiederherstellbar.");
  },
  async zurueck(id) {
    const alt = await frueherenStand(id); if (!alt) throw new Error("Dieser Stand ließ sich nicht laden.");
    const k = new Set(alt.map((r) => r.id || ZC.ruleKey(r))), weg = D.regeln.filter((r) => !k.has(r.id || ZC.ruleKey(r)));
    if (!doppeltBestaetigt(`Früheren Stand mit ${anzahl(alt.length, "Eintrag", "Einträgen")} wiederherstellen?${weg.length ? ` ${anzahl(weg.length, "später angelegter Eintrag entfällt", "später angelegte Einträge entfallen")}.` : ""}`)) return;
    await speichereRegeln({ dazu: alt, weg }); staende = null; melde("Früherer Stand wiederhergestellt.");
  },
};

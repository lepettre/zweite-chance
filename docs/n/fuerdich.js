// Neubau, Vorlage „Für dich“: eine Liste, das Wichtigste zuerst. Jeder Eintrag sagt, warum er da steht, und zeigt den Weg des Produkts.
import { esc, euro, zahl, tag, anzahl, lies, merke, zeitpunkt } from "./basis.js";
import { D, einmal, meine, marktName, herzen, technikVon, letzteAenderung, ladeArchiv } from "./daten.js";
import { auslandAlle, laenderVon, land, EUROPA, vor, veraendert, befristet, geraet, hierVerwandt, kategorieName, ware, prozent, flagge } from "./waren.js";
import { alleTreffer, alarme } from "./auftraege.js";
import { wegVon, nummernVon, kurz } from "./weg.js";
import { strecke, punktreihe } from "./bilder.js";
import { zuArtikel, zuNummer, spanne } from "./karten.js";
import { suchfeld, reihe, herz, leer, mehr, alarmreihe, hinweis } from "./bausteine.js";
import * as merkliste from "./merkliste.js";

export let titel = "Für dich";
export const REGELN = [
  ["merk", "Neu zu deiner Merkliste", "in den letzten sieben Tagen in der Fundgrube eines deiner Märkte aufgetaucht"],
  ["technik", "Neue Technik", "Geräte, Licht, USB, Bluetooth, Matter und Smart, neu in den letzten 30 Tagen"],
  ["neu", "Ganz neue Produkte", "neu in Deutschland, oder in einem anderen Land erschienen oder dort von IKEA als neu markiert"],
  ["artikel", "Neues zu bekannten Serien", "neuer Artikel im Ausland, die Serie gibt es hier schon"],
  ["preis", "Deutlich gesenkt", "in Deutschland mindestens 15 % günstiger als vorher, in den letzten 30 Tagen"],
  ["fremd", "Technik nur im Ausland", "dort nicht neu, manches können auch Restposten sein"],
  ["farbe", "Neue Farben und Größen", "das Produkt selbst gab es schon"],
];
const AUS = "zc.n.fuerdich.aus", FOLGE = "zc.n.fuerdich.folge", SCHRITT = 24, JE = innerWidth < 700 ? 4 : 6;
let aus = new Set(lies(AUS, ["farbe"])), folge = lies(FOLGE, []), gezeigt = SCHRITT, weg = "", regel = "";
/** Regeln in der eigenen Reihenfolge; neue Regeln hängen hinten an */
const regeln = () => [...folge.map((k) => REGELN.find((x) => x[0] === k)).filter(Boolean), ...REGELN.filter(([k]) => !folge.includes(k))];
export function oeffne(p, shown) { weg = p.get("weg") || ""; regel = REGELN.some(([k]) => k === p.get("regel")) ? p.get("regel") : ""; titel = weg ? `Weg: ${ware(weg.replace(/^s/, "")).name}` : "Für dich"; gezeigt = Math.max(SCHRITT, shown || 0); if (!D.archiv) ladeArchiv().then(() => document.dispatchEvent(new Event("nachgeladen"))); }
export const bereich = () => "start";
export const lage = () => gezeigt;
export const adresse = () => (weg ? `#/fuerdich?weg=${encodeURIComponent(weg)}` : regel ? `#/fuerdich?regel=${regel}` : "#/fuerdich");
export const neuGeladen = () => {};
export const suche = (text) => (text.trim().length > 1 ? `#/sortiment?ort=alle&q=${encodeURIComponent(text.trim())}` : "");
export const geruest = () => (weg ? `<div data-teil="weg"></div>` : `<div class="titel"><div><h1>Für dich</h1><p data-teil="summe"></p></div>${suchfeld("", "In Sortiment, Fundgrube und 42 Ländern suchen")}</div><div data-teil="hinweis"></div><div data-teil="alarme"></div><div data-teil="wahl"></div><div data-teil="liste"></div><div data-teil="mehr"></div><div data-teil="regeln"></div>`);

/* ---------- Auswahl: je Produkt ein Eintrag mit allen Gründen ---------- */
const techWort = (t) => { const l = t.filter((x) => x !== "Elektro" && x !== "Licht"); return l.length ? `mit ${l.join(", ")}` : ""; };
export const eintraege = einmal(() => {
  const m = new Map(), v = vor(30), dazu = (schl, id, regel, grund, am, nah) => { const e = m.get(schl) || m.set(schl, { schl, id, regeln: [], gruende: [], am: "", nah }).get(schl); if (e.regeln.includes(regel)) return; e.regeln.push(regel); e.gruende.push(grund); if (am > e.am) e.am = am; if (nah < e.nah) e.nah = nah; };
  // 1. Merkliste in den eigenen Märkten, günstigstes Angebot je Produkt
  const eigene = meine(), merk = new Map(); for (const o of alleTreffer()) if (eigene.includes(o.markt) && o.alter != null && o.alter <= 7) { const b = merk.get(o.produkt); if (!b || o.preis < b.preis) merk.set(o.produkt, o); }
  for (const [pk, o] of merk) dazu(o.a ? o.a.produkt : pk, o.a?.id || o.no, "merk", `in ${esc(marktName(o.markt))} für <b>${euro(o.preis)}</b>${o.vorher > o.preis ? ` statt ${euro(o.vorher)}` : ""}${o.rabatt ? ` <b class="gut">−${o.rabatt} %</b>` : ""}`, o.alter == null ? "" : tag(o.seit), 0);
  // 2. Deutschland
  const produkte = new Map(); for (const a of D.artikel.values()) if (!a.huelle && !a.istSet) (produkte.get(a.produkt) || produkte.set(a.produkt, []).get(a.produkt)).push(a);
  for (const [pk, l] of produkte) {
    const neu = l.filter((a) => !a.weg && a.neuAm && a.neuAm >= v).sort((a, b) => b.neuAm.localeCompare(a.neuAm)), a = neu[0];
    if (a) { const ganz = l.every((x) => x.neuAm), t = l.some((x) => technikVon(x.id).length || geraet(x.id)), frueher = new Set(l.flatMap((x) => laenderVon(x.id).filter((y) => !D.laender.fs?.[x.id]?.[y.cc]).map((y) => y.cc))).size;
      const grund = ganz ? `ganz neu in Deutschland${frueher ? `, vorher schon in ${anzahl(frueher, "anderen Land", "anderen Ländern")}` : ""}` : `${anzahl(neu.length, "neue Farbe oder Größe", "neue Farben oder Größen")} in Deutschland`;
      if (t) dazu(pk, a.id, "technik", ["neue Technik", techWort(technikVon(a.id))].filter(Boolean).join(" "), a.neuAm, 1); dazu(pk, a.id, ganz ? "neu" : "farbe", grund, a.neuAm, 1); }
    const s = l.filter((x) => !x.weg && x.price > 0 && veraendert(x) <= -15 && letzteAenderung(x).am >= v).sort((x, y) => veraendert(x) - veraendert(y))[0];
    if (s) { const c = letzteAenderung(s); dazu(pk, s.id, "preis", `<b class="gut">${prozent(veraendert(s))}</b>, von ${euro(c.von)} auf ${euro(c.auf)}${befristet(s) && s.vto ? `, befristet bis ${kurz(tag(s.vto))}` : ""}${s.last ? ", läuft aus" : ""}`, tag(c.am), 1); }
  }
  // 3. Ausland: nur was es hier wirklich nicht gibt, andere Stecker und Netzspannung nie
  for (const p of auslandAlle()) {
    if (p.klasse === "ausfuehrung" || p.maerkte) continue;
    const t = p.technik.length || p.ids.some(geraet); if (t && p.ids.some(hierVerwandt)) continue;
    const europa = p.laender.some((c) => EUROPA.has(c)), wo = p.neuIn.filter((c) => p.laender.includes(c)), nah = wo.some((c) => EUROPA.has(c)) || (!wo.length && europa) ? 2 : 3;
    const erst = p.ids.some((i) => Object.values(D.laender.fs?.[i] || {}).some((d) => d >= v)), ort = wo.length > 3 ? `in ${wo.length} Ländern` : `in ${wo.map(land).join(", ")}`, id = p.ids.find((i) => D.laender.fs?.[i] || D.laender.nw?.[i]) || p.id;
    const frueher = erst && p.ids.some((i) => laenderVon(i).some(({ cc }) => !D.laender.fs?.[i]?.[cc] && !D.laender.nw?.[i]?.[cc]));      // andere Größen gab es schon: neu ist nur die Größe
    if (p.neuAm && wo.length) {
      const was = frueher ? `neue Farbe oder Größe ${ort}` : erst ? `neu erschienen ${ort}` : `von IKEA ${ort} als neu markiert`, art = { serie: "ganze Serie fehlt hier", einzel: "gibt es hier nicht", artikel: "die Serie gibt es hier, diesen Artikel nicht", farbe: "hier nur in anderen Farben oder Größen" }[p.klasse];
      if (t) dazu(p.k, id, "technik", ["neue Technik", techWort(p.technik)].filter(Boolean).join(" "), p.neuAm, nah);
      dazu(p.k, id, frueher ? "farbe" : p.klasse === "serie" || p.klasse === "einzel" ? "neu" : p.klasse, `${was}, ${art}`, p.neuAm, nah);
    } else if (t && (p.klasse === "serie" || p.klasse === "einzel")) dazu(p.k, id, "fremd", [techWort(p.technik), p.laender.length > 3 ? `in ${p.laender.length} anderen Ländern` : `nur in ${p.laender.map(land).join(", ")}`, "nicht in Deutschland"].filter(Boolean).join(", "), "", nah);
  }
  const rang = Object.fromEntries(REGELN.map(([k], i) => [k, i])), funk = (e) => technikVon(e.id).filter((x) => ["USB", "Bluetooth", "Matter", "Smart"].includes(x)).length ? 0 : 1;
  for (const e of m.values()) { e.regeln.map((r, i) => [rang[r], r, e.gruende[i]]).sort((a, b) => a[0] - b[0]).forEach((x, i) => { e.regeln[i] = x[1]; e.gruende[i] = x[2]; }); e.funk = funk(e); e.breit = laenderVon(e.id).length; }
  return [...m.values()];
});
const nachRang = (k) => (a, b) => (k === "fremd" ? a.funk - b.funk || a.nah - b.nah || b.breit - a.breit : a.nah - b.nah || b.am.localeCompare(a.am)) || a.schl.localeCompare(b.schl);
const zu = (k) => eintraege().filter((e) => e.regeln.includes(k)).sort(nachRang(k));
/** Übersicht: je Regel die ersten Treffer, jedes Produkt nur bei seiner wichtigsten Regel, jeder Name nur einmal */
function uebersicht() {
  const da = new Set(), r = [];
  for (const [k, t] of regeln()) if (!aus.has(k)) { const l = zu(k), z = [], hier = l.filter((e) => e.nah < 2), dort = l.filter((e) => e.nah > 1);      // Deutschland und Ausland abwechselnd, damit keins das andere verdrängt
    const abwechselnd = k === "fremd" ? l : Array.from({ length: Math.max(hier.length, dort.length) }, (_, i) => [hier[i], dort[i]]).flat().filter(Boolean);
    for (const e of abwechselnd) { const n = ware(e.id.replace(/^s/, "")).name; if (z.length === JE) break; if (!da.has(e.schl) && !da.has(n)) { da.add(e.schl); da.add(n); z.push(e); } } r.push({ k, t, n: l.length, z }); }
  return r;
}

// Manche Länder nennen statt der Art nur ein Kürzel (13A, LPG): dann steht die Kategorie da
const artText = (w) => (w.art && w.art.length > 4 && !/^\d/.test(w.art) ? w.art : kategorieName(w.kat));
const geschehen = (s) => s.some((x) => ["land", "marke", "de", "preis", "weg"].includes(x.art));
function zeile(e, k, gemerkt) {
  const w = ware(e.id.replace(/^s/, "")), ziel = w.a || w.x ? zuArtikel(w.id) : zuNummer(w.no), s = wegVon(e.id), i = e.regeln.indexOf(k), g = [e.gruende[i], ...e.gruende.filter((_, j) => j !== i)], preis = !["merk", "preis"].includes(k) && w.preis != null ? `<b>${w.ab ? "ab " : ""}${euro(w.preis)}</b> · ` : "";
  return `<li class="tipp"><a class="foto" href="${ziel}"><img src="${esc(w.bild)}?f=xs" alt="" loading="lazy"></a><div><p class="name"><a href="${ziel}"><b>${esc(w.name)}</b> ${esc(artText(w))}</a></p><p class="grund">${preis}${g.join(" · ")}</p></div>${herz(w.no, w.name, gemerkt.has(w.no))}${geschehen(s) ? `<a class="wegzeile" href="#/fuerdich?weg=${encodeURIComponent(e.id)}" aria-label="Weg von ${esc(w.name)}">${strecke(innerWidth < 700 ? s.slice(-3) : s.length > 4 ? [s[0], ...s.slice(-3)] : s)}</a>` : ""}</li>`;
}

/* ---------- Der Weg eines Produkts, groß ---------- */
function einWeg() {
  const id = weg, w = ware(id.replace(/^s/, "")), s = wegVon(id), ids = nummernVon(id), de = ids.map((i) => D.artikel.get(i)).find((a) => a && !a.huelle && !a.weg) || null, bezug = de ? ware(de.no) : w;
  const l = bezug.laender.filter((x) => x.e != null).sort((a, b) => a.e - b.e), preis = de ? de.price : l[Math.floor((l.length - 1) / 2)]?.e, neuCc = new Set(s.filter((x) => x.art === "land" && !x.farbe).flatMap((x) => x.cc));
  if (!w.name) return `<button class="zurueck" data-tu="zurueck">← zurück</button>${leer("Zu dieser Nummer ist nichts erfasst.")}`;
  const punkte = l.map((x) => { const p = Math.round((x.e / preis - 1) * 100); return { name: `${flagge(x.cc)} ${land(x.cc)}`, wert: x.e, text: euro(x.e), art: p <= -5 ? "gut" : p >= 5 ? "teurer" : "", ziel: `#/sortiment?ort=${x.cc}`, dazu: neuCc.has(x.cc) ? "neu" : "" }; });
  if (de) punkte.push({ name: `${flagge("de")} Deutschland`, wert: de.price, text: euro(de.price), art: "hier" }); punkte.sort((a, b) => a.wert - b.wert);
  const kurzL = punkte.length > 14 ? punkte.filter((x, i) => i < 6 || i >= punkte.length - 5 || x.art === "hier" || x.dazu) : punkte, erste = s.find((x) => x.art === "land" && !x.farbe), hier = s.find((x) => x.art === "de" && x.titel === "neu in Deutschland");
  const satz = erste && hier ? `Zuerst erschienen in ${esc(erste.cc.map((c) => land(c)).join(", "))}, ${hier.am > erste.am ? `${anzahl(Math.round((Date.parse(hier.am) - Date.parse(erste.am)) / 864e5), "Tag", "Tage")} später in Deutschland` : "in Deutschland nicht später"}.` : hier && s[0].art === "vorher" ? `Als es nach Deutschland kam, gab es das Produkt schon ${s[0].text}.` : erste && !de ? `Zuerst erschienen in ${esc(erste.cc.map((c) => land(c)).join(", "))}, bisher nicht in Deutschland.` : "";
  return `<button class="zurueck" data-tu="zurueck">← zurück</button><div class="wegkopf"><span class="foto"><img src="${esc(w.bild)}?f=s" alt=""></span><div><h1>${esc(w.name)}</h1><p class="unter">${esc(artText(w))}${ids.length > 1 ? `, ${ids.length} Farben und Größen` : ""}</p>${satz ? `<p class="antwort">${satz}</p>` : ""}<p class="tasten">${herz(w.no, w.name, herzen().has(w.no))}<a href="${zuArtikel(w.id)}">Alle Details</a></p></div></div>
    <div class="umfeld"><section><h2>Der Weg</h2>${strecke(s, true)}</section>${punkte.length > 1 ? `<section><h2>Was es wo kostet</h2><p class="still">${spanne(punkte.map((x) => x.wert))}, umgerechnet nach EZB-Kurs${kurzL.length < punkte.length ? `, günstigste und teuerste von ${punkte.length} Ländern` : ""}</p>${punktreihe(kurzL, preis)}</section>` : ""}</div>`;
}

export function teile() {
  if (weg) return { weg: einWeg() };
  const h = herzen(), R = regeln(), zahlen = Object.fromEntries(REGELN.map(([k]) => [k, eintraege().filter((e) => e.regeln.includes(k)).length])), l = regel ? zu(regel) : [], stapel = (z, k) => `<ul class="tipps">${z.map((e) => zeile(e, k, h)).join("")}</ul>`, was = Object.fromEntries(REGELN.map(([k, , x]) => [k, x]));
  const gesamt = eintraege().filter((e) => e.regeln.some((k) => !aus.has(k))).length, summe = regel ? zahlen[regel] : gesamt;
  return { summe: `${zahl(summe)} Produkte, Stand ${zeitpunkt(D.meta.updated)}`, hinweis: hinweis(`Vorlage zum Ausprobieren. Die bisherige <a href="#/start">Startseite</a> bleibt unverändert.`), alarme: alarmreihe(alarme()),
    wahl: reihe("regel", "Auswahl", [[{ wert: "", text: "Das Wichtigste", n: gesamt, an: !regel, immer: true }, ...R.map(([k, t]) => ({ wert: k, text: t, n: zahlen[k], an: regel === k }))]]),
    liste: regel ? `<p class="still">${was[regel]}</p>${l.length ? stapel(l.slice(0, gezeigt), regel) : leer("Gerade nichts.")}` : uebersicht().map(({ k, t, n, z }) => `<section class="abschnitt"><a class="titelzeile" href="#/fuerdich?regel=${k}"><h2>${t}</h2><b>${zahl(n)}</b><span>${was[k]}</span>${n ? "<em>alle ansehen</em>" : ""}</a>${z.length ? stapel(z, k) : `<p class="still">Gerade nichts Neues.</p>`}</section>`).join("") || leer("Alle Regeln sind ausgeschaltet."),
    mehr: regel ? mehr(Math.min(gezeigt, l.length), l.length, SCHRITT) : "",
    regeln: regel ? "" : `<section class="regeln"><h2>Was dir wichtig ist</h2><p class="still">Diese Reihenfolge bestimmt die Seite. Sie gilt nur auf diesem Gerät.</p><ol>${R.map(([k, t], i) => `<li><b>${t}</b><button data-tu="hoeher" data-wert="${k}"${i ? "" : " disabled"} aria-label="${t} höher">↑</button><button data-tu="schalte" data-wert="${k}" aria-pressed="${!aus.has(k)}">${aus.has(k) ? "aus" : "an"}</button></li>`).join("")}</ol></section>` };
}
export const tu = {
  regel(k) { regel = k; gezeigt = SCHRITT; }, schalte(k) { if (aus.has(k)) aus.delete(k); else aus.add(k); merke(AUS, [...aus]); },
  hoeher(k) { const l = regeln().map((x) => x[0]), i = l.indexOf(k); if (i > 0) { l.splice(i - 1, 0, l.splice(i, 1)[0]); folge = l; merke(FOLGE, folge); } },
  mehr() { gezeigt += SCHRITT; }, zurueck() { if (history.length > 1) history.back(); else location.hash = "#/fuerdich"; }, entfernen: merkliste.tu.entfernen, alarm: merkliste.tu.alarm };

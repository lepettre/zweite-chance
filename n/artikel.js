// Neubau, Artikelseite: Angebot, Produkt und Artikel aus dem Ausland auf einer Seite. Zuerst alle Details, danach das Umfeld.
import { ZC, esc, zahl, anzahl, euro, preis, vorTagen, melde, tag } from "./basis.js?v=3577439";
import { D, melder, meine, marktName, herzen, herzRegeln, inMaerkten, fuehrt, ladeVerlauf, vorraetig, verlauf, letzteAenderung, wegSeit, ladeArchiv, ladeDetails, speichereRegeln, neueId } from "./daten.js?v=3577439";
import { klartext } from "./worte.js?v=3577439";
import { ware, land, flagge, vergleichbar, inLandeswaehrung, bildVon, prozent, befristet, zwillingArtikel, auslandNach, lateinisch, kategorieName, KLASSEN, aehnlich, nochImMarkt, beiIkea } from "./waren.js?v=3577439";
import { meldet } from "./auftraege.js?v=3577439";
import { warenKarte, inLaendern, spanne } from "./karten.js?v=3577439";
import { punktreihe, verlaufsbild } from "./bilder.js?v=3577439";
import { herz, liste, leer, hinweis, zwischentitel, marken } from "./bausteine.js?v=3577439";
import { weltweit } from "./filter.js?v=3577439";

export let titel = "Artikel";
const reiheVoll = innerWidth < 700 ? 4 : 12;                       // eine Reihe, der Rest auf Wunsch
let z = {}, offen = {}, details = null, w = null, o = null;
export function oeffne(p) {
  z = Object.fromEntries(["id", "no", "angebot"].map((k) => [k, p.get(k) || ""])); offen = {};
  finde();
  if (!details) ladeDetails().then((d) => { details = d || new Map(); document.dispatchEvent(new Event("nachgeladen")); });
  if (!D.verlauf) ladeVerlauf().then((d) => { if (d) { finde(); document.dispatchEvent(new Event("nachgeladen")); } });
  if (!D.archiv) ladeArchiv().then(() => { finde(); document.dispatchEvent(new Event("nachgeladen")); });
}
function finde() {
  o = z.angebot ? [...D.angebote, ...(D.archiv || [])].find((x) => x.id === z.angebot) || null : null;
  const no = o ? o.no : (D.artikel.get(D.laender?.gl?.[z.id] || z.id)?.no || z.no || z.id.replace(/^s/, "")); w = no ? ware(no) : null;
  titel = o?.name || w?.name || "Artikel";
}
export const bereich = () => (z.angebot ? "fundgrube" : "sortiment");
export const lage = () => 0;
export const adresse = () => `#/artikel?${new URLSearchParams(Object.entries(z).filter(([, v]) => v))}`;
export const suche = weltweit;
export const neuGeladen = () => { finde(); };
export const geruest = () => `<div data-teil="kopf"></div><div class="artikel"><div data-teil="fotos"></div><div data-teil="haupt"></div><div data-teil="details"></div></div>
  <div class="umfeld"><section data-teil="fund"></section><section data-teil="maerkte"></section><section data-teil="verlauf"></section><section data-teil="laender"></section></div><section data-teil="serie"></section><section data-teil="design"></section>`;

const datum = (t) => tag(t).split("-").reverse().join("."), verweis = (nur, text) => `<a href="#/sortiment?nur=${encodeURIComponent(nur)}">${esc(text)}</a>`;
const jeProdukt = (l) => [...new Map(l.map((a) => [a.produkt, a])).values()], lebt = (a) => !a.huelle && !a.weg && !a.istSet;
const alleAngebote = () => (w ? [...D.angebote, ...(D.archiv || [])].filter((x) => x.no === w.no && x.no) : []);

export function teile() {
  if (!w || (!w.a && !w.x && !o && !alleAngebote().length)) return { kopf: `${zurueck}${D.archiv ? leer("Zu dieser Nummer ist nichts erfasst.") : `<p class="still">Lade …</p>`}` };
  const a = w.a;
  return { kopf: `${zurueck}${pfad()}`, fotos: fotos(), haupt: haupt(), details: angaben(), fund: fundgrube(), maerkte: maerkte(), verlauf: preisverlauf(), laender: laender(), serie: serie(), design: a ? design() : "" };
}
const zurueck = `<button class="zurueck" data-tu="zurueck">← zurück</button>`;
function pfad() {
  const cp = (w.a?.cat || w.x?.[9] || "").split(" › ").filter(Boolean);
  return `<p class="pfad">${cp.length ? cp.map((c, i) => verweis(`bereich:${cp.slice(0, i + 1).join(" › ")}`, c)).join(" › ") : esc(kategorieName(w.kat))}</p>`;
}

/* ---------- Fotos ---------- */
// dasselbe Bild steht bei Angebot und Artikel unter verschiedenen Adressen; IKEAs Bildnummer (pe…) ist gleich
const einzeln = (l) => [...new Map(l.map((x) => [/pe\d{5,}/i.exec(x)?.[0].toLowerCase() || x, x]).reverse()).values()].reverse();
function fotos() {
  const b = "https://www.ikea.com/de/de/images/products/", d = details?.get(w.a?.id), l = einzeln([o?.roh.image, bildVon(w.a), ...(w.a?.ctx ? [b + w.a.ctx] : []), ...String(d?.imgs || "").split("|").filter(Boolean).map((x) => b + x), w.a ? "" : w.x?.[2] || o?.bild].filter(Boolean)).slice(0, 8), n = Math.min(offen.foto || 0, l.length - 1);
  if (!l.length) return `<div class="gross foto"></div>`;
  return `<div class="gross foto"><img src="${esc(l[n])}?f=s" alt="${esc(titel)}"></div>${l.length > 1 ? `<div class="auswahl">${l.map((x, i) => `<button class="foto" data-tu="foto" data-wert="${i}" aria-pressed="${i === n}" aria-label="Foto ${i + 1}"><img src="${esc(x)}?f=xxs" alt=""></button>`).join("")}</div>` : ""}`;
}

/* ---------- Name, Preis, Stand ---------- */
function stand() {
  const { a, x } = w, z1 = !a && x ? zwillingArtikel(w.id) : null, hin = z1 ? ` <a href="#/artikel?id=${encodeURIComponent(z1.id)}">${esc(z1.name)} in Deutschland ansehen</a>` : "";
  if (a && !a.weg) return "";
  const wo = w.maerkte ? `In Deutschland nur im Markt: in ${anzahl(w.maerkte, "Markt", "Märkten")} im Sortiment.` : "";
  if (wo) return wo;
  if (w.klasse === "hier") return `Diese Nummer hat eine <a href="https://www.ikea.com/de/de/p/-${esc(w.id)}/" target="_blank" rel="noopener">Produktseite bei IKEA Deutschland</a>. Preis und Details folgen mit der nächsten Erfassung.`;
  const rest = !w.a && nochImMarkt(w.id); if (rest) return `In Deutschland online ausgelistet, aber noch in ${anzahl(rest.n, "Markt", "Märkten")}: <a href="#/artikel?id=${encodeURIComponent(rest.a.id)}">deutscher Artikel ${esc(ZC.fmtArticle(rest.a.no))}</a>.`;
  if (w.klasse === "ausfuehrung") return `In Deutschland in anderer Ausführung erhältlich, etwa mit anderem Stecker oder in anderer Farbe.${hin}`;
  if (w.klasse === "unklar") { const g = aehnlich(w.id); return `Zuordnung unklar: In Deutschland gibt es <a href="#/artikel?id=${encodeURIComponent(g.id)}">${esc(g.name)}, ${esc(klartext(g.kind))}</a>. Ob es dasselbe Produkt ist, belegt IKEA nicht.`; }
  if (w.klasse === "farbe") return `Das Produkt gibt es in Deutschland, aber nicht in dieser Variante.${hin}`;
  if (a) return `In Deutschland ausgelistet am ${datum(wegSeit(a))}.${w.laender.length ? ` Noch ${esc(inLaendern(w.laender.map((l) => l.cc)))}.` : ""}`;
  if (!w.laender.length && w.frueher.length) return `Nicht mehr erhältlich. Zuletzt ${w.frueher.slice(0, 3).map((f) => `in ${esc(land(f.cc))} bis ${datum(f.am)}`).join(", ")}.`;
  if (!x) return "In keinem Sortiment erfasst, nur als Angebot in der Fundgrube.";
  const p = auslandNach().get(w.id);
  return [`Nicht in Deutschland, weder online noch im Markt${w.maerkte == null ? " (Märkte noch nicht geprüft)" : ""}`, KLASSEN.find(([k]) => k === w.klasse)?.[1], p?.war && "Die Nummer gab es früher bei IKEA Deutschland", p?.auslauf && "Läuft aus oder ist nur noch in wenigen Ländern zu haben", p?.neuArt === "neu" && "In den letzten 30 Tagen erstmals aufgetaucht", p?.ikeaNeu && "Von IKEA dort als neu markiert, seit wann ist unbekannt", esc(inLaendern(w.laender.map((l) => l.cc))).replace(/^./, (c) => c.toUpperCase())].filter(Boolean).join(". ") + ".";
}
function haupt() {
  const { a } = w, c = a && letzteAenderung(a), r = herzRegeln(w.no), an = r.some(meldet), varianten = a ? [...D.artikel.values()].filter((v) => v.produkt === a.produkt && !v.huelle) : (auslandNach().get(w.id)?.ids || []).map((id) => ({ id, fremd: D.laender.x[id] }));
  const kosten = o ? `<p class="betrag">${preis(o.preis)}</p><p>${o.vorher > o.preis ? `regulär ${euro(o.vorher)}` : ""}${o.rabatt ? ` <b class="gut">−${o.rabatt} %</b>` : ""}${a && !a.weg && Math.abs(a.price - (o.vorher || 0)) > 0.01 ? ` · heute im Sortiment ${euro(a.price)}` : ""}</p>`
    : `<p class="betrag">${w.ab ? "<small>ab</small> " : ""}${preis(w.preis)}</p>${a && !a.weg ? `<p>${a.prev ? `<b class="gut">reduziert</b>, vorher ${euro(a.prev)}${a.vto ? `, gilt bis ${datum(a.vto)}${befristet(a) ? "" : " (dauerhafte Senkung)"}` : ""}` : c?.von ? `${c.auf < c.von ? `<b class="gut">gesenkt</b>` : `<b class="teurer">erhöht</b>`} am ${datum(c.am)}, vorher ${euro(c.von)}` : `<span class="still">seit ${datum(D.ersterTag)} unverändert</span>`}</p>` : w.euro.length > 1 ? `<p class="still">${spanne(w.euro)}, umgerechnet nach EZB-Kurs</p>` : ""}`;
  const s = stand(), art = o && !a ? o.art : w.art;
  return `<h1>${esc(titel)}</h1><p class="unter">${esc([klartext(art), a?.col, a?.measure].filter(Boolean).join(", "))}</p>${marken(a, !o)}${kosten}
    <p class="tasten">${herz(w.no, titel, herzen().has(w.no))}<button data-tu="glocke" aria-pressed="${an}">${an ? `${melder()} meldet Angebote` : "Bei Angebot melden"}</button></p>${s ? hinweis(s) : ""}
    ${o ? angebot() : ""}
    ${varianten.length > 1 ? `<h2>${anzahl(varianten.length, "Variante", "Varianten")}</h2><div class="varianten">${(offen.varianten ? varianten : varianten.filter((v, i) => i < reiheVoll || v.id === w.id).slice(-reiheVoll - 1).filter((v, i, l) => l.length <= reiheVoll || v.id === w.id || i < reiheVoll - 1)).map((v) => `<a href="#/artikel?id=${encodeURIComponent(v.id)}"${v.id === w.id ? ' aria-current="true"' : ""}><span class="foto"><img src="${esc(v.fremd ? v.fremd[2] : bildVon(v))}?f=xxs" alt="" loading="lazy"></span><span>${esc(v.fremd ? ZC.fmtArticle(v.id) : variante(v, varianten))}</span><small>${v.fremd ? euro(ware(v.id.replace(/^s/, "")).preis) : v.weg ? "ausgelistet" : euro(v.price)}</small></a>`).join("")}</div>${varianten.length > reiheVoll && !offen.varianten ? `<p class="merken"><button data-tu="alleVarianten">alle ${varianten.length} zeigen</button></p>` : ""}` : ""}
    <p class="tasten">${o?.aktiv && o.roh.link ? `<a href="${esc(o.roh.link)}" target="_blank" rel="noopener">Angebot bei IKEA öffnen</a>` : ""}${a && !a.weg ? `<a href="https://www.ikea.com/de/de/p/${esc(a.slug)}/" target="_blank" rel="noopener">Artikel bei IKEA öffnen</a>` : !a && w.x?.[4] ? `<a href="${esc(w.x[4])}" target="_blank" rel="noopener">Bei IKEA ${esc(land(w.x[3]))} öffnen</a>` : ""}</p>`;
}
// Farbe, und wenn sie sich wiederholt, die Größe dazu
function variante(v, alle) {
  const f = v.col || "", d = details?.get(v.id), gross = v.measure || (d?.w || d?.h || d?.d ? [d.w, d.h, d.d].filter(Boolean).map((x) => x.replace(/\s*cm$/, "")).join(" x ") + " cm" : "");
  return !f || alle.filter((x) => x.col === f).length > 1 ? [f, gross].filter(Boolean).join(", ") || v.kind : f;
}
const zeilen = (l) => `<dl>${l.filter((x) => x && x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;
function angebot() {
  const r = o.roh;
  return `<h2>Dieses Angebot</h2>${zeilen([["Markt", `<a href="#/fundgrube?markt=${encodeURIComponent(o.markt)}">${esc(marktName(o.markt))}</a>${meine().includes(o.markt) ? ", einer deiner Märkte" : ""}`], ["Stand", o.aktiv ? (o.alter === null ? "seit Beginn der Erfassung" : `eingestellt ${vorTagen(o.alter)}`) : `nicht mehr da, bis ${datum(o.bis)}`],
    ["Zustand", esc([o.zustand, r.condition_description].filter(Boolean).join(": "))], ["Grund", esc(r.reason_discount)], ["Beschreibung", esc(r.offer_description)], ["Hinweis", esc(r.additional_info)], ["Angebot Nr.", esc(r.offer_number)]])}`;
}
function angaben() {
  const { a, x } = w, d = details?.get(a?.id), weltNr = a && (a.glob || D.laender?.welt.get(a.id)), leute = a && D.merkmale?.personen.get(a.id) || [];
  const neu = Object.keys(D.laender?.nw?.[w.id] || {}), erst = Object.entries(D.laender?.fs?.[w.id] || {}).sort((p, q) => p[1].localeCompare(q[1]));
  return `<h2>Details</h2>${d?.desc ? `<p class="text">${esc(d.desc)}</p>` : a && !details ? `<p class="still">Beschreibung lädt …</p>` : ""}${zeilen([
    ["Artikelnummer", ZC.fmtArticle(w.no)], weltNr && weltNr !== w.id && ["Nummer weltweit", ZC.fmtArticle(weltNr.replace(/^s/, ""))], a && ["Design", leute.length ? leute.map((n) => verweis(`des:${n}`, n)).join(", ") : details ? (d ? "IKEA of Sweden, kein Name genannt" : "Produktseite noch nicht abgerufen") : ""],
    ["Material", d?.material ? esc(d.material) : ""], ["Farbe", a?.col ? esc(a.col) : ""], ["Maße", esc([a?.measure, d?.w && `B ${d.w}`, d?.h && `H ${d.h}`, d?.d && `T ${d.d}`].filter(Boolean).join(" · "))], ["Gewicht", d?.kg ? `${esc(String(d.kg).replace(".", ","))} kg verpackt${+d.pk > 1 ? `, ${d.pk} Pakete` : ""}` : ""],
    ["Technik", w.technik.filter((t) => t !== "Elektro" || w.technik.length === 1).map((t) => `<a href="#/sortiment?technik=${t}">${t}</a>`).join(", ")],
    a && [a.set ? "Set aus" : "Serie", a.serien.map((s) => verweis(`serie:${s}`, s)).join(" + ")], a?.kollektionen.length && ["Kollektion", a.kollektionen.map((s) => verweis(`koll:${s}`, s)).join(", ")],
    a?.rcount && ["Bewertung", `${String(a.rating).replace(".", ",")} von 5 bei ${zahl(a.rcount)} Stimmen`], a && ["Im Sortiment", `${a.neuAm ? `seit ${datum(a.neuAm)}` : `schon vor dem ${datum(D.ersterTag)}`}${a.weg ? `, ausgelistet am ${datum(wegSeit(a))}` : ""}`],
    !a && x && x[8] !== x[1] && !["at", "ch"].includes(x[3]) && [`Name dort`, `${esc(x[1])} <span class="still">(${esc(land(x[3]))})</span>`], neu.length && ["Laut IKEA neu in", neu.map(land).join(", ")], erst.length && ["Erstmals erfasst", erst.slice(0, 6).map(([c, t]) => `${land(c)} ${datum(t).slice(0, 6)}`).join(", ") + (erst.length > 6 ? ` und ${erst.length - 6} weitere` : "")]])}`;
}

/* ---------- Umfeld ---------- */
function fundgrube() {
  const alle = alleAngebote(), eigene = meine(), da = alle.filter((x) => x.aktiv).sort((x, y) => eigene.includes(y.markt) - eigene.includes(x.markt) || x.preis - y.preis), frueher = alle.filter((x) => !x.aktiv).sort((x, y) => String(y.bis).localeCompare(String(x.bis)));
  const zeile = (x) => `<a href="#/artikel?angebot=${encodeURIComponent(x.id)}"${x.id === o?.id ? ' aria-current="true"' : ""}><b>${esc(marktName(x.markt))}</b><span class="still">${esc([x.zustand, x.aktiv ? (x.alter === null ? "" : vorTagen(x.alter)) : `bis ${datum(x.bis).slice(0, 6)}`].filter(Boolean).join(" · "))}</span><span>${euro(x.preis)}</span></a>`;
  const kurz = 8, l = [...da, ...frueher], n = offen.fund ? l.length : Math.max(Math.min(da.length, 12), kurz);
  return `<h2>In der Fundgrube</h2><p class="still">${da.length ? `${anzahl(da.length, "Angebot", "Angebote")} ab ${euro(Math.min(...da.map((x) => x.preis)))}${da.length > 1 ? ", deine Märkte zuerst" : ""}` : "gerade kein Angebot"}${frueher.length ? ` · früher ${zahl(frueher.length)}, ${spanne(frueher.map((x) => x.preis))}` : ""}${D.archiv ? "" : " · frühere laden …"}</p>${l.length ? `<div class="angebote">${l.slice(0, n).map(zeile).join("")}</div>${l.length > n ? `<p class="merken"><button data-tu="alle" data-wert="fund">alle ${zahl(l.length)} zeigen</button></p>` : ""}` : ""}`;
}
function maerkte() {
  const B = D.bestand; if (!B || inMaerkten(w.id) == null || (!w.a && !w.maerkte)) return "";
  const ja = B.maerkte.filter((m) => fuehrt(w.id, m.id)), nein = B.maerkte.filter((m) => fuehrt(w.id, m.id) === false), eigene = meine(), wenig = ja.length <= nein.length;
  const stand1 = (m) => (fuehrt(w.id, m) === null ? "nicht gemessen" : !fuehrt(w.id, m) ? `<span class="teurer">nicht im Sortiment</span>` : vorraetig(w.id, m) ? `<span class="gut">vorrätig</span>` : vorraetig(w.id, m) === null ? "im Sortiment" : "im Sortiment, nicht vorrätig");
  return `<h2>In deutschen Märkten</h2><p class="still">in ${zahl(ja.length)} von ${ja.length + nein.length} Märkten im Sortiment, in ${zahl(ja.filter((m) => vorraetig(w.id, m.id)).length)} vorrätig · gemessen am ${datum(B.stand)}</p><div class="angebote">${eigene.filter((m) => B.nach.has(m)).map((m) => `<p><b>${esc(marktName(m))}</b><span></span><span>${stand1(m)}</span></p>`).join("")}</div>${nein.length && ja.length ? `<p class="text">${wenig ? "Nur in" : "Nicht in"} ${(wenig ? ja : nein).map((m) => esc(m.name)).join(", ")}</p>` : ""}`;
}
function preisverlauf() {
  const alle = alleAngebote(), ph = w.a ? verlauf(w.a).filter((p) => p[1] != null) : [];
  if (ph.length < 2 && !(ph.length && alle.length)) return "";
  return `<h2>Preisverlauf</h2><p class="still">${ph.length ? `<i class="linie"></i>regulärer Preis, ${ph.length > 1 ? anzahl(ph.length - 1, "Änderung", "Änderungen") : "unverändert"}` : ""}${alle.length ? ` <i class="linie fund"></i>Angebote der Fundgrube` : ""}</p>${verlaufsbild(ph, w.a?.weg ? wegSeit(w.a) : null, alle.map((x) => ({ von: x.seit || D.ersterTag, bis: x.bis, preis: x.preis, name: marktName(x.markt) })), D.ersterTag)}`;
}
function laender() {
  const l = w.laender, fr = w.frueher, frueher = fr.length ? `<h2>Früher auch in</h2><div class="angebote">${fr.slice(0, offen.frueher ? 99 : 6).map((x) => `<a href="${esc(beiIkea(w.id, x.cc))}" target="_blank" rel="noopener"><b>${flagge(x.cc)} ${esc(land(x.cc))}</b><span class="still">bis ${datum(x.am)}</span><span>${x.e == null ? inLandeswaehrung(x.c, x.v) : euro(x.e)}</span></a>`).join("")}</div>${fr.length > 6 && !offen.frueher ? `<p class="merken"><button data-tu="alle" data-wert="frueher">alle ${fr.length} zeigen</button></p>` : ""}` : "";
  if (!l.length) return frueher || !w.a || !D.laender ? frueher : w.a && D.laender ? `<h2>In anderen Ländern</h2><p class="still">Diese Artikelnummer gibt es in keinem der ${D.laender.countries.length} anderen Länder.</p>` : "";
  const de = w.a && !w.a.weg ? w.a.price : null, gut = l.filter((x) => x.e != null && (de == null || vergleichbar(x.e, de))).sort((x, y) => x.e - y.e), rest = l.filter((x) => !gut.includes(x)), mitte = de ?? gut[Math.floor((gut.length - 1) / 2)]?.e;
  const zeile = (x) => { const p = Math.round((x.e / mitte - 1) * 100); return { name: `${flagge(x.cc)} ${land(x.cc)}`, wert: x.e, text: euro(x.e), dazu: `<b class="${p < 0 ? "gut" : p > 0 ? "teurer" : ""}">${prozent(p)}</b>`, ziel: beiIkea(w.id, x.cc), extern: true, art: p <= -5 ? "gut" : p >= 5 ? "teurer" : "" }; };
  const alle = [...gut.map(zeile), ...(de != null ? [{ name: `${flagge("de")} Deutschland`, wert: de, text: euro(de), art: "hier", dazu: "" }] : [])].sort((x, y) => x.wert - y.wert), kurz = alle.length > 12 && !offen.laender, zeigen = kurz ? alle.filter((x, i) => i < 5 || i >= alle.length - 3 || x.art === "hier") : alle, billiger = de == null ? 0 : gut.filter((x) => x.e < de * 0.995).length;
  return `<h2>${w.a ? "In anderen Ländern" : "Preise je Land"}</h2><p class="still">${de == null ? `in ${anzahl(l.length, "Land", "Ländern")}, verglichen mit dem mittleren Land` : billiger ? `in ${billiger} von ${gut.length} Ländern günstiger als in Deutschland` : `in keinem von ${anzahl(gut.length, "Land", "Ländern")} günstiger`}, umgerechnet nach EZB-Kurs. Antippen öffnet den Artikel bei IKEA im jeweiligen Land.</p>
    ${alle.length ? punktreihe(zeigen, mitte) : ""}${kurz ? `<p class="merken"><button data-tu="alle" data-wert="laender">alle ${alle.length} Länder zeigen</button></p>` : ""}${rest.length ? `<p class="still">Preis nicht vergleichbar: ${rest.map((x) => `${land(x.cc)} ${inLandeswaehrung(x.c, x.v)}`).join(", ")}</p>` : ""}${frueher}`;
}
const gruppe = (name, l, nur) => (l.length ? `${zwischentitel(name)}<div class="einreihig">${liste(l.slice(0, innerWidth < 700 ? 4 : 8).map((a) => warenKarte(ware(a.no))), herzen(), true)}</div><p class="merken">${nur ? `<a href="#/sortiment?nur=${encodeURIComponent(nur)}">${l.length > 1 ? `alle ${anzahl(l.length, "Produkt", "Produkte")} ansehen` : "im Sortiment ansehen"}</a>` : ""}</p>` : "");
function serie() {
  const n = w.a ? w.a.serien[0] : lateinisch(w.x?.[0]).replace(/\s*\b(19|20)\d\d\b/, "").trim(); if (!n) return "";
  const l = jeProdukt([...D.artikel.values()].filter((a) => lebt(a) && a.serien.includes(n) && a.produkt !== w.a?.produkt)).sort((a, b) => (w.x?.[7] ? (b.pa === w.x[7]) - (a.pa === w.x[7]) : 0) || a.price - b.price);
  return gruppe(w.a ? `Weitere Produkte der Serie ${n}` : `Serie ${n} in Deutschland`, l, `serie:${n}`);
}
function design() {
  const n = (D.merkmale?.personen.get(w.a.id) || [])[0]; if (!n) return "";
  const l = jeProdukt([...D.artikel.values()].filter((a) => lebt(a) && !a.serien.includes(w.a.serien[0]) && (D.merkmale.personen.get(a.id) || []).includes(n))).sort((a, b) => b.rcount - a.rcount);
  return gruppe(`Mehr von ${n}`, l, `des:${n}`);
}

export const tu = {
  zurueck() { if (history.length > 1) history.back(); else location.hash = "#/sortiment"; }, foto(i) { offen.foto = +i; }, alle(k) { offen[k] = true; }, alleVarianten() { offen.varianten = true; },
  async glocke() {
    const r = herzRegeln(w.no), an = r.some(meldet);
    await speichereRegeln({ dazu: r.length ? r.map((x) => ({ ...x, notify: !an, enabled: true })) : [{ id: neueId(), name: `${titel} ${ZC.fmtArticle(w.no)}`, enabled: true, notify: true, article_numbers: [ZC.fmtArticle(w.no)] }] });
    melde(an ? "Keine Nachricht mehr. Der Artikel bleibt gemerkt." : `${melder()} meldet, sobald „${esc(titel)}“ in einer Fundgrube steht.`);
  },
};

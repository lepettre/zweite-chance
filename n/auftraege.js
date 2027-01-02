// Neubau, Aufträge: Was gemerkt ist (Herzen, Suchen, Alarme), was dazu passt und was Telegram gemeldet hat.
import { ZC, fold } from "./basis.js?v=3577439";
import { D, istHerz, marktName, gemeldet } from "./daten.js?v=3577439";
import { worte } from "./filter.js?v=3577439";
import { auslandAlle, suchtext, suchtextAusland } from "./waren.js?v=3577439";

export const artVon = (r) => (r.alarm ? "alarm" : r.sub ? "folgen" : istHerz(r) ? "herz" : "suche");
export const meldet = (r) => r.notify !== false && r.enabled !== false;
export const gemerktAm = (r) => (/^r[0-9a-z]{11}$/.test(r?.id || "") ? parseInt(r.id.slice(1, 9), 36) : 0);      // die Kennung enthält den Zeitpunkt
const FOLGEN = { des: "Designer", serie: "Serie", koll: "Kollektion" };
export const nameVon = (r) => (r.alarm ? r.alarm.v : r.sub ? `${FOLGEN[r.sub.k] || ""} ${r.sub.v}` : r.name || "Suche");
export const wortVon = (r) => (r.alarm || r.sub || r.ui ? "" : (r.keywords || []).join(", "));

const HIER = { q: 1, markt: 1, hfb: 1, tech: 1, zust: 1, seit: 1, rabatt: 1, regulaer: 1 };
/** Lässt sich ein gespeicherter Filter hier genau nachbilden? Sonst zeigt ihn nur die bisherige App. */
export const verstanden = (r) => !r.ui || Object.keys(r.ui).every((k) => HIER[k]);
function filterTrifft(u, o) {
  const drin = (l, w) => !l?.length || l.includes(w), w = worte(u.q);
  return drin(u.markt, o.markt) && drin(u.hfb, o.kat || "ohne") && drin(u.zust, o.zustand || "ohne Angabe") && (!u.tech?.length || u.tech.some((t) => o.technik.includes(t === "LED/Licht" ? "Licht" : t)))
    && (!u.seit || (o.alter !== null && o.alter < +u.seit)) && (!u.rabatt || (o.rabatt ?? 0) >= +u.rabatt) && (!u.regulaer || (u.regulaer === "weg" ? o.weg : u.regulaer === "ja" ? !!o.a && !o.weg : !o.a)) && w.every((t) => o.suche.includes(t));
}
/** Angebote zu einem Eintrag, nach denselben Regeln wie Telegram (tracker/watch.py, tracker/subs.py) */
export function treffer(r, angebote = D.angebote) {
  if (r.sub) return angebote.filter((o) => (!(r.stores || []).length || r.stores.map(String).includes(String(o.markt)))
    && (o.roh.article_numbers?.length ? o.roh.article_numbers : [o.no]).some((n) => { const a = D.nummern.get(ZC.normArticle(n)); return !!a && (r.sub.k === "des" ? (r.sub.raw || [r.sub.v]).includes(D.merkmale?.roh.get(a.id)) : a.name === r.sub.v); }));
  if (r.ui) return angebote.filter((o) => filterTrifft(r.ui, o));
  const passt = ZC.compileRule({ ...r, enabled: true }); return angebote.filter((o) => passt(o.roh));
}
/** Eingeschaltete Suchen und gefolgte Designer, Serien, Kollektionen: ohne Herzen und Alarme */
export const suchauftraege = () => D.regeln.filter((r) => ["suche", "folgen"].includes(artVon(r)) && r.enabled !== false);
/** Angebote zu allen gemerkten Artikeln und eingeschalteten Suchen, jedes einmal; nurSuchen lässt die gemerkten Artikel weg */
export const alleTreffer = (nurSuchen = false) => [...new Set((nurSuchen ? suchauftraege() : D.regeln.filter((r) => !r.alarm && (istHerz(r) || r.enabled !== false))).flatMap((r) => treffer(r)))];
/** Was es zu einem Namen schon gibt: in Deutschland, im Ausland, in der Fundgrube */
export function gefunden(name) {
  const w = worte(name), ja = (t) => w.length > 0 && w.every((x) => t.includes(x));
  return { de: new Set([...D.artikel.values()].filter((a) => !a.huelle && !a.weg && !a.istSet && ja(suchtext(a))).map((a) => a.produkt)).size, ausland: auslandAlle().filter((p) => ja(suchtextAusland(p))).length, fund: D.angebote.filter((o) => ja(o.suche)).length };
}

/** Alarme mit Stand, Gefundene zuerst; überall dieselbe Reihe */
export const alarme = () => D.regeln.filter((r) => r.alarm).map((r) => { const g = gefunden(r.alarm.v), da = g.de + g.ausland + g.fund > 0;
  return { id: r.id, name: r.alarm.v, da, ziel: `#/sortiment?q=${encodeURIComponent(r.alarm.v)}`, text: da ? `gefunden: ${[g.de && `${g.de} im deutschen Sortiment`, g.ausland && `${g.ausland} im Ausland`, g.fund && `${g.fund} in der Fundgrube`].filter(Boolean).join(", ")}` : `gibt es noch nicht, wartet seit ${String(r.alarm.since || "").split("-").reverse().join(".")}` }; }).sort((a, b) => b.da - a.da);

/* ---------- Nachrichten: was Telegram geschickt hat und was beim Ausfall des Hilfsdienstes fehlte ---------- */
export const AUSFALL = ["2026-11-23T15:00:00Z", "2026-12-25T16:22:00Z"].map(Date.parse);
export function nachrichten() {
  const alle = [...D.angebote, ...(D.archiv || [])], nach = new Map(alle.map((o) => [String(o.roh.offer_number), o])), gesagt = new Set(), liste = [];
  for (const m of gemeldet()) {
    const doc = new DOMParser().parseFromString(m.text, "text/html"), kopf = /^<b>(?:[^\wÄÖÜ<]*)([^·<]+?) · (.*?)<\/b>/.exec(m.text);
    const nummern = [...new Set([...m.text.matchAll(/buy-from-ikea\/#\/[^/"]+\/(\d+)/g)].map((x) => x[1]))]; for (const n of nummern) gesagt.add(n);
    const preise = [...m.text.matchAll(/<b>([\d.]+,\d\d) €<\/b>/g)].map((x) => parseFloat(x[1].replace(/\./g, "").replace(",", ".")));
    const os = nummern.map((n) => nach.get(n)).filter(Boolean);
    liste.push({ ts: m.ts || os.map((o) => o.roh.first_seen).sort().pop() || D.meta.updated, wartet: !!m.wartet, was: kopf ? kopf[1].trim() : "", fuer: kopf ? doc.querySelector("b").textContent.split(" · ").slice(1).join(", ") : "", name: kopf ? doc.querySelector("a")?.textContent || "" : doc.body.textContent, os, preis: preise.length ? Math.min(...preise) : null, ab: preise.length > 1 });
  }
  const fehlt = new Map();
  for (const r of D.regeln) {
    const t = gemerktAm(r); if (!meldet(r) || r.ui || t < AUSFALL[0] || t > AUSFALL[1]) continue;
    for (const o of treffer(r, alle)) { const f = Date.parse(o.roh.first_seen); if (o.alter === null || f < t || f > AUSFALL[1] || gesagt.has(String(o.roh.offer_number))) continue; (fehlt.get(o.id) || fehlt.set(o.id, { ts: o.roh.first_seen, was: "Nicht gemeldet", fehlte: true, namen: [], name: "", os: [o], preis: o.preis, ab: false }).get(o.id)).namen.push(nameVon(r)); }
  }
  for (const e of fehlt.values()) { e.fuer = e.namen.join(", "); liste.push(e); }
  return liste.sort((x, y) => String(y.ts).localeCompare(String(x.ts)));
}
export const suchwortZu = (fuer) => { const r = D.regeln.find((x) => x.name === fuer), w = r && wortVon(r); return w && fold(w) !== fold(fuer) ? w : ""; };
export const maerkteVon = (r) => { const m = (r.stores || []).map((x) => marktName(String(x))); return !m.length ? "alle Märkte" : m.length > 3 ? `${m.length} Märkte` : m.join(", "); };

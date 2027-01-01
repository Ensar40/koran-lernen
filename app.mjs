import { MAL, neu, ab, bereich, gelesen, abgefragt } from "./lernlogik.mjs";
import { umbruch } from "./umbruch.mjs";
import * as lager from "./lager.mjs";
import { berichtigt } from "./korrektur.mjs";
import * as umzug from "./umzug.mjs";
import { spielerBauen } from "./spieler.mjs";

// Das PDF lädt man einmal vom eigenen Gerät hinein, es liegt danach in der IndexedDB. verse.json: Lage jeder Zeile und jedes Verses, in Zehntausendstel der PDF-Seite.
// zeilen: [Seite, oben, unten, links, rechts]; suren: { n Name, k Kopfzeile, a erste Zeile, v: [[Zeile, linke Kante des Verszeichens]] }.
const $ = id => document.getElementById(id);
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; if (t === "button") e.type = "button"; return e; };
const btn = (c, s, f) => { const b = el("button", c, s); b.onclick = f; return b; };

const pdfLib = import("./pdf.min.mjs").then(m => { m.GlobalWorkerOptions.workerSrc = new URL("./pdf.worker.min.mjs", location.href).href; return m; });
pdfLib.catch(() => {});
let G, woerter;
try { [G, woerter] = await Promise.all(["./verse.json", "./woerter.json"].map(async u => { const r = await fetch(u); if (!r.ok) throw 0; return r.json(); })); }
catch (e) { $("secs").textContent = "Die Seite ließ sich nicht laden. Bitte öffne sie noch einmal."; throw e; }
// Geräte mit der älteren woerter.json: hinter dem Verszeichen 7:79 hing das erste Wort von 7:80.
if (woerter[1750][3] === 7555) woerter[1750].splice(3, 2, 8107, 8495, 7555, 8088);
woerter[5484][0] = 2940; // 42:50: das berichtigte u ragt höher als das alte Zeichen
const { seiten, zeilen, suren } = G;

// Al-Hosari nach Warsh in Apple Podcasts, je Sure eine Folge: die letzten drei Ziffern der Kennung, sonst in ANDERE.
const FOLGEN = "749723651757645649714725642724780761730707658728779746752661778760663735706643722743704716754753703781710762650769747740726776771700768727000652736783737755734739697702729657659000717738655751742660644745699777701654666758705720763664766656653767764759648744646647732712773708782733772770756718784715750748711665731765774662741775709713719721", ANDERE = { 47: 1000523782072, 60: 1000523781966 };
const folgeVon = s => "https://podcasts.apple.com/podcast/id1546238736?i=" + (ANDERE[s] || "1000503310" + FOLGEN.slice(s * 3 - 3, s * 3));
const svg = d => '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>";
const HOEREN = svg('<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>'), HAKEN = svg('<path d="M6.5 12.5l3.5 3.5 7.5-8"/>'), NADEL = svg('<path class="f" d="M9 4h6l-1 6 3 3v2H7v-2l3-3z"/><path d="M12 15v5"/>');
const hoerLink = (s, c, text) => { const b = btn(c, text, () => spieler.start(s)); if (!text) { b.innerHTML = HOEREN; b.setAttribute("aria-label", suren[s - 1].n + " von al-Hosari anhören"); } return b; };

const spieler = spielerBauen({ name: s => suren[s - 1].n, folge: folgeVon, toene: lager.toene, ablegen: (s, f) => tonAblegen(s, f) });

// ---- Verse. s und v zählen ab 1.
const nV = s => suren[s - 1].v.length;
const name = s => suren[s - 1].n;
const label = ([s, v]) => name(s) + " " + v;
const spanne = (a, b) => a[0] === b[0] ? (a[1] === 1 && b[1] === nV(a[0]) ? name(a[0]) + ", ganze Sure" : name(a[0]) + ", Vers " + (a[1] === b[1] ? a[1] : a[1] + " bis " + b[1])) : label(a) + " bis " + label(b);
const vor = (a, b) => a[0] - b[0] || a[1] - b[1];
const liste = (a, b) => { const out = []; for (let s = a[0]; s <= b[0]; s++) for (let v = s === a[0] ? a[1] : 1; v <= (s === b[0] ? b[1] : nV(s)); v++) out.push([s, v]); return out; };
const endeVon = l => { const e = []; for (let i = l.length - 1; i >= 0; i--) e[i] = i + 1 < l.length && l[i + 1][0] === l[i][0] ? e[i + 1] : i; return e; };
// Flächen eines Verses: [Seite, oben, unten, links, rechts], von Verszeichen zu Verszeichen.
const flaechen = (s, v) => fluss ? fluss.flaechen.get(s + "," + v) || [] : imPdf(s, v);
const imPdf = (s, v) => {
  const S = suren[s - 1], [z1, x1] = S.v[v - 1], [z0, x0] = v > 1 ? S.v[v - 2] : [S.a, null], out = [];
  for (let z = z0; z <= z1; z++) {
    const [p, o, u, l, r] = zeilen[z], re = z === z0 && x0 != null ? x0 : r + 60, li = z === z1 ? x1 : l - 60;
    if (re - li > 60) out.push([p, o, u, li, re]);
  }
  return out;
};
const seiteVon = (s, v) => imPdf(s, v)[0][0];

// ---- Speicher: nur dieses Gerät, im localStorage.
// secs: [[id, { a, b, z Stand oder null, past, at }]]. z zählt ab dem Anfang des Abschnitts, null heißt gelernt. aktiv: id.
// marken: { kann: { Sure: true oder false }, pin: { Sure: Zeitpunkt } }, von Hand abgehakt und angepinnt. false: trotz gelernter Abschnitte nicht abgehakt.
// widget: { Sure: Verse }, was das Widget zuletzt mitgegeben hat.
let secs = new Map(), aktiv = null, bereit = "wait", widget = {}, marken = { kann: {}, pin: {} }, markenDa = false;
const LOKAL = "koran-abschnitte";
const gut = m => m && Array.isArray(m.a) && Array.isArray(m.b) && suren[m.a[0] - 1] && suren[m.b[0] - 1] && m.a[1] >= 1 && m.b[1] <= nV(m.b[0]) && vor(m.a, m.b) <= 0;
const allesAls = () => ({ secs: [...secs], aktiv, widget, marken });
function sichern() { try { localStorage.setItem(LOKAL, JSON.stringify(allesAls())); } catch (e) { toast("Das ließ sich nicht speichern. Vielleicht ist der Speicher voll."); } }
const setSec = (id, m) => { if (m) secs.set(id, m); else secs.delete(id); sichern(); };
const setAktiv = id => { if (aktiv === id) return; aktiv = id; sichern(); };
const setMarken = d => { marken = { kann: d?.kann || {}, pin: d?.pin || {} }; };
const uebernehmen = d => { secs = new Map((d.secs || []).filter(([, m]) => gut(m))); aktiv = d.aktiv ?? null; widget = d.widget || {}; setMarken(d.marken); };
function speicherStart() {
  try { const d = JSON.parse(localStorage.getItem(LOKAL) || "null"); if (d) uebernehmen(d); } catch (e) {}
  bereit = "lokal"; markenDa = true;
}
// Jeder Tipp aufs Widget öffnet in Safari ein neues Fenster. Damit ein altes den neueren Stand nicht überschreibt, übernimmt es ihn, sobald er sich ändert.
let gelesenAls = null;
function abgleichFenster() {
  let t = null; try { t = localStorage.getItem(LOKAL); } catch (e) { return; }
  if (!t || t === JSON.stringify(allesAls()) || t === gelesenAls) return;
  gelesenAls = t; try { uebernehmen(JSON.parse(t)); } catch (e) { return; }
  auf.clear(); alles = false; schritte = []; if (lern) { if (stand()?.z) lernen(lern.id); else sicht(false); } else if ($("view").hidden) uebersicht(); else { titel(); surenliste(); }
}
addEventListener("storage", e => { if (e.key === LOKAL) abgleichFenster(); });
addEventListener("pageshow", abgleichFenster); document.addEventListener("visibilitychange", () => { if (!document.hidden) abgleichFenster(); });

// ---- Stand aus dem Widget. Es gibt ihn im Link mit: #w-<Sure>-<Verse>, dann weitere Paare. Zurück zum Widget geht nichts.
let ausWidget = null;
const amStueck = (l, k) => { let n = 0; while (n < l.length && l[n][1] <= (k[l[n][0]] || 0)) n++; return n; };
function abgleich() {
  if (!ausWidget || bereit === "wait") return;
  const [nr, neuK] = ausWidget; ausWidget = null;
  if (bereit === "slow") { toast("Der Stand aus dem Widget ließ sich nicht übernehmen. Öffne die Seite noch einmal."); return; }
  const alt = widget, k = { ...alt, ...neuK }; let text = "";
  for (const s of Object.keys(neuK).map(Number)) {
    const trifft = [...secs].filter(([, m]) => m.a[0] <= s && m.b[0] >= s);
    if (!trifft.length && k[s] > 0 && k[s] !== alt[s]) { const id = "w" + s + Date.now().toString(36), m = { a: [s, 1], b: [s, nV(s)], z: neu(), past: [], at: Date.now() }; secs.set(id, m); trifft.push([id, m]); }
    for (const [id, m] of trifft) {
      if (!m.z) continue;
      // Es gilt der weitere Stand. Zurück geht es nur, wenn im Widget rückgängig gemacht und hier nicht weitergelernt wurde.
      const l = liste(m.a, m.b), t = amStueck(l, k), t0 = amStueck(l, alt), da = m.z.vers;
      if (!(t > da || (t < t0 && da === t0))) continue;
      setSec(id, { ...m, z: t >= l.length ? null : neu(t), past: [...(m.past || []), m.z].slice(-15), at: Date.now() });
      if (s === nr) text = "Aus dem Widget übernommen: " + t + " von " + l.length + (l.length === 1 ? " Vers" : " Versen") + " gelernt.";
    }
  }
  if (JSON.stringify(k) !== JSON.stringify(alt)) { widget = k; sichern(); }
  const da = geordnet().find(([, m]) => m.z && m.a[0] <= nr && m.b[0] >= nr); if (da) setAktiv(da[0]);
  if (text) toast(text);
}

// ---- Übersicht
const geordnet = () => [...secs].sort((x, y) => (y[0] === aktiv) - (x[0] === aktiv) || !x[1].z - !y[1].z || (y[1].at || 0) - (x[1].at || 0));
function uebersicht() {
  surenliste(); const box = $("secs"); box.textContent = "";
  if (bereit === "wait") { box.append(el("p", "note", "Lädt …")); return; }
  if (bereit === "slow") { box.append(el("p", "note", "Deine Abschnitte laden gerade nicht. Prüfe die Verbindung und öffne die Seite noch einmal.")); $("neu").disabled = true; return; }
  $("neu").disabled = false;
  if (!secs.size) box.append(el("p", "note", "Wähle, von wo bis wo du gerade auswendig lernst."));
  for (const [id, m] of geordnet()) {
    const l = liste(m.a, m.b), k = m.z ? m.z.vers : l.length, c = el("div", "sec" + (id === aktiv && m.z ? " now" : "")), t = el("div", "track"), i = el("i"); i.style.width = k / l.length * 100 + "%"; t.append(i);
    const acts = el("div", "acts");
    acts.append(btn(id === aktiv && m.z ? "main" : "box", !m.z ? "Lesen" : k || m.z.n ? "Weiterlernen" : "Lernen", () => m.z ? lernen(id) : zeige(m.a[0], m.a[1])),
      m.z ? btn("box", "Ändern", () => auswahl(id)) : btn("box", "Noch einmal lernen", () => { setSec(id, { ...m, z: neu(), past: [], at: Date.now() }); lernen(id); }), btn("box", "Löschen", () => weg(id)), hoerLink(m.z ? l[k][0] : m.a[0], "box hoer", "Al-Hosari anhören" + (m.a[0] === m.b[0] ? "" : ": " + name(m.z ? l[k][0] : m.a[0]))));
    c.append(el("b", "", spanne(m.a, m.b)), el("p", "", !m.z ? "Gelernt, " + l.length + (l.length === 1 ? " Vers" : " Verse") : k + " von " + l.length + (l.length === 1 ? " Vers" : " Versen") + " gelernt" + (k ? ", weiter bei " + (m.a[0] === m.b[0] ? "Vers " + l[k][1] : label(l[k])) : "")), t, acts);
    box.append(c);
  }
}
function weg(id) {
  const m = secs.get(id), war = aktiv === id; setSec(id, null); uebersicht();
  toast("Abschnitt gelöscht.", () => { setSec(id, m); if (war) { aktiv = null; setAktiv(id); } uebersicht(); });
}
let toastT;
function toast(s, undo, wort = "Rückgängig") {
  $("toast").firstElementChild.textContent = s; $("toast").lastElementChild.hidden = !undo; $("toast").lastElementChild.textContent = wort; $("toast").lastElementChild.onclick = () => { $("toast").hidden = true; undo(); };
  $("toast").hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $("toast").hidden = true; }, undo ? 8000 : 5000);
}

// ---- Suren abhaken und anpinnen. Abgehakt ist eine Sure von Hand oder wenn alle ihre Verse in Abschnitten gelernt sind.
const gelernt = s => { const w = new Set(); for (const m of secs.values()) if (m.a[0] <= s && m.b[0] >= s) { const l = liste(m.a, m.b); for (const x of m.z ? l.slice(0, m.z.vers) : l) if (x[0] === s) w.add(x[1]); } return w.size; };
const kannSure = s => marken.kann[s] ?? gelernt(s) === nV(s);
function markiere(neuM, text) {
  if (!markenDa) { toast("Das geht gerade nicht, deine Suren laden noch."); return; }
  const alt = marken; marken = neuM; sichern(); surenliste();
  if (text) toast(text, () => { marken = alt; sichern(); surenliste(); });
}
const ohne = (o, s) => { const n = { ...o }; delete n[s]; return n; };
function abhaken(s) {
  const an = !kannSure(s), voll = gelernt(s) === nV(s), kann = an === voll ? ohne(marken.kann, s) : { ...marken.kann, [s]: an }, war = marken.pin[s];
  markiere({ kann, pin: an ? ohne(marken.pin, s) : marken.pin }, an && war ? name(s) + " ist abgehakt und nicht mehr angepinnt." : "");
}
const anpinnen = s => markiere({ kann: marken.kann, pin: marken.pin[s] ? ohne(marken.pin, s) : { ...marken.pin, [s]: Date.now() } });
function zeile(s) {
  const r = el("div", "sura"), k = btn("sym kann", null, () => abhaken(s)), n = btn("wo", null, () => zeige(s)), p = btn("sym pin", null, () => anpinnen(s));
  k.innerHTML = "<i>" + HAKEN + "</i>"; p.innerHTML = NADEL; k.setAttribute("aria-label", name(s) + " kann ich"); p.setAttribute("aria-label", name(s) + " anpinnen");
  const klein = el("small"); n.append(el("b", "", s + " "), name(s), klein); r.append(k, n, hoerLink(s, "sym"), p);
  r.neu = () => { const a = kannSure(s), g = gelernt(s); k.setAttribute("aria-pressed", a); p.setAttribute("aria-pressed", !!marken.pin[s]); klein.textContent = nV(s) + " Verse" + (!a && g ? ", " + g + " gelernt" : ""); };
  return r;
}
let filter = "alle"; const zeilenAlle = suren.map((S, i) => zeile(i + 1)); $("suras").append(...zeilenAlle);
for (const b of $("filter").children) b.onclick = () => { filter = b.dataset.f; surenliste(); };
function surenliste() {
  const pins = Object.keys(marken.pin).map(Number).sort((a, b) => marken.pin[a] - marken.pin[b] || a - b); let n = 0;
  $("pinteil").hidden = !pins.length; $("pins").replaceChildren(...pins.map(s => { const r = zeile(s); r.neu(); return r; }));
  zeilenAlle.forEach((r, i) => { r.neu(); const a = kannSure(i + 1); n += a; r.hidden = filter === "kann" ? !a : filter === "offen" ? a : false; });
  for (const b of $("filter").children) { b.setAttribute("aria-pressed", b.dataset.f === filter); if (b.dataset.f === "kann") b.textContent = "Abgehakt " + n; if (b.dataset.f === "offen") b.textContent = "Offen " + (114 - n); }
  $("leer").hidden = filter !== "kann" || n > 0;
}

// ---- Auswahl von bis
let bearbeitet = null, vorher = null;
const fuellen = (sel, n, wert, text = i => "Vers " + i) => { sel.textContent = ""; for (let i = 1; i <= n; i++) { const o = el("option", "", text(i)); o.value = i; sel.append(o); } sel.value = Math.min(wert, n); };
for (const s of ["s1", "s2"]) fuellen($(s), 114, 1, i => i + " " + name(i));
const wahl = () => [[+$("s1").value, +$("v1").value], [+$("s2").value, +$("v2").value]];
function summe() {
  const [a, b] = wahl(), ok = vor(a, b) <= 0, n = ok ? liste(a, b).length : 0;
  $("sum").textContent = ok ? (n === 1 ? "1 Vers" : n + " Verse") : "Das Ende liegt vor dem Anfang.";
  document.querySelector("#sheet .main").disabled = !ok; document.querySelector("#sheet .main").style.opacity = ok ? 1 : .4;
}
$("s1").onchange = () => { const s = +$("s1").value; fuellen($("v1"), nV(s), 1); $("s2").value = s; fuellen($("v2"), nV(s), nV(s)); summe(); };
$("s2").onchange = () => { const s = +$("s2").value; fuellen($("v2"), nV(s), nV(s)); summe(); };
$("v1").onchange = $("v2").onchange = summe;
function auswahl(id, s = 1) {
  bearbeitet = id; vorher = document.activeElement;
  const m = id && secs.get(id), a = m ? m.a : [s, 1], b = m ? m.b : [s, nV(s)];
  $("st").textContent = m ? "Abschnitt ändern" : "Neuer Abschnitt"; document.querySelector("#sheet .main").textContent = m ? "Übernehmen" : "Lernen";
  $("s1").value = a[0]; fuellen($("v1"), nV(a[0]), a[1]); $("s2").value = b[0]; fuellen($("v2"), nV(b[0]), b[1]); summe();
  $("sheet").hidden = false; $("home").inert = $("view").inert = $("panel").inert = true; $("s1").focus({ preventScroll: true });
}
function zu() { $("sheet").hidden = true; $("home").inert = $("view").inert = $("panel").inert = false; vorher?.focus?.({ preventScroll: true }); }
$("no").onclick = zu;
$("sheet").addEventListener("click", e => { if (e.target === $("sheet")) zu(); });
addEventListener("keydown", e => { if (e.key === "Escape" && !$("sheet").hidden) zu(); });
$("sheet").firstElementChild.addEventListener("submit", e => {
  e.preventDefault(); const [a, b] = wahl(); if (vor(a, b) > 0) return;
  const alt = bearbeitet && secs.get(bearbeitet), id = bearbeitet || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  let z = neu();
  if (alt?.z) { // Stelle behalten, wenn sie noch im Abschnitt liegt
    const l1 = liste(alt.a, alt.b), l2 = liste(a, b), wo = i => l2.findIndex(x => vor(x, l1[i]) === 0), v = wo(alt.z.vers);
    if (v >= 0) { const st = wo(alt.z.start); z = { ...alt.z, vers: v, start: st >= 0 ? st : l2.findIndex(x => x[0] === l2[v][0]) }; if (z.start === z.vers && z.teil === "zusammen") z = neu(v); }
  }
  setSec(id, { a, b, z, past: [], at: Date.now() }); zu(); lernen(id);
});
$("neu").onclick = () => auswahl(null, aktiv && secs.get(aktiv) ? secs.get(aktiv).b[0] : 1);

// ---- Leseansicht
const L = 1300, R = 8700, ZMIN = 1, ZMAX = 4, STEPS = [1, 1.25, 1.5, 1.75, 2, 2.5, 3, 3.5, 4], W = 595.22, H = 842;
// Größe 1 zeigt die PDF-Seiten, wie sie sind. Darüber bricht der Text in größerer Schrift neu um, fluss ist dann das Ergebnis von umbruch().
// pages sind die Seiten oder die Blätter des Umbruchs. quelle: gezeigte PDF-Seiten, erste und letzte.
let fluss = null, quelle = [0, 0], breite = 0;
let doc = null, pages = [], zoom = 1, queue = [], busy = false, job = 0, sura = 0, lern = null, merk = null, auf = new Set(), alles = false, versAn = true, schritte = [];
const near = new Set();
const fitW = () => Math.min($("pages").clientWidth || innerWidth, 760);
const need = () => Math.min(3200, Math.round(fitW() * Math.min(devicePixelRatio || 1, 3)));
const kante = p => fluss ? [0, breite] : p === 1 ? [800, 9000] : [L, R];
const io = new IntersectionObserver(es => {
  for (const e of es) { const p = pages.find(x => x.el === e.target); if (!p) continue; if (e.isIntersecting) { near.add(p); want(p); } else { near.delete(p); drop(p); } }
}, { rootMargin: "100% 0px" });
const want = p => { if (p.px !== need() && !queue.includes(p)) { queue.push(p); pump(); } };
const drop = p => { if (p.url) { p.img.hidden = true; p.img.removeAttribute("src"); URL.revokeObjectURL(p.url); p.url = null; p.px = 0; } };
// Ein Ausschnitt einer PDF-Seite als Bild.
async function ausPdf(k, l, r, o, u, scale) {
  const page = await doc.getPage(k), c = el("canvas"); c.width = Math.round((r - l) / 1e4 * W * scale); c.height = Math.round((u - o) / 1e4 * H * scale);
  await page.render({ canvasContext: c.getContext("2d"), viewport: page.getViewport({ scale, offsetX: -l / 1e4 * W * scale, offsetY: -o / 1e4 * H * scale }) }).promise;
  page.cleanup(); return c;
}
// Ein Blatt des Umbruchs: die nötigen Zeilen aus dem PDF zeichnen, dann Wort für Wort an die neue Stelle setzen.
async function blattMalen(p, px, scale) {
  const c = el("canvas"), g = c.getContext("2d"), X = scale * W / 1e4, Y = scale * H / 1e4; c.width = px; c.height = Math.round((p.u - p.o) * Y); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  const je = new Map(); for (const t of p.teile) { const k = zeilen[t.z][0]; if (!je.has(k)) je.set(k, []); je.get(k).push(t); }
  for (const [k, ts] of je) {
    const o = Math.min(...ts.map(t => woerter[t.z][0])), u = Math.max(...ts.map(t => woerter[t.z][1])), l = Math.min(...ts.map(t => t.l)), b = await ausPdf(k, l, Math.max(...ts.map(t => t.r)), o, u, scale);
    for (const t of ts) { const [a, e, grund] = woerter[t.z]; g.drawImage(b, (t.l - l) * X, (a - o) * Y, (t.r - t.l) * X, (e - a) * Y, t.x * X, (t.y - p.o - (grund - a) * t.f) * Y, (t.r - t.l) * t.f * X, (e - a) * t.f * Y); }
    b.width = b.height = 0;
  }
  return c;
}
let laden = null;
const holen = () => laden ??= Promise.all([pdfLib, lager.pdf()]).then(([m, data]) => { if (!data) throw new Error("kein PDF"); return berichtigt(data).catch(() => data).then(data => m.getDocument({ data }).promise); }).then(d => doc = d).catch(e => { laden = null; throw e; });
async function pump() {
  if (busy) return; busy = true;
  while (queue.length) {
    const p = queue.shift(), my = job, px = need(); if (!near.has(p) || p.px === px) continue;
    try {
      await holen(); const [l, r] = kante(p.k), scale = px / ((r - l) / 1e4 * W);
      const c = p.teile ? await blattMalen(p, px, scale) : await ausPdf(p.k, l, r, p.o, p.u, scale);
      const blob = await new Promise(res => c.toBlob(res, "image/jpeg", .92)); c.width = c.height = 0;
      if (my !== job || !near.has(p)) continue;
      const alt = p.url; p.url = URL.createObjectURL(blob); p.px = px; p.img.src = p.url; p.img.hidden = false; if (alt) URL.revokeObjectURL(alt);
      $("status").hidden = true; if (px !== need()) queue.push(p);
    } catch (e) { if (my === job) { $("status").hidden = false; $("status").textContent = lager.da ? "Die Seiten ließen sich nicht zeigen. Öffne die App noch einmal." : "Lade zuerst in der Übersicht dein Paket."; } }
  }
  busy = false;
}
// Die Stelle an einem Punkt des Bildschirms: { z Zeile, x Mitte des Worts, dy Abstand vom Punkt zur Oberkante }.
function stelleBei(ax, ay) {
  let p = null, d = 1e9; for (const q of pages) { const r = q.el.getBoundingClientRect(), n = ay < r.top ? r.top - ay : ay > r.bottom ? ay - r.bottom : 0; if (n < d) { d = n; p = q; } }
  if (!p) return null;
  const r = p.el.getBoundingClientRect(), [l, re] = kante(p.k), x = l + (ax - r.left) / r.width * (re - l), y = p.o + (ay - r.top) / r.height * (p.u - p.o);
  let best = null, wert = 1e9;
  const pruefe = (z, wl, wr, o, u, tx) => { const w = (y < o ? o - y : y > u ? y - u : 0) * 1e3 + (x < wl ? wl - x : x > wr ? x - wr : 0); if (w < wert) { wert = w; best = { z, x: tx, dy: r.top + (o - p.o) / (p.u - p.o) * r.height - ay }; } };
  if (fluss) for (const t of p.teile) { const o = Math.floor((t.y - p.o) / fluss.hoch) * fluss.hoch + p.o; pruefe(t.z, t.x, t.x + (t.r - t.l) * t.f, o, o + fluss.hoch, (t.l + t.r) / 2); }
  else zeilen.forEach((Z, z) => { if (Z[0] === p.k) for (let i = 3; i < woerter[z].length; i += 2) pruefe(z, woerter[z][i], woerter[z][i + 1], Z[1], Z[2], (woerter[z][i] + woerter[z][i + 1]) / 2); });
  return best;
}
// Wo eine Stelle jetzt liegt: [Seite oder Blatt, oben, unten].
function ortVon(z, x) {
  if (!fluss) return zeilen[z].slice(0, 3);
  const o = fluss.orte.get(z); return o ? o.reduce((a, b) => Math.abs((b[0] + b[1]) / 2 - x) < Math.abs((a[0] + a[1]) / 2 - x) ? b : a).slice(2) : null;
}
let anker = null; // letzte Stelle beim Vergrößern, damit mehrmals + und − nicht wandert
function setZoom(z, ax, ay) {
  z = Math.max(ZMIN, Math.min(ZMAX, Math.round(z * 4) / 4)); const anders = z !== zoom;
  const oben = ay ?? $("bar").offsetHeight + 16, S = !anders || !pages.length || (ay == null && scrollY < 40) ? null : ay == null && anker && Math.abs(anker.y - scrollY) < 2 ? anker.S : stelleBei(ax ?? innerWidth, oben);
  zoom = z; $("inner").style.width = Math.round(fitW()) + "px"; $("zo").disabled = z <= ZMIN; $("zi").disabled = z >= ZMAX;
  if (anders) { try { localStorage.setItem("koran-groesse", z); } catch (e) {} if (pages.length) { const [a, b] = quelle; quelle = [0, 0]; seitenBauen(a, b); malen(); } }
  if (S) {
    const o = ortVon(S.z, S.x), p = o && pages.find(q => q.k === o[0]);
    if (p) { const r = p.el.getBoundingClientRect(); scrollBy({ top: r.top + (o[1] - p.o) / (p.u - p.o) * r.height - oben - Math.max(-8, Math.min(S.dy, 40)), behavior: "instant" }); }
    anker = ay == null ? { S, y: scrollY } : null;
  }
  for (const p of near) want(p);
}
$("zi").onclick = () => setZoom(STEPS.find(s => s > zoom + .01) ?? ZMAX);
$("zo").onclick = () => setZoom([...STEPS].reverse().find(s => s < zoom - .01) ?? ZMIN);
try { const g = +localStorage.getItem("koran-groesse"); if (g >= ZMIN && g <= ZMAX) zoom = g; } catch (e) {}
// Beim Drehen bleibt die Stelle, die zuletzt oben stand. Auf iOS ändert auch die Leiste von Safari die Höhe, dann ist nichts zu tun.
let platz = null, weit = innerWidth, ruhe;
const obenFrei = () => Math.max(0, $("bar").getBoundingClientRect().bottom);
function seiteZeigen() {
  if ($("view").hidden || !pages.length) return;
  const y = obenFrei() + (innerHeight - obenFrei()) / 3; let p = pages[0]; for (const q of pages) if (q.el.getBoundingClientRect().top <= y) p = q; else break;
  for (const e of document.querySelectorAll(".sz")) if (e.textContent !== "Seite " + p.seite) e.textContent = "Seite " + p.seite;
}
function merken() { if (innerWidth === weit && !$("view").hidden && pages.length) platz = scrollY < 40 ? null : stelleBei(innerWidth / 2, obenFrei() + 16); }
function hinZu(S) {
  const o = S && ortVon(S.z, S.x), p = o && pages.find(q => q.k === o[0]); if (!p) return;
  const r = p.el.getBoundingClientRect(); scrollBy({ top: r.top + (o[1] - p.o) / (p.u - p.o) * r.height - obenFrei() - 16 - Math.max(-8, Math.min(S.dy, 40)), behavior: "instant" });
}
addEventListener("scroll", () => { seiteZeigen(); clearTimeout(ruhe); ruhe = setTimeout(merken, 120); }, { passive: true });
addEventListener("resize", () => {
  if ($("view").hidden) { weit = innerWidth; return; }
  const gedreht = innerWidth !== weit; setZoom(zoom); if (gedreht) { weit = innerWidth; hinZu(platz); } seiteZeigen();
});
// Schloss: blendet alles außer dem Text aus. Die Stelle bleibt dabei auf dem Bildschirm stehen.
function schloss(an) {
  const p = pages.find(q => q.el.getBoundingClientRect().bottom > obenFrei()), y = p?.el.getBoundingClientRect().top;
  document.body.classList.toggle("schloss", an); $("offen").hidden = !an;
  if (p && !$("view").hidden) scrollBy({ top: p.el.getBoundingClientRect().top - y, behavior: "instant" }); seiteZeigen();
}
$("zu").onclick = () => { schloss(true); $("offen").focus({ preventScroll: true }); }; $("offen").onclick = () => { schloss(false); $("zu").focus({ preventScroll: true }); };

// Mit zwei Fingern zoomen: Vorschau beim Ziehen, danach scharf neu zeichnen.
let pinch = null; const box = $("pages"), dist = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
box.addEventListener("touchstart", e => { if (e.touches.length === 2) pinch = { d: dist(e.touches), s: 1, x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 }; }, { passive: true });
box.addEventListener("touchmove", e => {
  if (!pinch || e.touches.length !== 2) return; e.preventDefault();
  const r = $("inner").getBoundingClientRect(); if (pinch.ox == null) { pinch.ox = pinch.x - r.left; pinch.oy = pinch.y - r.top; }
  pinch.s = Math.max(ZMIN / zoom, Math.min(ZMAX / zoom, dist(e.touches) / pinch.d));
  $("inner").style.transformOrigin = pinch.ox + "px " + pinch.oy + "px"; $("inner").style.transform = "scale(" + pinch.s + ")";
}, { passive: false });
const endPinch = () => { if (!pinch) return; const p = pinch; pinch = null; $("inner").style.transform = ""; $("inner").style.transformOrigin = "0 0"; if (Math.abs(p.s - 1) > .03) setZoom(zoom * p.s, p.x, p.y); };
box.addEventListener("touchend", e => { if (e.touches.length < 2) endPinch(); }); box.addEventListener("touchcancel", endPinch);
for (const g of ["gesturestart", "gesturechange"]) box.addEventListener(g, e => e.preventDefault());

function seitenBauen(von, bis) {
  if (pages.length && quelle[0] === von && quelle[1] === bis) return;
  job++; queue = []; near.clear(); io.disconnect(); for (const p of pages) if (p.url) URL.revokeObjectURL(p.url);
  $("inner").textContent = ""; pages = []; quelle = [von, bis]; fluss = null; anker = null;
  let teile;
  if (zoom > 1) {
    const drin = suren.map((S, i) => [i + 1, S]).filter(([, S]) => zeilen[S.v.at(-1)[0]][0] >= von && zeilen[S.k][0] <= bis);
    breite = (R - L) / zoom; fluss = umbruch(drin, woerter, breite, z => zeilen[z][0] >= von && zeilen[z][0] <= bis, z => zeilen[z][0]); fluss.hoch = 38 / H * 1e4;
    teile = fluss.blaetter.map((b, i) => ({ k: i + 1, seite: b.seite, o: 0, u: b.u, teile: b.teile }));
  } else { teile = []; for (let k = von; k <= bis; k++) teile.push({ k, seite: k, o: seiten[k - 1][0], u: seiten[k - 1][1] }); }
  $("inner").classList.toggle("fluss", !!fluss);
  let letzte = 0;
  for (const t of teile) {
    if (t.seite !== letzte) { letzte = t.seite; $("inner").append(el("div", "grenze", "Seite " + letzte)); }
    const [l, r] = kante(t.k), e = el("div", "page"), img = el("img"); e.style.aspectRatio = (r - l) * W + " / " + (t.u - t.o) * H;
    img.alt = (fluss ? "Text, Teil " : "Seite ") + t.k; img.hidden = true; const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", l + " " + t.o + " " + (r - l) + " " + (t.u - t.o)); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true");
    e.append(img, svg); $("inner").append(e); pages.push({ ...t, el: e, img, svg, url: null, px: 0 });
  }
  $("status").hidden = false; $("status").textContent = "Lädt …"; $("inner").style.width = Math.round(fitW()) + "px"; $("zo").disabled = zoom <= ZMIN; $("zi").disabled = zoom >= ZMAX;
  $("inner").append(el("div", "grenze ende", "Ende der Seite " + letzte)); for (const p of pages) io.observe(p.el);
}
function sicht(an) { $("home").hidden = an; $("view").hidden = !an; if (!an) { if (document.body.classList.contains("schloss")) schloss(false); lern = null; $("panel").hidden = true; document.body.classList.remove("lernt"); uebersicht(); scrollTo(0, 0); } leiste(); }
// Zu einer Stelle springen, mitten ins freie Feld zwischen Leiste und Lernfeld.
function springe(p, o, u = o) {
  const s = pages.find(q => q.k === p); if (!s) return;
  const r = s.el.getBoundingClientRect(), y = v => r.top + (v - s.o) / (s.u - s.o) * r.height, oben = $("bar").offsetHeight + 12, unten = innerHeight - $("panel").offsetHeight - $("vers").offsetHeight - 12;
  const h = y(u) - y(o), ziel = h < unten - oben ? Math.max(oben, oben + (unten - oben - h) / 3) : oben;
  scrollBy({ top: y(o) - ziel, behavior: "instant" }); seiteZeigen();
}
function kopf(titel, klein) { const k = el("small"); k.append(el("span", "sz"), ", " + klein); $("name").textContent = titel; $("name").append(k); seiteZeigen(); }
const adresse = h => { try { history.replaceState(null, "", h); } catch (e) {} };

// Lesen: eine ganze Sure.
function zeige(s, v, hell = false) {
  lern = null; merk = hell ? [s, v] : null; versAn = true; if (s !== sura) schritte = []; sura = s; sicht(true); $("panel").hidden = true; document.body.classList.remove("lernt"); $("sw").setAttribute("aria-checked", "false");
  titel(); for (const [i, d] of [["prev", -1], ["prev2", -1], ["next", 1], ["next2", 1]]) { $(i).hidden = false; $(i).disabled = !suren[s - 1 + d]; }
  const S = suren[s - 1]; seitenBauen(zeilen[S.k][0], zeilen[S.v.at(-1)[0]][0]); malen(); adresse("#s" + s + (v > 1 ? "-" + v : ""));
  if (v > 1) { const f = flaechen(s, v)[0]; springe(f[0], f[1], f[2]); } else { const k = fluss ? fluss.koepfe.get(s) : zeilen[S.k]; springe(k[0], k[1]); if (k[0] === pages[0].k && k[1] - pages[0].o < 200) scrollTo(0, 0); }
}
// Unter dem Namen steht, wie viele Verse der Sure in den Abschnitten schon gelernt sind.
function titel() {
  const n = gelernt(sura);
  kopf(sura + " " + name(sura), (kannSure(sura) ? nV(sura) + " Verse, abgehakt" : n ? n + " von " + nV(sura) + " gelernt" : nV(sura) + " Verse")); $("hoer").replaceChildren(hoerLink(sura, "box sym")); leiste();
}
$("prev").onclick = $("prev2").onclick = () => zeige(sura - 1); $("next").onclick = $("next2").onclick = () => zeige(sura + 1);
$("back").onclick = () => { sicht(false); adresse("#alle"); };

// ---- Beim Lesen abhaken. Unten steht der nächste Vers, ein Tipp in den Text wählt einen anderen. Gelernt wird der Reihe nach, "Weiter" gilt deshalb bis zu diesem Vers. Noch ein Tipp auf den gewählten Vers blendet die Leiste aus.
const versBei = (x, y, k) => {
  for (let s = 1; s <= 114; s++) { const S = suren[s - 1]; if (zeilen[S.v.at(-1)[0]][0] < quelle[0] || zeilen[S.k][0] > quelle[1]) continue;
    for (let v = 1; v <= nV(s); v++) if (flaechen(s, v).some(([p, o, u, l, r]) => p === k && y >= o && y <= u && x >= l && x <= r)) return [s, v]; }
  return null;
};
$("inner").addEventListener("click", e => {
  if (lern || document.body.classList.contains("schloss")) return; const p = pages.find(q => q.el.contains(e.target)); if (!p) return;
  const r = p.el.getBoundingClientRect(), [l, re] = kante(p.k), x = versBei(l + (e.clientX - r.left) / r.width * (re - l), p.o + (e.clientY - r.top) / r.height * (p.u - p.o), p.k);
  if (!x) return; versAn = !(versAn && merk && vor(merk, x) === 0); merk = versAn ? x : null; leiste(); malen();
});
// Der Vers der Leiste: { x: [Sure, Vers], id und m des Abschnitts, i Stelle darin, da: so viele sind gelernt }.
function versJetzt() {
  let x = merk;
  if (!x) for (const [, m] of geordnet()) if (m.z) { const n = liste(m.a, m.b)[m.z.vers]; if (n[0] === sura) { x = n; break; } }
  if (!x) return null;
  const da = geordnet().filter(([, m]) => vor(m.a, x) <= 0 && vor(m.b, x) >= 0), t = da.find(([, m]) => m.z) || da[0];
  if (!t) return { x, i: x[1] - 1, da: kannSure(x[0]) ? Infinity : 0 };
  const [id, m] = t; return { x, id, m, i: liste(m.a, m.b).findIndex(y => vor(x, y) === 0), da: m.z ? m.z.vers : Infinity };
}
function leiste() {
  const j = !lern && versAn && !$("view").hidden && versJetzt(); $("vers").hidden = !j; document.body.classList.toggle("mitvers", !!j); if (!j) return;
  const [s, v] = j.x, kann = j.i < j.da, n = gelernt(s);
  $("vname").textContent = (s === sura ? "" : name(s) + ", ") + (j.i > j.da ? "bis Vers " : "Vers ") + v; $("vname").textContent = $("vname").textContent.replace(/^b/, "B");
  $("vname").append(el("small", "", kann ? "gelernt" : j.i > j.da ? "als gelernt abhaken" : n + " von " + nV(s) + " gelernt")); $("vkann").textContent = kann ? "Neu ab hier" : "Weiter"; $("vkann").className = kann ? "box" : "main"; $("vrueck").hidden = !schritte.length;
}
$("vkann").onclick = () => {
  if (bereit === "wait" || bereit === "slow") { toast("Deine Abschnitte laden noch."); return; }
  const j = versJetzt(); if (!j) return; const [s, v] = j.x, kann = j.i < j.da, id = j.id || "v" + s + Date.now().toString(36);
  const m = j.m || { a: [s, 1], b: [s, nV(s)], z: neu(), past: [] }, l = liste(m.a, m.b), n = kann ? j.i : j.i + 1;
  schritte.push({ id, m: j.m || null, marken, x: j.x });
  setSec(id, { ...m, z: ab(n, l.length), past: m.z ? [...(m.past || []), m.z].slice(-15) : m.past || [], at: Date.now() });
  if (marken.kann[s] === kann) markiere({ kann: ohne(marken.kann, s), pin: marken.pin });
  merk = !kann && l[n]?.[0] === s ? l[n] : [s, v]; titel(); malen(); sichtbar();
  if (n >= l.length) toast("Geschafft: " + spanne(m.a, m.b) + " ist gelernt.");
};
$("vrueck").onclick = () => { const t = schritte.pop(); if (!t) return; setSec(t.id, t.m); if (t.marken !== marken) markiere(t.marken); merk = t.x; titel(); malen(); sichtbar(); };
// Nur scrollen, wenn der gewählte Vers nicht schon ganz zu sehen ist.
function sichtbar() {
  const f = flaechen(...merk), p = pages.find(q => q.k === f[0]?.[0]); if (!p) return;
  const r = p.el.getBoundingClientRect(), y = v => r.top + (v - p.o) / (p.u - p.o) * r.height, u = f.filter(x => x[0] === p.k).at(-1)[2];
  if (y(f[0][1]) < $("bar").offsetHeight || y(u) > innerHeight - $("vers").offsetHeight - $("panel").offsetHeight) springe(p.k, f[0][1], u);
}

// ---- Lernen
function lernen(id) {
  const m = secs.get(id); if (!m?.z) return;
  const l = liste(m.a, m.b); lern = { id, l, ende: endeVon(l) }; auf.clear(); alles = false;
  setAktiv(id); sicht(true); for (const i of ["prev", "next"]) $(i).hidden = true; $("sw").setAttribute("aria-checked", "true"); document.body.classList.add("lernt"); $("panel").hidden = false; $("news").textContent = "";
  seitenBauen(seiteVon(...m.a), imPdf(...m.b).at(-1)[0]); feld(); malen(); hin(); adresse("#lernen");
}
const stand = () => lern && secs.get(lern.id);
const dran = z => { const [a, b] = bereich(z); return lern.l.slice(a, b + 1); };
function hin() {
  const z = stand()?.z; if (!z) return; const f = dran(z).flatMap(x => flaechen(...x)), p = f[0][0], g = f.filter(x => x[0] === p);
  springe(p, g[0][1], g.at(-1)[2]);
}
$("what").onclick = hin; $("lrueck").onclick = () => zurueck();
function weiter(z, text) {
  const m = stand(), past = [...(m.past || []), m.z].slice(-15), teil = m.z.teil, v = m.z.vers;
  setSec(lern.id, { ...m, z, past, at: Date.now() }); auf.clear(); alles = false; $("news").textContent = text || "";
  if (!z) { const t = spanne(m.a, m.b); sicht(false); adresse("#alle"); toast("Geschafft: " + t + " ist gelernt."); return; }
  feld(); malen(); if (z.teil !== teil || z.vers !== v || z.n === 0) hin();
}
function zurueck() {
  const m = stand(), past = [...(m.past || [])], z = past.pop(); if (!z) return;
  setSec(lern.id, { ...m, z, past, at: Date.now() }); auf.clear(); alles = false; $("news").textContent = ""; feld(); malen(); hin();
}
function feld() {
  const m = stand(); if (!m?.z) { sicht(false); return; }
  const z = m.z, vs = dran(z), a = vs[0], b = vs.at(-1), wer = vs.length === 1 ? "Vers " + a[1] : "Verse " + a[1] + " bis " + b[1], q = z.teil === "abfrage";
  $("hoer").replaceChildren(hoerLink(b[0], "box sym")); kopf(b[0] + " " + name(b[0]), m.a[0] === m.b[0] ? spanne(m.a, m.b).slice(name(m.a[0]).length + 2) : spanne(m.a, m.b));
  const stufe = { allein: 0, zusammen: 1, abfrage: 2 }[z.teil];
  [...$("steps").children].forEach((e, i) => { e.className = i === stufe ? "on" : i < stufe ? "ok" : ""; });
  $("what").textContent = q ? wer + " auswendig aufsagen" : wer + (vs.length > 1 ? " zusammen" : " lesen") + ", noch " + (MAL - z.n) + "\u2011mal";
  $("beads").style.visibility = q ? "hidden" : ""; $("beads").textContent = ""; for (let i = 0; i < MAL; i++) $("beads").append(el("i", i < z.n ? "on" : ""));
  $("lrueck").hidden = !m.past?.length;
  const e = lern.ende, naechster = lern.l[z.vers + 1], frei = naechster ? (naechster[0] === b[0] ? "Vers " + naechster[1] : name(naechster[0])) + " ist frei" : "";
  const kann = btn("box", "Weiter", () => weiter(ab(stand().z.vers + 1, lern.l.length), frei)); kann.setAttribute("aria-label", "Weiter, Vers " + b[1] + " kann ich schon");
  $("go").replaceChildren(...(!q ? [btn("main", "Gelesen", () => { const n = gelesen(stand().z, e); weiter(n, n.teil === "allein" && n.vers > z.vers ? "Vers " + lern.l[n.vers][1] + " ist frei" : ""); }), kann]
    : alles ? [btn("box", "Nochmal", () => weiter(abgefragt(stand().z, false, e), "Lies noch einmal")), btn("main", "Gewusst", () => weiter(abgefragt(stand().z, true, e), frei))]
    : [btn("main", "Aufdecken", () => { alles = true; feld(); malen(); }), kann]));
  $("prog").textContent = z.vers + " von " + lern.l.length + (lern.l.length === 1 ? " Vers" : " Versen") + " gelernt";
}
// Gerade gelernte Verse bleiben klar, der Rest tritt zurück. Bei der Abfrage sind sie verdeckt.
function malen() {
  const z = stand()?.z, je = new Map(pages.map(p => [p.k, { rest: "", zu: "", dran: "", deck: [] }]));
  if (!z && merk) for (const [p, o, u, l, r] of flaechen(...merk)) if (je.has(p)) je.get(p).dran += "M" + l + " " + o + "H" + r + "V" + u + "H" + l + "Z";
  if (z) {
    const [a, b] = bereich(z), idx = new Map(lern.l.map((x, i) => [x + "", i])), s0 = lern.l[0][0], s1 = lern.l.at(-1)[0];
    const [von, bis] = quelle;
    for (let s = Math.max(1, s0 - 12); s <= Math.min(114, s1 + 12); s++) {
      const S = suren[s - 1]; if (zeilen[S.v.at(-1)[0]][0] < von || zeilen[S.k][0] > bis) continue;
      for (let v = 1; v <= nV(s); v++) {
        const i = idx.get(s + "," + v), art = i >= a && i <= b ? (z.teil === "abfrage" && !alles && !auf.has(i) ? "deck" : "dran") : i > b ? "zu" : "rest";
        for (const [p, o, u, l, r] of flaechen(s, v)) { const t = je.get(p); if (!t) continue; const d = "M" + l + " " + o + "H" + r + "V" + u + "H" + l + "Z"; if (art === "deck") t.deck.push([i, l, o + 25, r - l, u - o - 50]); else t[art] += d; }
      }
    }
  }
  for (const p of pages) {
    const t = je.get(p.k); p.svg.textContent = "";
    for (const k of ["rest", "zu", "dran"]) if (t[k]) { const e = document.createElementNS(p.svg.namespaceURI, "path"); e.setAttribute("class", k); e.setAttribute("d", t[k]); p.svg.append(e); }
    for (const [i, x, y, w, h] of t.deck) { const e = document.createElementNS(p.svg.namespaceURI, "rect"); for (const [k, v] of Object.entries({ class: "deck", x: x + 25, y, width: Math.max(20, w - 50), height: h, rx: 60, ry: 43 })) e.setAttribute(k, v); e.onclick = () => { auf.add(i); malen(); }; p.svg.append(e); }
  }
}
$("sw").onclick = () => {
  if (lern) { const z = stand().z, x = lern.l[z.vers]; zeige(...x, true); return; }
  const passt = geordnet().find(([, m]) => m.z && m.a[0] <= sura && m.b[0] >= sura);
  if (passt) lernen(passt[0]); else auswahl(null, sura);
};

// ---- Start. #s74 oder #s74-5 öffnet eine Stelle, #w-74-5 dasselbe mit dem Stand aus dem Widget, #h-74-5 zusätzlich mit al-Hosari, #lernen den aktuellen Abschnitt im Lernmodus.
// #lernen-74 kam vom ersten Widget und öffnet die Sure jetzt auch nur zum Lesen.
function weg2() {
  let m = location.hash.match(/^#s(\d+)(?:-(\d+))?$/);
  if (m && suren[m[1] - 1]) { zeige(+m[1], Math.min(+m[2] || 1, nV(+m[1]))); return; }
  m = location.hash.match(/^#[wh]((?:-\d+-\d+)+)$/);
  if (m) {
    const hoeren = location.hash[1] === "h", z = m[1].slice(1).split("-").map(Number), k = {}; for (let i = 0; i < z.length; i += 2) if (suren[z[i] - 1]) k[z[i]] = Math.min(z[i + 1], nV(z[i]));
    if (suren[z[0] - 1]) { ausWidget = [z[0], k]; abgleich(); zeige(z[0], k[z[0]] < nV(z[0]) ? k[z[0]] + 1 : 1, k[z[0]] < nV(z[0])); if (hoeren) spieler.start(z[0]); return; }
  }
  m = location.hash.match(/^#lernen-(\d+)$/);
  if (m && suren[m[1] - 1]) { zeige(+m[1]); return; }
  if (location.hash === "#lernen") {
    const t = geordnet().find(([, x]) => x.z); if (t) { lernen(t[0]); return; }
  }
  sicht(false);
}
addEventListener("hashchange", weg2);

// ---- Paket: eine Datei mit PDF und Stand. Zum ersten Laden, als Sicherung und zum Umziehen auf ein anderes Gerät.
const leer = () => !secs.size && !Object.keys(marken.kann).length && !Object.keys(marken.pin).length;
async function paketLaden(file) {
  if (!file) return;
  $("paket").disabled = true; $("lagerstand").textContent = "Wird geladen …";
  try {
    const p = await lager.lesen(file), vorher = allesAls(), hatte = !leer();
    if (p.pdf && localStorage.getItem("koran-nurpdf")) { p.stand = null; localStorage.removeItem("koran-nurpdf"); } // Der Stand kam schon mit dem Umzug, das Paket kann einen älteren enthalten
    if (p.pdf) { await lager.pdfAblegen(p.pdf); laden = null; doc = null; }
    if (p.stand) { uebernehmen(p.stand); sichern(); }
    uebersicht(); toast(p.stand ? "Geladen, dein Stand ist da." : "Die PDF ist geladen.", p.stand && hatte ? () => { uebernehmen(vorher); sichern(); uebersicht(); } : null);
  } catch (e) { toast(e.lesbar || "Die Datei ließ sich nicht laden."); }
  $("paket").disabled = false; $("datei").value = ""; lagerZeigen();
}
$("paket").onclick = () => $("datei").click(); $("datei").onchange = () => paketLaden($("datei").files[0]);
$("sicherung").onclick = async () => {
  try { if (await lager.sichern(allesAls())) { try { localStorage.setItem("koran-gesichert", Date.now()); } catch (e) {} lagerZeigen(); } }
  catch (e) { if (e.name !== "AbortError") toast("Die Sicherung ließ sich nicht speichern."); }
};
// ---- Umzug auf die neue Adresse
const MERK = ["koran-groesse", "koran-wiederholen", "koran-mode"];
async function umzugZeigen() {
  if (!umzug.alt) { $("holen").hidden = false; $("holen").href = umzug.ALTE_SEITE; return; }
  const k = $("umzug"), b = k.querySelector("button"), p = k.querySelector("p"); k.hidden = false;
  if (umzug.weg()) { p.textContent = "Deine Daten sind auf der neuen Adresse. Lerne dort weiter, diese Seite wird nicht mehr abgeglichen."; b.textContent = "Zur neuen Adresse"; b.onclick = () => { location.href = umzug.NEUE_SEITE; }; return; }
  const pdf = lager.da ? (await lager.pdf()).buffer : null;
  b.onclick = () => {
    const merk = {}; for (const n of MERK) { const w = localStorage.getItem(n); if (w != null) merk[n] = w; }
    if (!umzug.senden({ stand: allesAls(), merk }, pdf, [...lager.toene], umzugZeigen)) toast("Safari hat das neue Fenster gesperrt. Erlaube es und tippe noch einmal.");
  };
}
async function umzugAnnehmen() {
  const u = umzug.ankunft; if (!u) return;
  const { stand, merk } = u.klein, nimm = () => { uebernehmen(stand); sichern(); uebersicht(); };
  if (stand && Array.isArray(stand.secs)) {
    if (leer() || !lager.da) { nimm(); // ohne PDF stammt ein Stand hier höchstens vom Tipp aufs Widget
      if (!lager.da) localStorage.setItem("koran-nurpdf", "1"); for (const n of MERK) if (typeof merk?.[n] === "string") localStorage.setItem(n, merk[n]); }
    else if (JSON.stringify(stand) !== JSON.stringify(allesAls())) toast("Hier gibt es schon einen Lernstand, er bleibt.", nimm, "Ersetzen");
  }
  $("startinfo").textContent = "Dein Lernstand ist da. PDF und Aufnahmen kommen gerade an, lass beide Tabs offen …"; $("paket").disabled = true;
  const d = await u.daten; let n = 0, heil = !!d;
  try { if (d?.pdf && !lager.da) { await lager.pdfAblegen(new Uint8Array(d.pdf)); localStorage.removeItem("koran-nurpdf"); laden = null; doc = null; } } catch (e) { heil = false; }
  for (const [s, f] of Array.isArray(d?.toene) ? d.toene : []) if (suren[s - 1] && f instanceof Blob) { if (lager.toene.has(s) || await tonAblegen(s, f)) n++; else heil = false; }
  $("paket").disabled = false; $("startinfo").textContent = "Dein Lernstand ist da, aber die PDF kam nicht an. Wähle dafür die Datei „Koran lernen Paket“ aus, dein Lernstand bleibt dabei erhalten."; lagerZeigen();
  if (lager.da && heil) { u.fertig(); toast("Umzug geschafft: Lernstand, PDF" + (n ? " und " + (n === 1 ? "1 Aufnahme" : n + " Aufnahmen") : "") + " sind da."); }
}
// ---- Eigene Aufnahmen
async function tonAblegen(s, f) {
  try { await lager.tonAblegen(s, f); lagerZeigen(); return true; }
  catch (e) { toast(e?.name === "QuotaExceededError" ? "Auf dem Gerät ist nicht genug Platz für die Aufnahme." : "Die Aufnahme ließ sich nicht ablegen."); return false; }
}
$("toene").onclick = () => $("tondateien").click();
$("tondateien").onchange = async () => {
  const fs = [...$("tondateien").files], offen = []; let n = 0; $("tondateien").value = ""; if (!fs.length) return; $("toene").disabled = true;
  for (const f of fs) { const s = lager.sureAus(f.name); $("lagerstand").textContent = "Aufnahme " + (n + offen.length + 1) + " von " + fs.length + " wird abgelegt …"; if (!s) offen.push(f.name); else if (await tonAblegen(s, f)) n++; else break; }
  $("toene").disabled = false; lagerZeigen();
  if (n || offen.length) toast((n === 1 ? "1 Aufnahme" : n + " Aufnahmen") + " auf dem Gerät." + (offen.length ? " Ohne Nummer der Sure im Namen: " + offen.slice(0, 2).join(", ") + (offen.length > 2 ? " und " + (offen.length - 2) + " weitere" : "") + "." : ""));
};
async function lagerZeigen() {
  const an = await lager.offline(); $("sicherung").hidden = $("toene").hidden = !lager.da; $("start").hidden = lager.da; if (lager.da) $("pinteil").before($("lager")); else $("start").after($("lager"));
  let wann = 0; try { wann = +localStorage.getItem("koran-gesichert"); } catch (e) {}
  $("lagerstand").textContent = !lager.da ? "" : (an ? "Alles ist auf diesem Gerät, du kannst offline lernen." : "Die App wird noch auf dem Gerät gespeichert. Lass sie kurz mit Internet offen.") + (lager.da && lager.toene.size ? " Aufnahmen auf dem Gerät: " + lager.toene.size + " von 114." : "") + (wann ? " Letzte Sicherung: " + new Date(wann).toLocaleDateString("de-DE") + "." : "");
  $("paket").className = lager.da ? "box" : "main"; $("paket").textContent = lager.da ? "Paket laden" : "Paket auswählen";
}
speicherStart(); await Promise.all([lager.pdf().catch(() => {}), lager.toeneLaden().catch(() => {})]); uebersicht(); weg2(); abgleich(); lagerZeigen(); umzugZeigen(); umzugAnnehmen(); lager.bereitWenn(lagerZeigen, () => !spieler.laeuft() && $("sheet").hidden, () => toast("Eine neue Fassung der App ist da.", () => location.reload(), "Neu laden"));
if (lager.da) holen().catch(() => {});

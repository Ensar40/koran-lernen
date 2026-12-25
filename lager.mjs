// Speicher auf dem Gerät: das PDF in der IndexedDB, die App selbst im Zwischenspeicher des Service Workers (sw.js).
const SHA = "5d53debf0b630d41ed1a0899820728e26abf80461400bc6ee28bd463534aa85d"; // zu diesem PDF passen verse.json und woerter.json
const ART = "koran-lernen";
export let da = false;
const fehler = s => Object.assign(new Error(s), { lesbar: s });
const db = () => new Promise((ja, nein) => { const r = indexedDB.open("koran-lernen", 1); r.onupgradeneeded = () => r.result.createObjectStore("dateien"); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
const tun = async (art, f) => { const d = await db(); try { return await new Promise((ja, nein) => { const t = d.transaction("dateien", art), r = f(t.objectStore("dateien")); t.oncomplete = () => ja(r.result); t.onerror = t.onabort = () => nein(t.error); }); } finally { d.close(); } };

// Das PDF als Uint8Array oder null. Jedes Mal eine frische Kopie, weil pdf.js sie an den Worker abgibt.
export async function pdf() { const b = await tun("readonly", s => s.get("pdf")); da = !!b; return b ? new Uint8Array(b) : null; }
export async function pdfAblegen(bytes) {
  const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(x => x.toString(16).padStart(2, "0")).join("");
  if (h !== SHA) throw fehler("Das ist eine andere PDF. Diese App passt nur zu deiner Lern-PDF.");
  await tun("readwrite", s => s.put(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "pdf")); da = true;
  navigator.storage?.persist?.().catch(() => {});
}
// Eigene Aufnahmen, je Sure eine Datei unter "ton-<Sure>". toene hält nur Verweise, damit der Tipp auf den Kopfhörer ohne Warten startet.
export const toene = new Map();
export async function toeneLaden() {
  const [k, v] = await Promise.all(["getAllKeys", "getAll"].map(f => tun("readonly", s => s[f](IDBKeyRange.bound("ton-", "ton-\uffff")))));
  k.forEach((n, i) => toene.set(+n.slice(4), v[i]));
}
export async function tonAblegen(s, file) { await tun("readwrite", st => st.put(file, "ton-" + s)); toene.set(s, await tun("readonly", st => st.get("ton-" + s))); navigator.storage?.persist?.().catch(() => {}); }
// Nummer der Sure aus dem Dateinamen: zuerst drei Ziffern (074), sonst die erste Zahl von 1 bis 114. 0 heißt: nicht erkannt.
export function sureAus(name) {
  const n = name.replace(/\.[a-z0-9]+$/i, ""), gut = z => z >= 1 && z <= 114, drei = [...n.matchAll(/(?<!\d)\d{3}(?!\d)/g)].map(m => +m[0]).filter(gut), alle = [...n.matchAll(/(?<!\d)\d{1,2}(?!\d)/g)].map(m => +m[0]).filter(gut);
  return drei[0] || alle[0] || 0;
}
// Liest ein Paket oder die reine PDF.
export async function lesen(file) {
  const b = new Uint8Array(await file.arrayBuffer());
  if (b[0] === 37 && b[1] === 80 && b[2] === 68 && b[3] === 70) return { pdf: b };
  let p; try { p = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw fehler("Das ist kein Paket von „Koran lernen“."); }
  if (p?.art !== ART) throw fehler("Das ist kein Paket von „Koran lernen“.");
  return { pdf: p.pdf ? Uint8Array.from(atob(p.pdf), c => c.charCodeAt(0)) : null, stand: p.stand && Array.isArray(p.stand.secs) ? p.stand : null };
}
// Gibt PDF und Stand als eine Datei heraus: über das Teilen-Menü, sonst als Download.
export async function sichern(stand) {
  const b = await pdf(); let s = ""; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  const name = "Koran lernen Sicherung " + new Date().toLocaleDateString("sv") + ".json", f = new File([JSON.stringify({ art: ART, v: 1, at: Date.now(), stand, pdf: btoa(s) })], name, { type: "application/json" });
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return true; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
export const offline = async () => { try { return !!(await navigator.serviceWorker?.getRegistration())?.active; } catch (e) { return false; } };
// Meldet den Service Worker an und sucht bei jedem Öffnen und Zurückkommen nach einer neuen Fassung. Ist sie gleich da, lädt die Seite einmal neu, sonst fragt melden().
export function bereitWenn(f, darf, melden) {
  const sw = navigator.serviceWorker; if (!sw) return;
  let alt = !!sw.controller, seit = Date.now(), einmal = false;
  sw.addEventListener("controllerchange", () => {
    if (!alt) { alt = true; return; }
    if (einmal) return; if (Date.now() - seit < 15000 && darf()) { einmal = true; location.reload(); } else melden();
  });
  sw.register("./sw.js", { updateViaCache: "none" }).then(r => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { seit = Date.now(); r.update().catch(() => {}); } });
    return sw.ready;
  }).then(f, () => {});
}

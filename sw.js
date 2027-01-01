// Legt die App vollständig auf dem Gerät ab. Nach jeder Änderung an einer Datei FASSUNG erhöhen, sonst bleibt die alte.
// Die großen Dateien ändern sich fast nie und bleiben beim Wechsel liegen, damit er auch mit langsamem Netz schnell geht. Ändert sich eine davon, GROSS erhöhen.
const FASSUNG = "koran-lernen-9", GROSS = "koran-gross-1";
const DATEIEN = ["./", "./index.html", "./app.mjs", "./lernlogik.mjs", "./umbruch.mjs", "./korrektur.mjs", "./lager.mjs", "./umzug.mjs", "./spieler.mjs", "./manifest.json"];
const GROSSE = ["./verse.json", "./woerter.json", "./pdf.min.mjs", "./pdf.worker.min.mjs", "./symbol-180.png", "./symbol-192.png", "./symbol-512.png"];
const frisch = u => new Request(u, { cache: "reload" });
async function einrichten() {
  const g = await caches.open(GROSS);
  await Promise.all(GROSSE.map(async u => {
    if (await g.match(u)) return;
    const alt = GROSS === "koran-gross-1" && await caches.match(u); // bis Fassung 3 lag alles zusammen
    return alt ? g.put(u, alt) : g.add(frisch(u));
  }));
  await (await caches.open(FASSUNG)).addAll(DATEIEN.map(frisch));
  return skipWaiting();
}
addEventListener("install", e => e.waitUntil(einrichten()));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("koran-") && n !== FASSUNG && n !== GROSS).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  const u = e.request.mode === "navigate" ? "./index.html" : e.request, aus = n => caches.open(n).then(c => c.match(u, { ignoreSearch: true }));
  e.respondWith(aus(FASSUNG).then(r => r || aus(GROSS)).then(r => r || fetch(e.request)));
});

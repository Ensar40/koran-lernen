// Legt die App vollständig auf dem Gerät ab. Nach jeder Änderung an einer Datei FASSUNG erhöhen, sonst bleibt die alte.
const FASSUNG = "koran-lernen-2";
const DATEIEN = ["./", "./index.html", "./app.mjs", "./lernlogik.mjs", "./umbruch.mjs", "./lager.mjs", "./spieler.mjs", "./verse.json", "./woerter.json", "./pdf.min.mjs", "./pdf.worker.min.mjs", "./manifest.json", "./symbol-180.png", "./symbol-192.png", "./symbol-512.png"];
addEventListener("install", e => e.waitUntil(caches.open(FASSUNG).then(c => c.addAll(DATEIEN.map(u => new Request(u, { cache: "reload" })))).then(() => skipWaiting())));
addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith("koran-lernen-") && n !== FASSUNG).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(FASSUNG).then(c => c.match(e.request.mode === "navigate" ? "./index.html" : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

// Spielt al-Hosari nach Warsh direkt in der Seite. Es sind dieselben Dateien wie im Podcast (Apple Podcasts, id1546238736).
// Der Tipp auf den Kopfhörer startet sofort, auch bei gesperrtem Bildschirm läuft es weiter. Liegt eine eigene Datei auf dem Gerät, spielt die, sonst kommt sie aus dem Internet.
const QUELLE = s => "https://podcasts.qurancentral.com/mahmoud-khalil-al-husary-warsh/qurancentral.com-" + String(s).padStart(3, "0") + ".mp3";
const $ = id => document.getElementById(id);
const zeit = t => { t = Math.max(0, Math.floor(t || 0)); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = String(t % 60).padStart(2, "0"); return h ? h + ":" + String(m).padStart(2, "0") + ":" + s : m + ":" + s; };
const bild = d => '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + d + "</svg>", AN = bild('<path d="M7 4l13 8-13 8z"/>'), HALT = bild('<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>');

export function spielerBauen({ name, folge, toene, ablegen }) {
  const a = new Audio(); a.preload = "none"; let sure = 0, zieht = false, url = null;
  const quelle = s => { if (url) URL.revokeObjectURL(url); url = toene.has(s) ? URL.createObjectURL(toene.get(s)) : null; return url || QUELLE(s); };
  try { a.loop = localStorage.getItem("koran-wiederholen") === "1"; } catch (e) {}
  const laeuft = () => !!sure && !a.paused && !a.error;
  // Das Lernfeld liegt ganz unten, der Spieler darüber, eine Meldung über beiden.
  const lage = () => { const feld = $("panel").offsetHeight + $("vers").offsetHeight, sp = $("spieler").offsetHeight; document.body.style.setProperty("--feld", feld + "px"); document.body.style.setProperty("--unten", feld + sp + "px"); };
  const beob = new ResizeObserver(lage); beob.observe($("panel")); beob.observe($("spieler")); beob.observe($("vers"));
  const zeigen = () => {
    $("spieler").hidden = !sure; document.body.classList.toggle("spielt", !!sure); if (!sure) return;
    $("spname").textContent = name(sure); $("span").innerHTML = laeuft() ? HALT : AN; $("span").setAttribute("aria-label", laeuft() ? "Anhalten" : "Abspielen"); $("spwdh").setAttribute("aria-pressed", a.loop);
    const d = isFinite(a.duration) ? a.duration : 0; if (!zieht) { $("sport").value = d ? a.currentTime / d * 1000 : 0; $("spjetzt").textContent = zeit(a.currentTime); } $("spholen").hidden = toene.has(sure); $("spholen").href = QUELLE(sure); $("spende").textContent = d ? zeit(d) : ""; $("sport").disabled = !d;
  };
  const fehler = an => { $("spfehler").hidden = !an; if (an) $("spfehler").querySelector("a").href = folge(sure); };
  const los = () => { fehler(false); if (a.error) { const t = a.currentTime; a.load(); if (t) a.currentTime = t; } a.play().catch(e => { if (e.name !== "AbortError") fehler(e.name !== "NotAllowedError"); zeigen(); }); };
  const springe = t => { if (isFinite(a.duration)) a.currentTime = Math.max(0, Math.min(a.duration - .1, t)); };
  function start(s) {
    if (s === sure) { if (laeuft()) a.pause(); else los(); return; }
    sure = s; a.src = quelle(s); los(); zeigen();
    if ("mediaSession" in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: name(s), artist: "Maḥmūd Ḫalīl al-Ḥuṣarī, Warš", artwork: [{ src: new URL("./symbol-512.png", location.href).href, sizes: "512x512", type: "image/png" }] });
      for (const [k, f] of [["play", los], ["pause", () => a.pause()], ["seekbackward", () => springe(a.currentTime - 10)], ["seekforward", () => springe(a.currentTime + 10)], ["seekto", e => springe(e.seekTime)]]) try { navigator.mediaSession.setActionHandler(k, f); } catch (e) {}
    }
  }
  for (const e of ["play", "pause", "timeupdate", "durationchange", "ended"]) a.addEventListener(e, zeigen);
  a.addEventListener("error", () => { if (sure) { fehler(true); zeigen(); } }); a.addEventListener("playing", () => fehler(false));
  $("span").onclick = () => laeuft() ? a.pause() : los();
  $("spzur").onclick = () => springe(a.currentTime - 10);
  $("spwdh").onclick = () => { a.loop = !a.loop; try { localStorage.setItem("koran-wiederholen", a.loop ? "1" : "0"); } catch (e) {} zeigen(); };
  $("speigen").onclick = () => $("tondatei").click();
  $("tondatei").onchange = async () => { const f = $("tondatei").files[0], s = sure; $("tondatei").value = ""; if (f && s && await ablegen(s, f) && s === sure) { a.src = quelle(s); los(); } };
  $("spzu").onclick = () => { sure = 0; a.pause(); a.removeAttribute("src"); a.load(); fehler(false); zeigen(); };
  $("sport").oninput = () => { zieht = true; $("spjetzt").textContent = zeit($("sport").value / 1000 * a.duration); };
  $("sport").onchange = () => { zieht = false; springe($("sport").value / 1000 * a.duration); };
  return { start, laeuft };
}

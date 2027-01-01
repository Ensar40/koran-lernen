// Umzug von der alten auf die neue Adresse. Beide Seiten haben denselben Code, aber getrennten Speicher.
// Alt öffnet Neu in einem neuen Tab. Der Lernstand steckt schon im Link (#umzug=…), PDF und Aufnahmen kommen per postMessage hinterher.
// Läuft vor app.mjs, damit Neu sich sofort meldet: iOS hält den alten Tab im Hintergrund bald an.
export const ALT = "https://ensar40.github.io", NEU = "https://quran-warsh.github.io";
export const alt = location.origin === ALT, NEUE_SEITE = NEU + "/", ALTE_SEITE = ALT + "/koran-lernen/#alt";
const WEG = "koran-umgezogen";
export const weg = () => { try { return localStorage.getItem(WEG) === "1"; } catch (e) { return false; } };

// Nach dem Umzug führt die alte Adresse gleich zur neuen, auch mit Sprungziel. #alt bleibt hier.
if (alt && weg() && location.hash !== "#alt") location.replace(NEUE_SEITE + location.hash);

const packen = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const auspacken = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))));

// Alt: muss im Tipp selbst laufen, sonst sperrt Safari das neue Fenster. pdf ist ein ArrayBuffer, toene [[Sure, Datei]].
export function senden(klein, pdf, toene, fertig) {
  const w = window.open(NEUE_SEITE + "#umzug=" + packen(klein)); if (!w) return false;
  let raus = false;
  addEventListener("message", e => {
    if (e.origin !== NEU || e.source !== w) return;
    if (e.data === "bereit" && !raus) { raus = true; w.postMessage({ art: "umzug", pdf, toene }, NEU); }
    if (e.data === "fertig") { try { localStorage.setItem(WEG, "1"); } catch (x) {} fertig(); }
  });
  return true;
}

// Neu: klein ist der Inhalt des Links, daten kommt später oder wird nach 20 Sekunden null.
export let ankunft = null;
const m = !alt && location.hash.match(/^#umzug=([\w-]+)$/);
if (m) {
  history.replaceState(null, "", "./"); let klein = null; try { klein = auspacken(m[1]); } catch (e) {}
  const sag = t => { try { window.opener?.postMessage(t, ALT); } catch (e) {} };
  const daten = new Promise(ja => {
    const ruf = setInterval(() => sag("bereit"), 400), ende = setTimeout(() => zu(null), 20000), zu = d => { clearInterval(ruf); clearTimeout(ende); removeEventListener("message", hoer); ja(d); };
    const hoer = e => { if (e.origin === ALT && e.source === window.opener && e.data?.art === "umzug") zu(e.data); };
    addEventListener("message", hoer); sag("bereit"); if (!window.opener) zu(null);
  });
  if (klein) ankunft = { klein, daten, fertig: () => sag("fertig") };
}

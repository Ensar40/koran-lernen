// Umbruch: ordnet die Wörter der PDF-Zeilen neu in schmalere Zeilen, ohne Oberfläche.
// Alle Maße in Zehntausendstel der PDF-Seite, wie in verse.json. woerter[Zeile]: [oben, unten, Grundlinie, dann je Wort links, rechts], von rechts nach links.
const W = 595.22, H = 842, px = pt => pt / W * 1e4, py = pt => pt / H * 1e4;
const LUECKE = px(4.6), WEIT = px(13), RAND = px(5), HOCH = py(38), GRUND = py(23.5), JE = 8;

// Wörter einer Sure in Lesereihenfolge: { z Zeile, l, r, v Vers, m ist Verszeichen }
export function woerterVon(S, woerter, passt = () => true) {
  const out = []; let v = 1;
  const zeichen = new Map(); S.v.forEach(([z, x], i) => { if (!zeichen.has(z)) zeichen.set(z, []); zeichen.get(z).push([x, i + 1]); });
  for (let z = S.a; z <= S.v.at(-1)[0]; z++) {
    const q = woerter[z], hier = zeichen.get(z) || [], ende = new Map();
    // Das Verszeichen steckt in dem Wort, dessen linke Kante am nächsten an seiner liegt.
    for (const [x, nr] of hier) { let b = 3; for (let i = 3; i < q.length; i += 2) if (Math.abs(q[i] - x) < Math.abs(q[b] - x)) b = i; ende.set(b, nr); }
    for (let i = 3; i < q.length; i += 2) { const m = ende.has(i); if (passt(z)) out.push({ z, l: q[i], r: q[i + 1], v, m }); if (m) v = ende.get(i) + 1; }
  }
  return out;
}

// suren: [[Nummer, Sure]], breite: Zeilenbreite, seite: Zeile → Seite im Mushaf. Jede Seite beginnt eine neue Zeile und ein neues Blatt. Ergibt Blätter { u Höhe, seite, teile: [{ z, l, r, x, y Grundlinie, f Maßstab }] },
// flaechen "Sure,Vers" → [[Blatt, oben, unten, links, rechts]], koepfe Sure → Fläche, orte Zeile → [[l, r, Blatt, oben, unten]].
export function umbruch(suren, woerter, breite, passt = () => true, seite = () => 0) {
  const reihen = [], innen = breite - 2 * RAND;
  for (const [s, S] of suren) {
    for (let z = S.k; z < S.a; z++) if (passt(z)) {
      const q = woerter[z], l = Math.min(...q.slice(3).filter((_, i) => i % 2 === 0)), r = Math.max(...q.slice(3).filter((_, i) => i % 2)), f = Math.min(1, innen / (r - l));
      reihen.push({ s, p: seite(z), kopf: true, teile: [{ z, l, r, x: (breite - (r - l) * f) / 2, f }] });
    }
    let reihe = [], b = 0;
    const w = t => t.r - t.l, voll = letzte => {
      if (!reihe.length) return;
      const n = reihe.length - 1, rest = innen - reihe.reduce((a, t) => a + w(t), 0), g = n ? rest / n : 0, gap = !letzte && g <= WEIT ? g : LUECKE;
      let x = breite - RAND; reihen.push({ s, p: seite(reihe[0].z), teile: reihe.map(t => { x -= w(t); const e = { ...t, x, f: 1 }; x -= gap; return e; }), gap }); reihe = []; b = 0;
    };
    for (const t of woerterVon(S, woerter, passt)) {
      if (reihe.length && seite(t.z) !== seite(reihe[0].z)) voll(true);
      if (reihe.length && b + LUECKE + w(t) > innen) {
        // Ein Verszeichen beginnt keine Zeile: das Wort davor geht mit.
        const mit = t.m && reihe.length > 1 && !reihe.at(-1).m && w(reihe.at(-1)) + LUECKE + w(t) <= innen ? reihe.pop() : null;
        voll(false); if (mit) { reihe.push(mit); b = w(mit); }
      }
      b += (reihe.length ? LUECKE : 0) + w(t); reihe.push(t);
    }
    voll(true);
  }
  const blaetter = [], flaechen = new Map(), koepfe = new Map(), orte = new Map();
  let zahl = 0;
  reihen.forEach(R => {
    if (zahl === JE || R.p !== blaetter.at(-1)?.seite) { blaetter.push({ u: 0, seite: R.p, teile: [] }); zahl = 0; }
    zahl++;
    const k = blaetter.length, B = blaetter.at(-1), o = B.u, u = o + HOCH; B.u = u;
    for (const t of R.teile) {
      B.teile.push({ z: t.z, l: t.l, r: t.r, x: t.x, y: o + GRUND, f: t.f });
      if (!orte.has(t.z)) orte.set(t.z, []); orte.get(t.z).push([t.l, t.r, k, o, u]);
    }
    if (R.kopf) { if (!koepfe.has(R.s)) koepfe.set(R.s, [k, o, u, 0, breite]); return; }
    for (let a = 0; a < R.teile.length;) {
      let e = a; while (e + 1 < R.teile.length && R.teile[e + 1].v === R.teile[a].v) e++;
      const key = R.s + "," + R.teile[a].v, h = Math.min(R.gap, LUECKE) / 2, A = R.teile[a], E = R.teile[e];
      if (!flaechen.has(key)) flaechen.set(key, []);
      flaechen.get(key).push([k, o, u, E.x - h, A.x + A.r - A.l + h]); a = e + 1;
    }
  });
  return { blaetter, flaechen, koepfe, orte };
}

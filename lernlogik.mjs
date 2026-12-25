// Lernablauf, ohne Oberfläche. Verse sind laufende Nummern ab 0 in der Lernreihenfolge.
// Vers 1 allein, Vers 2 allein, beide zusammen, Abfrage. Danach je ein Vers allein, zusammen mit den vorigen, Abfrage.
export const MAL = 10;    // so oft wird gelesen
export const KETTE = 5;   // so viele Verse werden höchstens zusammen gelesen

// start: erster Vers des Abschnitts, vers: der neue Vers, teil: "allein" | "zusammen" | "abfrage", n: schon gelesen
export const neu = (vers = 0) => ({ start: vers, vers, teil: "allein", n: 0 });

// Alles vor Vers v ist schon gekonnt, es geht mit v allein weiter. null heißt: alles gelernt.
export const ab = (v, laenge) => v >= laenge ? null : neu(v);

// Verse, die gerade dran sind: [erster, letzter]
export const bereich = z => z.teil === "allein" ? [z.vers, z.vers] : [Math.max(z.start, z.vers - KETTE + 1), z.vers];

// ende[v]: letzter Vers der Sure, zu der v gehört. Über das Ende einer Sure hinaus wird nicht verkettet.
export function gelesen(z, ende) {
  if (z.teil === "abfrage") return z;
  if (z.n + 1 < MAL) return { ...z, n: z.n + 1 };
  if (z.teil === "zusammen") return { ...z, teil: "abfrage", n: 0 };
  if (z.vers > z.start) return { ...z, teil: "zusammen", n: 0 };
  return z.vers < ende[z.vers] ? { ...z, vers: z.vers + 1, n: 0 } : { ...z, teil: "abfrage", n: 0 };
}

// Nach der Abfrage: gekonnt geht weiter, sonst noch einmal lesen. null heißt: alles gelernt.
export function abgefragt(z, gekonnt, ende) {
  if (z.teil !== "abfrage") return z;
  if (!gekonnt) return { ...z, teil: z.vers > z.start ? "zusammen" : "allein", n: 0 };
  const v = z.vers + 1;
  if (v >= ende.length) return null;
  return v > ende[z.vers] ? neu(v) : { ...z, vers: v, teil: "allein", n: 0 };
}

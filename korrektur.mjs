// Berichtigt beim Öffnen 27 Vokalzeichen und 8 Farben in der PDF. Die gespeicherte Datei bleibt, wie sie ist.
// Geprüft gegen den Warsh-Text des King-Fahd-Komplexes, Liste in textpruefung/. Gilt nur für genau diese PDF (SHA in lager.mjs).
// Je Seite: [Objekt, Anfang und Länge des gepackten Inhalts, [[Stelle im entpackten Inhalt, wegfallende Zeichen, neuer Text], ...]]
const STELLEN = [
[42,176521,3583,[[11898,5,"/F6 1 Tf (\\022)Tj /F9 1 Tf (R)Tj"]]],
[231,438648,3691,[[10072,5,"(\\006)Tj"]]],
[279,502954,4014,[[25628,6,"(#)Tj /F6 1 Tf (\\005)Tj /F9 1 Tf (\\007)Tj"]]],
[345,592657,3683,[[5410,5,"/F6 1 Tf (\\002)Tj /F7 1 Tf (\\011)Tj"]]],
[429,713949,3715,[[22914,5,"/F8 1 Tf (\\006)Tj /F7 1 Tf (\\034)Tj"]]],
[459,755829,4165,[[15928,5,"/F6 1 Tf (\\002)Tj /F7 1 Tf (\\011)Tj"]]],
[537,865065,3546,[[15932,5,""]]],
[864,1321959,3794,[[2975,5,"(\\015)Tj"]]],
[885,1352186,3741,[[4235,5,"/F6 1 Tf (\\003)Tj /F7 1 Tf (\\014)Tj"]]],
[897,1370001,3986,[[12925,5,"(\\015)Tj"]]],
[927,1414269,3973,[[2907,5,"(\\015)Tj"]]],
[960,1462781,4248,[[21455,5,"(\\025)Tj"]]],
[972,1480255,3402,[[3758,5,"(\\015)Tj"]]],
[1068,1614536,3800,[[16139,5,"0 1 0 rg (\u0016)Tj 0 g"],[16157,5,"0 1 0 rg (\u0015)Tj 0 g"]]],
[1086,1639062,3782,[[14807,5,"0 1 0 rg (\u0003)Tj 0 g"],[14825,8,"0 1 0 rg (\\015)Tj 0 g"]]],
[1110,1673398,3986,[[19714,6,"/F6 1 Tf (\\026)Tj /F7 1 Tf (\\\\)Tj"]]],
[1140,1717876,3547,[[14313,8,"(\\004)Tj"]]],
[1203,1805015,3452,[[15166,12,"/F6 1 Tf (\\037)Tj /F8 1 Tf"]]],
[1206,1808969,3872,[[21077,5,"0 1 0 rg (3)Tj 0 g"],[21095,5,"0 1 0 rg (\u0002)Tj 0 g"]]],
[1293,1931792,3755,[[25495,5,"0 1 0 rg (\u0016)Tj 0 g"],[25513,5,"0 1 0 rg (\u0015)Tj 0 g"]]],
[1317,1966438,3611,[[2142,5,"0 1 0 rg (\u001e)Tj 0 g"],[2160,8,"0 1 0 rg (\\015)Tj 0 g"]]],
[1368,2040619,4110,[[4817,6,"/F6 1 Tf (#)Tj /F8 1 Tf"]]],
[1464,2175971,3505,[[6740,5,"(\\025)Tj"]]],
[1476,2193102,3861,[[1131,6,"/F6 1 Tf (\\036)Tj /F8 1 Tf"]]],
[1488,2210166,4003,[[18491,5,"(\\025)Tj"]]],
[1491,2214671,3205,[[15446,5,"(\\025)Tj"]]],
[1527,2268490,3636,[[17705,5,"/F6 1 Tf (\\002)Tj /F7 1 Tf (\\011)Tj"]]],
[1605,2380808,3852,[[11329,5,"(\\025)Tj"]]],
[1611,2389320,3950,[[7221,5,"(\\025)Tj"]]],
[1620,2402533,3681,[[13993,5,""]]],
[1704,2526025,4148,[[8071,5,"0 1 0 rg (\u0016)Tj 0 g"],[8089,5,"0 1 0 rg (\u0015)Tj 0 g"]]],
[1719,2548250,3787,[[21544,5,"0 1 0 rg (\u001c)Tj 0 g"],[21562,8,"0 1 0 rg (\\015)Tj 0 g"]]],
[1728,2561912,3886,[[6812,5,"(<)Tj"]]],
[1752,2597670,4367,[[6747,5,"(\\012)Tj"]]],
[1773,2627984,3632,[[253,5,"0 1 0 rg (\u001e)Tj 0 g"],[271,8,"0 1 0 rg (\\015)Tj 0 g"]]]
];
const GROESSE = 3100237, XREF = 3084009;
const bytes = s => Uint8Array.from(s, c => c.charCodeAt(0));
const auspacken = async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer());

// Hängt die berichtigten Seiteninhalte nach den Regeln der PDF hinten an, der Anfang bleibt Byte für Byte gleich.
export async function berichtigt(pdf) {
  if (pdf.length !== GROESSE) return pdf;
  const neu = await Promise.all(STELLEN.map(async ([nr, ab, n, e]) => {
    const alt = await auspacken(pdf.subarray(ab, ab + n)), teile = []; let i = 0;
    for (const [s, weg, text] of e) { teile.push(alt.subarray(i, s), bytes(text)); i = s + weg; }
    teile.push(alt.subarray(i)); const l = teile.reduce((a, t) => a + t.length, 0);
    return [nr, [bytes(`\n${nr} 0 obj\n<< /Length ${l} >>\nstream\n`), ...teile, bytes("\nendstream\nendobj\n")]];
  }));
  const teile = [pdf]; let ort = pdf.length, xref = "xref\n";
  for (const [nr, t] of neu) { xref += `${nr} 1\n${String(ort + 1).padStart(10, "0")} 00000 n \n`; for (const x of t) { teile.push(x); ort += x.length; } }
  teile.push(bytes(xref + `trailer\n<< /Root 1899 0 R /Size 1956 /Prev ${XREF} /Info 1951 0 R >>\nstartxref\n${ort}\n%%EOF\n`));
  const aus = new Uint8Array(teile.reduce((a, t) => a + t.length, 0)); let o = 0; for (const t of teile) { aus.set(t, o); o += t.length; }
  return aus;
}

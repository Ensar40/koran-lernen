# Quran Warsh

Eine kleine Web-App zum Auswendiglernen, die nach dem ersten Öffnen ohne Internet läuft. Sie liegt auf quran-warsh.github.io. Die frühere Adresse (Ensar40/koran-lernen) hat denselben Code und leitet nach dem Umzug der Daten hierher.

Hier liegt nur der Programmcode. Die PDF und der Lernstand werden in der App aus einer eigenen Datei geladen und bleiben auf dem Gerät.

Nach jeder Änderung an einer Datei `FASSUNG` in `sw.js` erhöhen, sonst zeigen Geräte weiter die alte Fassung.

`pdf.min.mjs` und `pdf.worker.min.mjs` stammen aus [PDF.js](https://github.com/mozilla/pdf.js), Apache-Lizenz 2.0.

Ändert sich eine der großen Dateien (`verse.json`, `woerter.json`, PDF.js, Symbole), zusätzlich `GROSS` in `sw.js` erhöhen. Solange die frühere Adresse noch genutzt wird, jede Änderung in beide Repos hochladen.

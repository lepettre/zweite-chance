# Arbeitsregeln für dieses Repository

- **Nichts verschwindet ohne ausdrückliche, doppelte Bestätigung des Nutzers.** Das gilt für Daten, Angebote,
  Verlauf, Protokolle, Merklisten-Regeln, Dateien, Branches und Releases. Keine automatische Aufbewahrungsfrist,
  kein stilles Überschreiben, kein Löschen "zum Aufräumen". Entfernen nur mit zwei getrennten Bestätigungen,
  vorher prüfen, dass alles andernorts erhalten ist; wo möglich bleibt ein früherer Stand wiederherstellbar.
- Datenerhalt und Zuverlässigkeit gehen vor Geschwindigkeit; trotzdem schlank und schnell bauen.
- Öffentlich so wenig wie möglich: veröffentlichte Daten sind verschlüsselt, README bleibt neutral.
- Antworten an den Nutzer immer maximal kurz; auf einzelne Fragen höchstens drei Sätze.
- Filter und Auswahlen immer direkt anklickbar, nie erst aufklappen und dann klicken; Listen und Tabellen kompakt halten (nicht endlos lang oder breit).
- Vor jeder Änderung erst fragen, möglichst als anklickbare Auswahl (Multiple Choice); erst nach Antwort ändern.
- Jede Änderung: Versionsnummer (APP_VERSION in docs/app.js) erhöhen, Changelog und bei neuen Daten den Datenstandard im verschlüsselten Handbuch ergänzen (python -m tracker.docsec seal; Ergänzungen ohne Passwort als handbuch/Changelog+<Version>.md, neueste stehen oben).
- Für alle Auswertungen: erst erfassen und prüfen, dann auswerten. Gleiche Produkte nie doppelt zählen und nur Gleiches mit Gleichem vergleichen; nichts erfinden, jede Zahl vorher prüfen.
- Begriffe einheitlich: Artikelnummer = eine Nummer bei IKEA (jede Farbe/Größe, jedes Set eigene); Produkt = alle Farben/Größen derselben Sache zusammen; Produktseite = IKEA-Seite je Artikelnummer, Quelle der Details. Abgerufene Details immer als „Produktseiten“ zählen, nie als Produkte.

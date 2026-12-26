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

## Darstellung und Inhalt

- Jede Übersicht hat dieselben Bausteine: Liste und Kacheln, Sortierung, Kategorien, Technik, Herz; jede Auswahl zeigt vorher ihre Trefferzahl.
- „Nicht in Deutschland“ nur, wenn es wirklich stimmt: andere Stecker, Netzspannung oder Ausführungen zählen nie dazu.
- Ganz neue Produkte sind wichtiger als neue Farben oder Größen; besonders wichtig ist neue Technik (USB, Licht, Matter, Bluetooth).
- Gibt es etwas in Deutschland, führt der Link zuerst dorthin. Auf Artikelseiten zuerst alle Details, dann das Umfeld.
- Die Seite springt nie, klappt nichts von selbst zu und lädt beim Tippen nicht neu.
- Nie nur Punkte: immer mit Name und Details, anklickbar. Einklappen allein ist keine Lösung für Überladung.
- Keine Lücken, kein sinnloser Weißraum, keine doppelten Striche oder Angaben, keine unverständlichen Sätze, keine Emoji. Uhrzeiten mit „Uhr“.
- Name und Wirkung stimmen überein: Wo etwas gesucht oder gemeldet wird, steht dabei, wonach.
- Alles Bestellte erst fertig machen, dann Neues.

## Ablauf für Neubau und Änderungen

Der Neubau (docs/neubau.html, docs/n/) entsteht Seite für Seite neben der bisherigen App, mit denselben Daten. Reihenfolge: Fundgrube, Merkliste, Sortiment, Start, Analyse.

1. Funktionen der alten Seite und die Wünsche dazu auflisten (Handbuch „Umbau“); nichts davon darf fehlen.
2. Vorlage mit echten Daten zeigen, am Handy ausprobierbar.
3. Feedback wörtlich im Handbuch „Feedback“ festhalten und prüfen, ob derselbe Fall auch auf anderen Seiten vorkommt; immer die ganze Fehlerart beheben, nie nur den gemeldeten Fall.
4. Fest prüfen: tests/neubau_check.js, tests/ui_check.js und alle übrigen Tests. Mit Befund wird nicht veröffentlicht. Eine neue Prüfung muss den bekannten Fehler nachweislich finden.
5. Erst nach ausdrücklichem Ja ersetzt die neue Seite die alte; der alte Stand bleibt wiederherstellbar.

- Neue Seiten benutzen nur die Bausteine aus docs/n/bausteine.js und die Größen aus docs/n/stil.css; Daten kommen nur aus docs/n/daten.js.
- Entwurf 1 und 2 sind eingefroren: nicht weiterentwickeln, nicht löschen.

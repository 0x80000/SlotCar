# SlotClub 1.1 – Mobile Edition

Ein Slotcar-Rennspiel im 3D-Kinderzimmer für ein bis vier Personen am selben Gerät. Baut eure eigene Bahn, legt Hindernisse aus und wählt in der Garage euren Lieblingswagen.

**[Im Browser spielen](https://0x80000.github.io/SlotCar/)** · [Spiel für unterwegs herunterladen](https://github.com/0x80000/SlotCar/raw/refs/heads/main/SlotClub.html)

Zum Spielen ist kein Konto erforderlich. Strecken und Einstellungen bleiben im jeweiligen Browser. Das Spiel hat keinen Online-Mehrspielermodus. Beim Aufruf der Website erfasst GitHub die IP-Adresse für Sicherheitszwecke. [Hinweise zu GitHub Pages](https://docs.github.com/de/pages/getting-started-with-github-pages/what-is-github-pages#data-collection)

## Offline spielen

[SlotClub.html](./SlotClub.html) per Doppelklick in einem Browser mit WebGL 2 öffnen. Alle Modelle, Schriftarten und Klänge sind enthalten. Das Spiel läuft offline.

## Ein Rennen starten

Oben mit den Pfeilen durch die vier Vorlagen und eure eigenen Strecken blättern. Ein Klick auf den Streckennamen öffnet die Liste. Unten wählt ihr die Anzahl der Menschen am selben Gerät, die Schwierigkeit und die Rundenzahl. Der Computer übernimmt alle freien Spuren.

## Auf dem Smartphone spielen

Gas, Bremse und Turbo sind als große Touchflächen ausgeführt. Haltet Gas gedrückt und betätigt Turbo mit einem zweiten Finger. Hoch- und Querformat werden unterstützt; für mehr Überblick über die Strecke empfiehlt sich das Querformat. Tastatur und Gamepad bleiben wie bisher nutzbar.

## Zwei Spieler an einem Stadia-Controller

Wählt **2 Spieler**. Verbindet den Controller und drückt eine Taste. Öffnet oben **?**, um beide Trigger zu testen. Drückt L2 und R2 einzeln und zusammen. Beide Balken sollten sich unabhängig von 0 bis 100 % bewegen. Falls die Zuordnung abweicht, beide Trigger loslassen, bei der gewünschten Zeile **Anlernen** wählen und den zugehörigen Trigger ganz durchdrücken. **Standardbelegung** setzt die Zuordnung zurück.

| Wagen | Controller | Gas und Bremse | Turbo | Tastatur Gas / Bremse / Turbo |
|---|---|---|---|---|
| 1 · Rot | 1 | L2 | L1 | W / S / E |
| 2 · Blau | 1 | R2 | R1 | R / F / T |
| 3 · Gelb | 2 | L2 | L1 | I / K / O |
| 4 · Grün | 2 | R2 | R1 | ↑ / ↓ / ← |

**Turbo** auf der Geraden oder im Looping bei Vollgas zusätzlich gedrückt halten. Der blaue Balken an der Turbo-Taste zeigt den Vorrat für bis zu 1,2 Sekunden Schub bei bis zu 40 % höherem Spitzentempo. Der Turbo pausiert in Kurven und in der Luft. Lasst die Turbo-Taste los, um den Vorrat in vier Sekunden wieder vollständig aufzuladen. Unter **?** könnt ihr auch L1 und R1 einzeln testen und anlernen.

Je weiter ihr euren Trigger drückt, desto höher ist die Zielgeschwindigkeit. Beim Nachlassen bremst der Wagen, beim vollständigen Loslassen bis zum Stillstand. Alternativ könnt ihr per Tastatur oder über die Pedale auf dem Bildschirm fahren. Mit Tastatur genügt für die Kurven ein kurzes Loslassen der Gastaste. Die separate Bremstaste hat Vorrang.

- **Gelb** signalisiert die nächste Kurve. Nehmt den Druck auf etwa zwei Drittel zurück. Bei **Grün** wieder beschleunigen, dann gibt es am Ausgang einen kurzen Schub.
- Wer mit Vollgas durch die Kurve fährt, rutscht und verliert Tempo. Auf allen drei Stufen bleibt das Auto auf der Schiene. Auf **Schwer** ist das Spitzentempo höher und der Zeitverlust bei Fehlern größer.
- Fahrt **Loopings** mit Schwung und haltet bergauf das Gas. Bei zu wenig Schwung hilft die Führung über den höchsten Punkt. Bei **Schanzen** bestimmt das Tempo am Absprung die Flughöhe.
- **Esc** oder **P** öffnet die Pause. Das Rennen endet, wenn alle Menschen im Ziel sind oder 20 Sekunden nach der ersten Zielankunft. Bei gleicher Hundertstelsekunde teilt ihr euch die Platzierung.

## Garage und Licht

In der **Garage** wählt ihr für jede Spur GT Sprint, Rallye, Formel oder Pickup. Bestätigt die Auswahl mit **Übernehmen**. Alle Modelle haben dieselben Fahrwerte. Mit dem Mond- oder Sonnensymbol wechselt ihr zwischen Tag und Nacht, auch im Rennen. Im Baukasten gibt es dafür die Taste **Tag** bzw. **Nacht**.

## Mit Standardteilen bauen

1. Über **Strecke bauen** öffnet ihr den Baukasten. Für die erste Runde fehlt nur eine Gerade in der Lücke vorne. **Neu** leert das Baufeld und **Vorlage** legt eine vollständige Strecke mit Looping und Schanze aus.
2. Wählt oben die Zimmergröße mit **7 × 4**, **9 × 6** oder **11 × 8** Feldern. Beim Vergrößern bleiben vorhandene Schienen an ihrem Platz. Räumt zum Verkleinern die äußeren Felder frei.
3. Zieht Teile aus der Leiste unten auf den Boden. Gelbe Punkte zeigen offene Enden, grüne zeigen Verbindungen. Kurven drehen sich beim Einrasten passend zu benachbarten Schienen.
4. Zum Verschieben das Teil erneut ziehen. Ein ausgewähltes Teil mit **R**, Rechtsklick oder **Drehen** ausrichten. **Entf** entfernt es, **Strg+Z** macht den letzten Schritt rückgängig.
5. Die Schanze braucht zwei Felder, der Looping drei und die weite Kurve ein Quadrat aus vier Feldern. Lasst mindestens eine Gerade für den Start und verbindet alle Teile zu einer Runde.
6. Zieht Spielzeug an die gewünschte Stelle, auch direkt auf die Schiene. Gebt einen Namen ein und wählt **Speichern**. Zimmergröße und Spielzeugpositionen werden mit der Bahn gespeichert. Zum Bearbeiten die eigene Bahn auswählen und **Strecke bauen** öffnen.

## Spielzeug und Hindernisse

Greift im Hauptmenü oder im Rennen mit der linken Maustaste ein Spielzeug und lasst es im Schwung los. Mit langsamen Bewegungen lässt es sich absetzen. Der Ball hüpft, die Waggons lassen sich einzeln greifen. Trifft ein Auto ein Hindernis, stößt es das Spielzeug weg und verliert kurz Tempo. Der Rückpfeil oben und jeder Rennstart stellen die gespeicherte Anordnung wieder her.

## Freiform und bisherige Strecken

1. Wählt die bisherige Strecke im Hauptmenü und öffnet **Strecke bauen → Freiform**. Vorlagen speichert ihr automatisch als eigene Kopie. **Neu** öffnet einen leeren Plan.
2. Setzt die Punkte in Fahrtrichtung. Klickt zum Schließen der Runde wieder auf Punkt 1. Für einen ersten Versuch eignen sich vier Punkte in einem breiten Rechteck. Lasst oben und unten etwas Platz für den Looping.
3. Zieht nummerierte Punkte zum Verschieben. Ein **+** auf der Fahrbahn fügt einen Punkt ein. **Punkt entfernen** und **Zurück** helfen beim Korrigieren.
4. Wählt **Looping** und klickt auf **+** an einer langen Geraden. Das **−** entfernt den Looping wieder. Lasst eine kurze Gerade für die Startlinie frei.
5. Gebt der Strecke einen Namen und wählt **Speichern**. Sobald sie fahrbereit ist, könnt ihr direkt darauf starten.

Eigene Strecken und Einstellungen liegen im lokalen Speicher des Browsers. Für denselben Spielstand die Datei am selben Ort und im selben Browserprofil öffnen. Ein privates Fenster oder das Löschen der Browserdaten kann den Spielstand entfernen.

## Lizenz

SlotClub 1.1 (Mobile Edition) wird, soweit eigene Rechte bestehen, unter der [PolyForm Noncommercial License 1.0.0](./LICENSE) angeboten. Nichtkommerzielle Nutzung, Weiterentwicklung und Weitergabe sind nach deren Bedingungen möglich. Für kommerzielle Nutzung der neu lizenzierten Bestandteile ist eine gesonderte Erlaubnis erforderlich; Anfragen über das GitHub-Repository.

Die bereits veröffentlichte Version 1.0 bleibt unter [MIT](./LICENSE-MIT-1.0.0) verfügbar: [historischer Quellstand](https://github.com/0x80000/SlotCar/tree/56a439b2470f0a5595b1bc74bcbd57463a4ad6f1). Bereits erteilte MIT-Rechte bleiben unberührt. Die mitgelieferten Bibliotheken und Schriftarten behalten ihre jeweiligen Lizenzen; ihre Lizenztexte werden beim Build in die HTML-Datei eingebettet.

## Entwicklung

Zum Spielen genügt die fertige HTML-Datei. Der Build erstellt die identischen Dateien `SlotClub.html` und `docs/index.html`. GitHub Pages veröffentlicht den Inhalt des Branches `gh-pages`. Für ein Update die getestete `docs/index.html` als `index.html` im Stammverzeichnis von `gh-pages` einchecken und `.nojekyll` beibehalten. Änderungen an `main` allein ändern die laufende Website nicht.

Um den Quellcode zu bearbeiten, im Projektordner mit Node.js und npm die folgenden Befehle ausführen.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
```

`npm.cmd start` erstellt die HTML-Datei und startet einen lokalen Server auf [127.0.0.1:5173](http://127.0.0.1:5173). Nach Quellcodeänderungen erneut bauen und die Seite aktualisieren. Die Browserprüfungen verwenden eine lokal installierte Chrome-Version und ein separates Testprofil.

```powershell
node tests/play.mjs
node tests/parts.mjs
node tests/features.mjs
node tests/turbo.mjs
node tests/preview.mjs --layouts
```

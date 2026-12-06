# tools

Kleine Browser-Tools und Experimente. Jedes Tool liegt in einem eigenen Ordner und läuft direkt im Browser, ohne Build-Schritt.

| Tool | Beschreibung |
| --- | --- |
| [Chess](chess/) | Schach-Sammlung mit Schachuhr, Fischerrandom-Startstellung und Hand-und-Brain-Schach mit Stockfish als „Brain“ (Varianten Klassisch, Atomic und Dreischach). |
| [Bridge](bridge/) | Bridge im Browser mit ausgeglichenen Austeilungen: Die Boards werden mit dem Double-Dummy-Solver (DDS) in einem Web Worker geprüft. |
| [Palabras](palabras/) | Spanisch-Vokabeltrainer. |
| [Deck Reader](deck-reader/) | Schlanker Live-Scanner für am Rand markierte Kartendecks: öffnet direkt die Kamera mit Licht und kopiert die erkannte Reihenfolge in die Zwischenablage. Als App installierbar, läuft offline. |

## Lokal starten

Die Tools laden Dateien nach (z. B. die Stockfish-Engine als Web Worker), darum über einen lokalen Webserver öffnen statt per Doppelklick:

```sh
python3 -m http.server
```

Dann `http://localhost:8000/` im Browser öffnen.

## Hinweise

- **Chess** (Hand und Brain, `chess/hand-and-brain/`) enthält Stockfish 19 (über [stockfish.js](https://github.com/nmrugg/stockfish.js)) und den Multi-Variant-Stockfish (über [niklasf/stockfish.js](https://github.com/niklasf/stockfish.js)), beide unter GPLv3, siehe `Stockfish-GPL-Copying.txt`. Regeln: chessops.
- **Palabras**: Die Audiodatei `audio.js` aus dem ursprünglichen Artefakt fehlt hier, weil sie zu groß zum Übertragen war. Ohne sie liest der Browser die Wörter mit seiner eingebauten Sprachausgabe vor.

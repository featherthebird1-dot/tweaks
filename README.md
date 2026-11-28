# Nexus Tweaks

Eine Windows-App für transparente Keyboard- und Controller-Diagnose. Die Dateien im Repository sind der Quellcode; die fertige Windows-Version wird als `Nexus Tweaks.exe` über die **Releases**-Seite bereitgestellt.

## Entwicklung im Browser

```bash
cd inputtune
npm start
```

Dieser Abschnitt ist nur für Entwickler: Danach `http://127.0.0.1:4173` im Browser öffnen. Zum normalen Nutzen ist die Windows-EXE gedacht.

## Windows-App

Die portable Windows-Version wird über **Releases** geladen. Nach dem Entpacken `Nexus Tweaks.exe` starten; der restliche Ordner muss daneben bleiben, da er die App-Dateien enthält.

## Enthalten

- Keyboard-Events der geöffneten App, gedrückte Tasten und Event-Abstände
- Controller-Erkennung über die Gamepad-API, Sticks, Tasten und 4-Sekunden-Driftmessung
- Kalibrierter Input-Filter für die Nexus-Tweaks-Ansicht: Zentrumskorrektur, radiale Deadzone und Neuskalierung
- Lokale Profile mit `localStorage`
- Exportierbare, rückgängig zu machende Einstellungsanleitungen für Minecraft Java und Fortnite
- Optionaler Windows-Button für Game Mode, deaktivierte Hintergrundaufzeichnung und den Energiesparplan „Höchstleistung“
- Windows-Zuweisung einer Spiel-EXE zur Höchstleistungs-GPU auf Dual-GPU-Systemen
- NVIDIA- und AMD-Treiberhinweise mit offiziellen Herstellerquellen
- Ein durchsuchbarer Katalog mit 100 prüfbaren Low-Latency-, FPS- und Stabilitäts-Einstellungen
- Erklärung der Messgrenzen und keine System-, Registry- oder Firmware-Änderungen

Die Event-Abstände sind keine End-to-End-Latenz und keine USB-Pollingrate. Das MVP nimmt keine globalen Tastatureingaben auf und überträgt keine Daten.

Der Controller-Filter wirkt im Nexus-Tweaks-Tester. Die FPS-Profile verändern keine Windows- oder Spiel-Dateien automatisch; sie erzeugen eine Anleitung für die jeweiligen Spielmenüs, damit jede Änderung sichtbar und einfach rückgängig zu machen ist.

## Windows-Tweaks

Wenn Nexus Tweaks lokal unter Windows mit `npm start` läuft, kann der Button unter **FPS-Tweaks** drei Einstellungen anwenden: Game Mode aktivieren, Game-DVR-Hintergrundaufzeichnung abschalten und den Energiesparplan auf „Höchstleistung“ setzen. Vorherige Werte werden unter `%TEMP%` gesichert. **Wiederherstellen** setzt sie zurück. Unter anderen Betriebssystemen bleibt der Button deaktiviert.

Die Seite bietet außerdem pro Spiel die Zuweisung zur Höchstleistungs-GPU (nützlich auf Dual-GPU-Laptops) mit Sicherung und Rücksetzung. NVIDIA- und AMD-Treiberprofile werden mit Herstellerhinweisen erklärt, da die Treiber selbst verwaltet werden.

## Low Latency statt „Zero Input Delay"

„Zero Input Delay“ ist physikalisch nicht erreichbar: Gerät, USB, Spiel-Engine, GPU, Monitor und Netzwerk brauchen immer Zeit. Nexus Tweaks zeigt deshalb konkrete Einstellungen, die je nach Setup Eingabe-, Render-, Anzeige- oder Netzwerkwartezeit verringern können. Die 100 Katalogpunkte werden nicht blind automatisch gesetzt; sie enthalten jeweils den Nutzen und mögliche Nachteile, damit sie gezielt getestet und zurückgestellt werden können.

## Direkte Windows-Optimierung

In der Windows-App wird die Hardware lokal gescannt. Daraus leitet Nexus Tweaks einfache Empfehlungen ab. Game Mode, Hintergrundaufzeichnung, Höchstleistungs-Energiesparplan und Mausbeschleunigung sind einzeln auswählbar, werden nach Bestätigung direkt gesetzt und können über **Wiederherstellen** zurückgesetzt werden.

Zusätzlich stehen drei immer verfügbare Presets bereit: **Gaming Balanced**, **Low Latency** und **Minimal**. Ein Klick zeigt vor der Änderung die genaue Auswahl und wendet sie erst nach Bestätigung an.

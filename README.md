# Nexus Tweaks

Eine lokale Browser-App für transparente Keyboard- und Controller-Diagnose.

## Start

```bash
cd inputtune
npm start
```

Danach `http://127.0.0.1:4173` im Browser öffnen. Die App benötigt keine Installation und keine externen Pakete. Die Gamepad-API funktioniert über `localhost` in vielen Browsern zuverlässiger als beim direkten Öffnen von `index.html`.

## Als App installieren

Nexus Tweaks ist als installierbare Web-App umgesetzt. In Chrome oder Edge die lokale Adresse öffnen und den Button **App installieren** wählen (oder das Installationssymbol in der Adressleiste). Danach startet Nexus Tweaks in einem eigenen Fenster und bleibt mit den bereits geladenen Ansichten auch offline verfügbar.

## Windows-EXE

Die portable Windows-Version befindet sich nach dem Build im Ordner `release/Nexus Tweaks-win32-x64/`. Die Datei `Nexus Tweaks.exe` direkt starten; der restliche Ordner muss daneben bleiben, da er die App-Dateien enthält.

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

const state = { pressed: new Set(), events: [], intervals: [], repeats: 0, lastEventAt: null, deadzone: Number(localStorage.getItem('inputtune-deadzone') || 8), filterEnabled: localStorage.getItem('inputtune-filter-enabled') !== 'false', centers: JSON.parse(localStorage.getItem('inputtune-centers') || '{"left":[0,0],"right":[0,0]}'), profiles: JSON.parse(localStorage.getItem('inputtune-profiles') || '[]'), gamepadIndex: null, calibration: null };
const $ = (id) => document.getElementById(id);
let installPrompt = null;
window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); installPrompt = event; $('install-app').hidden = false; });
window.addEventListener('appinstalled', () => { installPrompt = null; $('install-app').hidden = true; });
$('install-app').addEventListener('click', async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('install-app').hidden = true; });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./service-worker.js').catch(() => {}));
const format = (v, d = 2) => Number(v).toFixed(d);
const median = (arr) => { if (!arr.length) return null; const v = [...arr].sort((a,b)=>a-b), m = Math.floor(v.length/2); return v.length % 2 ? v[m] : (v[m-1]+v[m])/2; };
const stddev = (arr) => { if (arr.length < 2) return null; const avg = arr.reduce((a,b)=>a+b,0)/arr.length; return Math.sqrt(arr.reduce((a,b)=>a+(b-avg)**2,0)/(arr.length-1)); };
const labelKey = (event) => event.code.replace(/^Key/, '').replace(/^Digit/, '').replace('Space','Leertaste').replace('Arrow','Pfeil ');

function setView(view) { document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `${view}-view`)); document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.view === view)); const title = { overview:'Deine Eingaben im Blick', keyboard:'Keyboard Diagnostics', controller:'Controller Diagnostics', fps:'FPS-Tweaks', profiles:'Lokale Profile' }; $('page-title').textContent = title[view]; if (view === 'fps' && !$('hardware-summary').dataset.scanned) scanHardware(); }
document.querySelectorAll('[data-view],[data-go]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view || button.dataset.go)));

function renderKeyboard() { const last = state.events[0]; $('last-key').textContent = last ? last.key : '—'; $('key-display').innerHTML = last ? `<span class="keycap">${last.key}</span>` : '<span>Warte auf Eingabe</span>'; $('pressed-keys').innerHTML = state.pressed.size ? [...state.pressed].map(k=>`<span class="key-chip">${k}</span>`).join('') : '<span class="empty">Keine Taste gehalten</span>';
  const med = median(state.intervals), spread = stddev(state.intervals); $('median-interval').textContent = med === null ? '—' : format(med,1); $('interval-spread').textContent = spread === null ? '—' : `± ${format(spread,1)} ms`; $('event-sample').textContent = `${state.events.length} Events`; $('repeat-count').textContent = state.repeats; $('event-count-badge').textContent = state.events.length; $('live-events').textContent = state.events.length; $('interval-summary').textContent = med === null ? '—' : `${format(med,1)} ms`; $('keyboard-summary').textContent = state.events.length ? `${state.events.length} Events erfasst` : 'Bereit zum Test'; $('keyboard-sub').textContent = state.events.length ? `${state.pressed.size} Taste(n) gedrückt` : 'Noch keine Eingaben';
  $('event-list').innerHTML = state.events.length ? state.events.slice(0,15).map(e=>`<div class="event-row"><time>${e.time}</time><strong>${e.key}</strong><span>${e.type}</span></div>`).join('') : '<p class="empty-state">Noch keine Events. Drücke eine Taste, um den Test zu starten.</p>';
}
function addEvent(event, type) { if (event.target.matches('input')) return; const now = performance.now(); if (type === 'Down' && event.repeat) state.repeats++; if (state.lastEventAt !== null) { const interval = now-state.lastEventAt; if (interval < 2000) state.intervals.push(interval); if (state.intervals.length > 300) state.intervals.shift(); } state.lastEventAt = now; const entry = { key: labelKey(event), type, time: new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',second:'2-digit',fractionalSecondDigits:3}) }; state.events.unshift(entry); state.events.length = Math.min(state.events.length,100); renderKeyboard(); }
window.addEventListener('keydown', e=>{ state.pressed.add(labelKey(e)); addEvent(e,'Down'); renderKeyboard(); }); window.addEventListener('keyup', e=>{ state.pressed.delete(labelKey(e)); addEvent(e,'Up'); renderKeyboard(); }); window.addEventListener('blur',()=>{state.pressed.clear();renderKeyboard();});
$('clear-keyboard').addEventListener('click',()=>{state.events=[];state.intervals=[];state.repeats=0;state.lastEventAt=null;renderKeyboard();});

function updateDeadzone(value, persist = true) { state.deadzone = Number(value); $('deadzone-slider').value = state.deadzone; $('deadzone-value').textContent = `${state.deadzone}%`; $('profile-deadzone').textContent = `${state.deadzone}%`; if (persist) localStorage.setItem('inputtune-deadzone', state.deadzone); }
$('deadzone-slider').addEventListener('input', e=>updateDeadzone(e.target.value));
function updateFilter(enabled, persist = true) { state.filterEnabled = enabled; $('filter-enabled').checked = enabled; $('filter-status').textContent = enabled ? 'FILTER AKTIV' : 'FILTER AUS'; $('filter-status').classList.toggle('off', !enabled); if (persist) localStorage.setItem('inputtune-filter-enabled', enabled); }
$('filter-enabled').addEventListener('change', e => updateFilter(e.target.checked));
function renderProfiles(){ $('profile-count').textContent = state.profiles.length; $('profiles-list').innerHTML = state.profiles.length ? state.profiles.map(p=>`<article class="profile-card"><h3>${escapeHtml(p.name)}</h3><p>Deadzone: ${p.deadzone}% · Filter: ${p.filterEnabled ? 'an' : 'aus'}<br><small>${new Date(p.created).toLocaleDateString('de-DE')}</small></p><div><button class="secondary load-profile" data-id="${p.id}">Anwenden</button><button class="secondary delete delete-profile" data-id="${p.id}">Löschen</button></div></article>`).join('') : '<div class="empty-profiles">Noch keine Profile. Stelle eine Deadzone ein und speichere sie hier.</div>'; document.querySelectorAll('.load-profile').forEach(b=>b.onclick=()=>{const p=state.profiles.find(x=>x.id===b.dataset.id);if(p){updateDeadzone(p.deadzone);updateFilter(p.filterEnabled);state.centers=p.centers || {left:[0,0],right:[0,0]};localStorage.setItem('inputtune-centers',JSON.stringify(state.centers));}}); document.querySelectorAll('.delete-profile').forEach(b=>b.onclick=()=>{state.profiles=state.profiles.filter(x=>x.id!==b.dataset.id);saveProfiles();renderProfiles();}); }
const escapeHtml = (s) => s.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); const saveProfiles=()=>localStorage.setItem('inputtune-profiles',JSON.stringify(state.profiles));
$('save-profile').addEventListener('click',()=>{$('profile-name').value='';$('profile-dialog').showModal();$('profile-name').focus();}); $('confirm-save').addEventListener('click',e=>{const name=$('profile-name').value.trim();if(!name){e.preventDefault();$('profile-name').focus();return;} state.profiles.unshift({id:crypto.randomUUID(),name,deadzone:state.deadzone,filterEnabled:state.filterEnabled,centers:state.centers,created:Date.now()});saveProfiles();renderProfiles();}); $('reset-settings').addEventListener('click',()=>{updateDeadzone(8);updateFilter(true);state.centers={left:[0,0],right:[0,0]};localStorage.setItem('inputtune-centers',JSON.stringify(state.centers));state.profiles=[];saveProfiles();renderProfiles();});

function activateController(gp){ state.gamepadIndex=gp.index; $('controller-banner').innerHTML=`<span class="controller-symbol">⌾</span><div><strong>${escapeHtml(gp.id || 'Controller erkannt')}</strong><p>Verbunden · ${gp.buttons.length} Tasten · ${gp.axes.length} Achsen</p></div>`; $('controller-content').classList.remove('disabled'); $('controller-summary').textContent='Verbunden';$('controller-sub').textContent=(gp.id||'Gamepad').slice(0,30);$('active-controller-name').textContent=gp.id||'Unbekannter Controller'; }
window.addEventListener('gamepadconnected',e=>activateController(e.gamepad)); window.addEventListener('gamepaddisconnected',()=>{state.gamepadIndex=null;$('controller-content').classList.add('disabled');$('controller-summary').textContent='Nicht verbunden';$('controller-sub').textContent='Gamepad getrennt';});
$('rescan-controller').addEventListener('click',()=>{const gp=[...navigator.getGamepads()].find(Boolean);if(gp)activateController(gp);});
function gamepadLoop(){ const gp=state.gamepadIndex === null ? [...navigator.getGamepads()].find(Boolean) : navigator.getGamepads()[state.gamepadIndex]; if(gp){ if(state.gamepadIndex===null)activateController(gp); renderGamepad(gp); } requestAnimationFrame(gamepadLoop); }
function processStick(values, center) { const x=values[0]-center[0], y=values[1]-center[1]; if (!state.filterEnabled) return [x,y]; const magnitude=Math.hypot(x,y), dead=state.deadzone/100; if (magnitude <= dead) return [0,0]; const scaled=Math.min(1,(magnitude-dead)/(1-dead)); return [x/magnitude*scaled,y/magnitude*scaled]; }
function renderGamepad(gp){ const a=gp.axes; const left=[a[0]||0,a[1]||0],right=[a[2]||0,a[3]||0],filteredLeft=processStick(left,state.centers.left),filteredRight=processStick(right,state.centers.right); setStick('left',left,filteredLeft);setStick('right',right,filteredRight); $('raw-output').textContent=`${format(left[0])} / ${format(left[1])}`; $('filtered-output').textContent=`${format(filteredLeft[0])} / ${format(filteredLeft[1])}`; $('center-output').textContent=`${format(state.centers.left[0])} / ${format(state.centers.left[1])}`; $('gamepad-buttons').innerHTML=gp.buttons.map((b,i)=>`<span class="gamepad-button ${b.pressed?'active':''}">${buttonName(i)}</span>`).join(''); if(state.calibration){state.calibration.left.push(left);state.calibration.right.push(right);} }
function setStick(side, raw, filtered){ const shown=state.filterEnabled ? filtered : raw; $(`${side}-stick-dot`).style.transform=`translate(${shown[0]*48}px, ${shown[1]*48}px)`;$(`${side}-stick-values`).textContent=`${format(raw[0])} / ${format(raw[1])} → ${format(shown[0])} / ${format(shown[1])}`; }
function buttonName(i){return ['A','B','X','Y','LB','RB','LT','RT','Back','Start','LS','RS','↑','↓','←','→'][i]||`B${i+1}`;}
$('start-calibration').addEventListener('click',()=>{if(state.gamepadIndex===null)return;state.calibration={left:[],right:[]};$('start-calibration').disabled=true;$('start-calibration').textContent='Messung läuft …';$('calibration-note').textContent='Controller bitte 4 Sekunden nicht berühren.';setTimeout(()=>{const average=(samples,index)=>samples.reduce((sum,v)=>sum+v[index],0)/Math.max(1,samples.length);const center={left:[average(state.calibration.left,0),average(state.calibration.left,1)],right:[average(state.calibration.right,0),average(state.calibration.right,1)]};const deviations=[...state.calibration.left.map(v=>Math.hypot(v[0]-center.left[0],v[1]-center.left[1])),...state.calibration.right.map(v=>Math.hypot(v[0]-center.right[0],v[1]-center.right[1]))];const max=Math.max(0,...deviations),suggestion=Math.min(30,Math.max(2,Math.ceil((max+.02)*100)));state.centers=center;localStorage.setItem('inputtune-centers',JSON.stringify(center));updateDeadzone(suggestion);$('calibration-note').textContent=`Fertig: Zentrum L ${format(center.left[0])}/${format(center.left[1])}; maximale Ruheabweichung ${format(max*100,1)}%. Filter nutzt jetzt ${suggestion}% Deadzone.`;state.calibration=null;$('start-calibration').disabled=false;$('start-calibration').textContent='Drift erneut messen';},4000);});

function downloadGuide(filename, text) { const blob=new Blob([text],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;link.click();URL.revokeObjectURL(url); }
const gameProfiles = {
  minecraft: { label: 'MINECRAFT JAVA', title: 'Minecraft FPS-Profil', intro: 'Stabile FPS durch reduzierte Sicht- und Simulationslast.', items: ['Graphics auf Fast stellen', 'Render Distance auf 10 Chunks setzen', 'Simulation Distance auf 5 Chunks setzen', 'Clouds und Entity Shadows ausschalten', 'VSync ausschalten und FPS-Limit passend zum Monitor wählen'], file: 'NexusTweaks_Minecraft_FPS_Profil.txt', guide: `Nexus Tweaks — Minecraft Java FPS-Profil\n\nVideo Settings:\n- Graphics: Fast\n- Render Distance: 10 Chunks\n- Simulation Distance: 5 Chunks\n- Smooth Lighting: Minimum oder Off\n- Clouds: Off\n- Entity Shadows: Off\n- Particles: Decreased\n- Entity Distance: 75%\n- VSync: Off\n- Max Framerate: auf Monitor-Hz oder etwas darunter begrenzen\n\nRückgängig: In Video Settings "Defaults" wählen oder einzelne Werte zurückstellen.` },
  fortnite: { label: 'FORTNITE', title: 'Fortnite FPS-Profil', intro: 'Wettkampf-Einstellungen für gleichmäßige Frametimes.', items: ['Window Mode auf Fullscreen setzen', 'Rendering Mode auf Performance stellen', 'V-Sync und Motion Blur ausschalten', 'Shadows, Effects und Post Processing auf Low setzen', 'FPS-Limit passend zur Monitor-Frequenz wählen'], file: 'NexusTweaks_Fortnite_FPS_Profil.txt', guide: `Nexus Tweaks — Fortnite FPS-Profil\n\nVideo:\n- Window Mode: Fullscreen\n- Rendering Mode: Performance\n- Frame Rate Limit: passend zur Monitor-Frequenz setzen\n- VSync: Off\n- Motion Blur: Off\n- Shadows: Off\n- Anti-Aliasing & Super Resolution: Performance oder Off\n- Effects: Low\n- Post Processing: Low\n- Textures: Low oder Medium\n- Meshes: Low\n\nRückgängig: Im Fortnite-Menü die einzelnen Werte zurückstellen oder Video Settings zurücksetzen.` }
};
const tweakGroups = [
  ['Low-Latency Grundlagen', [
    ['Monitor auf maximale Hz stellen', 'In Windows und im Spiel dieselbe höchste Bildwiederholrate auswählen; das senkt die Zeit bis zum nächsten sichtbaren Bild.'],
    ['V-Sync bewusst konfigurieren', 'Für geringste Latenz meist im Spiel aus; mit VRR nur nach einem passenden FPS-Limit testen, da Tearing möglich ist.'],
    ['Passendes FPS-Limit setzen', 'Ein stabiles Limit nahe der Monitor-Hz verringert Frametimespitzen besser als ein stark schwankendes Maximum.'],
    ['NVIDIA Reflex im Spiel aktivieren', 'Bei unterstützten Spielen reduziert Reflex die Render-Warteschlange; kein zusätzlicher Treiber-Low-Latency-Modus nötig.'],
    ['AMD Anti-Lag im Spielprofil testen', 'Auf unterstützten AMD-Konfigurationen kann es die Warteschlange verkürzen; bei Problemen wieder ausschalten.'],
    ['Exklusiven Vollbildmodus testen', 'Kann bei manchen Spielen weniger Compositor-Overhead haben; bei modernen Spielen ist randlos manchmal gleich gut.'],
    ['Overlays vor dem Spielen schließen', 'Discord-, Aufnahme-, Browser- und GPU-Overlays können Frametimes oder Eingaben beeinflussen.'],
    ['Maus per Kabel testen', 'Damit entfallen Funkstörungen und Energiesparwechsel; gute Funkmäuse können trotzdem gleichwertig sein.'],
    ['Native 1000-Hz-Abfragerate nutzen', 'Mehr Polling kann Eingaben früher liefern, kostet aber etwas CPU; höhere Raten nur testen, wenn sie stabil sind.'],
    ['Mausbeschleunigung ausschalten', 'Für reproduzierbare Mauswege deaktivieren; Nexus Tweaks kann den Windows-Wert sichern und setzen.']
  ]],
  ['Anzeige & Frametimes', [
    ['Richtige Auflösung wählen', 'Native Monitorauflösung vermeidet Skalierungsunschärfe; niedrigere Auflösung kann GPU-Last senken.'],
    ['VRR aktivieren', 'FreeSync/G-SYNC reduziert sichtbares Tearing bei schwankenden FPS, sofern Monitor und Spiel es unterstützen.'],
    ['Monitor-Overdrive passend setzen', 'Die mittlere oder schnelle Stufe reduziert Schlieren oft ohne starkes Overshoot; im Monitor-Menü vergleichen.'],
    ['Hintergrund-FPS begrenzen', 'Ein Limit für minimierte Spiele spart GPU-Leistung und hält das aktive Spiel gleichmäßiger.'],
    ['Unnötiges HDR ausschalten', 'Falls ein Spiel dadurch schlechtere Frametimes oder falsche Farben hat, HDR nur bei echtem HDR-Inhalt aktivieren.'],
    ['Dynamische Auflösung nutzen', 'Bei GPU-Limit kann sie FPS stabilisieren; Bildschärfe gegen gleichmäßigere Frametimes abwägen.'],
    ['Render-Skalierung prüfen', '100 Prozent ist klarer; leicht senken hilft nur bei GPU-Limit und verändert die Bildqualität.'],
    ['Bewegungsunschärfe ausschalten', 'Senkt nicht immer FPS, macht schnelle Bewegung aber klarer und oft angenehmer für kompetitives Spielen.'],
    ['Mehrfaches FPS-Limit vermeiden', 'Nicht gleichzeitig Treiber-, Spiel- und Drittanbieter-Limit gegeneinander arbeiten lassen; eines bewusst wählen.'],
    ['Frametimes statt nur Durchschnitts-FPS beobachten', 'Eine hohe Durchschnitts-FPS kann ruckeln; mit gleichmäßigen Frametimes fühlt sich ein Spiel direkter an.']
  ]],
  ['Maus & Keyboard', [
    ['Windows-Zeigerbeschleunigung aus', 'Für eine lineare Mausbewegung MouseSpeed und die Beschleunigungs-Schwellen deaktivieren.'],
    ['Maus-DPI nicht unnötig extrem setzen', 'Ein stabiler nativer Sensorbereich ist sinnvoll; extrem hohe DPI kann je nach Sensor keine Vorteile bringen.'],
    ['Pollingrate schrittweise testen', '1000 Hz ist ein guter Start; 2000–8000 Hz nur behalten, wenn CPU-Last und Frametimes stabil bleiben.'],
    ['USB direkt am Mainboard testen', 'Ein direkter Port kann Hubs mit schwacher Stromversorgung oder Verbindungsproblemen ausschließen.'],
    ['Filtertasten deaktivieren', 'Windows-Filtertasten können lange Tastendrücke anders behandeln; nur ausschalten, wenn du sie nicht benötigst.'],
    ['Ein Eingabeprogramm verwenden', 'Mehrere Mapper oder Makro-Tools können doppelte Eingaben erzeugen; das aktive Profil klar halten.'],
    ['Tastatur-Firmware offiziell aktualisieren', 'Hersteller-Updates können bekannte Verbindungsprobleme beheben; nur vom Hersteller laden.'],
    ['Rapid Trigger nur bei Hardware-Support nutzen', 'Die Funktion ist eine Tastatur-Eigenschaft, kein Windows-Tweak; für schnelle Richtungswechsel testen.'],
    ['Debounce nicht extrem senken', 'Zu niedrige Entprellzeit kann Fehleingaben verursachen; nur stabile, vom Hersteller vorgesehene Werte nutzen.'],
    ['Kabel und Anschluss prüfen', 'Wackelkontakte und schwache USB-Kabel erzeugen Aussetzer, die wie Input-Lag wirken können.']
  ]],
  ['Controller', [
    ['Stick-Drift messen', 'Mit der eingebauten 4-Sekunden-Messung eine passende Deadzone ableiten statt blind einen hohen Wert zu wählen.'],
    ['Deadzone klein aber stabil setzen', 'Eine kleinere Deadzone reagiert früher, darf aber keinen Drift auslösen.'],
    ['Controller per Kabel vergleichen', 'Das trennt Funk- und Bluetooth-Probleme von Spiel- oder Controller-Einstellungen.'],
    ['Offizielle Firmware prüfen', 'Aktuelle Hersteller-Firmware kann Verbindungs- und Kompatibilitätsfehler lösen.'],
    ['Nur einen Input-Mapper aktiv lassen', 'Steam Input, DS4Windows und Spiel-Mapper parallel können doppelte oder verzögerte Eingaben erzeugen.'],
    ['Steam Input pro Spiel prüfen', 'Bei nativer Controller-Unterstützung kann Deaktivieren einfacher sein; bei fehlendem Support kann es nötig sein.'],
    ['Trigger-Deadzone anpassen', 'Für Renn- und Shooter-Spiele kleinere Werte nur nutzen, wenn Trigger nicht selbst auslösen.'],
    ['Bluetooth-Akku laden', 'Niedriger Akkustand kann bei manchen Geräten Verbindung oder Polling beeinflussen.'],
    ['Controller-Layout im Spiel korrekt wählen', 'Falsche Layouts oder doppelte Belegungen fühlen sich wie verzögerte Eingaben an.'],
    ['Vibration testweise reduzieren', 'Spart etwas Akku und kann bei einzelnen Geräten Störungen ausschließen, ist aber kein FPS-Tweak.']
  ]],
  ['Windows Gaming', [
    ['Game Mode aktivieren', 'Windows priorisiert Spiele in bestimmten Szenarien; Nexus Tweaks kann diese Einstellung sichern und setzen.'],
    ['Game DVR-Hintergrundaufnahme ausschalten', 'Spart Aufnahme-Overhead, wenn du keine Hintergrundclips benötigst.'],
    ['Höchstleistungsplan beim Spielen nutzen', 'Verhindert aggressive Sparzustände, erhöht aber Wärme und Stromverbrauch.'],
    ['Spiel der Hochleistungs-GPU zuweisen', 'Vor allem auf Laptops wichtig, damit das Spiel nicht auf der iGPU startet.'],
    ['Laptop am Netzteil spielen', 'Viele Geräte drosseln GPU und CPU deutlich im Akkubetrieb.'],
    ['Autostart aufräumen', 'Weniger Hintergrundprogramme bedeutet weniger CPU-, RAM- und Datenträgerkonkurrenz.'],
    ['Windows-Update außerhalb der Spielzeit planen', 'Verhindert Downloads, Neustarts oder Wartung während einer Session.'],
    ['Hardwarebeschleunigte GPU-Planung testen', 'HAGS kann je nach GPU und Spiel helfen oder nichts ändern; vergleichen und bei Problemen zurückstellen.'],
    ['Vollbildoptimierungen pro Spiel testen', 'Die Wirkung ist spielabhängig; nach einem A/B-Test die bessere Variante behalten.'],
    ['Genügend freien SSD-Speicher lassen', 'Sehr volle System- oder Spiel-SSDs können Updates und Shader-Caches ausbremsen.']
  ]],
  ['NVIDIA pro Spiel', [
    ['Programmprofil statt globale Werte nutzen', 'So beeinflusst ein Test nicht alle anderen Spiele.'],
    ['Prefer maximum performance testen', 'Kann Taktwechsel vermeiden, erhöht aber Verbrauch und Temperatur.'],
    ['Reflex dem Treiber-Low-Latency-Modus vorziehen', 'Wenn ein Spiel Reflex bietet, nicht beide Konzepte blind stapeln.'],
    ['Treiber-V-Sync mit VRR abstimmen', 'Nicht pauschal setzen; Treiber-, Spiel- und Monitor-Einstellung müssen zusammenpassen.'],
    ['Keine DSR-Auflösung erzwingen', 'DSR erhöht die Renderlast deutlich und ist kein FPS-Tweak.'],
    ['Texture Filtering auf Qualität lassen', 'Performance-Modus kann etwas GPU-Last sparen, verschlechtert aber Texturqualität.'],
    ['Shader-Cache auf Treiberstandard lassen', 'Ein ausreichender Cache kann Nachladeruckler reduzieren; nicht ständig leeren.'],
    ['NVIDIA-Overlay nur bei Bedarf aktivieren', 'Aufnahme- und Leistungs-Overlay bei Problemen testweise schließen.'],
    ['Saubere Treiberinstallation bei echten Fehlern', 'Nicht regelmäßig nötig; nur bei reproduzierbaren Treiberproblemen die offizielle Installation verwenden.'],
    ['FPS-Limit im Spiel bevorzugen', 'Das Spiel-Limit kennt oft die Engine besser als ein globales Treiberlimit.']
  ]],
  ['AMD pro Spiel', [
    ['Spielprofil in Adrenalin anlegen', 'Änderungen nur für das gewünschte Spiel testen.'],
    ['Radeon Anti-Lag testweise einschalten', 'Bei unterstützten Spielen kann es Eingabewartezeit verringern; bei Fehlern zurückstellen.'],
    ['Radeon Chill bei kompetitivem Spielen ausschalten', 'Chill spart Strom durch FPS-Reduktion und ist kein Low-Latency-Modus.'],
    ['FreeSync im Monitor und Treiber aktivieren', 'Bei kompatiblen Displays reduziert es Tearing innerhalb des VRR-Bereichs.'],
    ['Enhanced Sync vergleichen', 'Kann Tearing anders behandeln, ist aber spiel- und VRR-abhängig.'],
    ['Radeon Overlay testweise schließen', 'Ausschließen, ob Aufnahme- oder Metrik-Overlay Frametimes beeinflusst.'],
    ['Anti-Lag nicht mit jedem Spielmodus stapeln', 'Wenn ein Spiel eigene Latenztechnik hat, einzeln testen statt blind kombinieren.'],
    ['Texture Filtering auf Standard lassen', 'Performance-Optionen können Bildqualität kosten und bringen oft nur kleine Unterschiede.'],
    ['Treiber nur von AMD installieren', 'Unbekannte „Optimizer“ oder Treiberpakete können Instabilität erzeugen.'],
    ['Per-Game-FPS-Limit nutzen', 'Ein stabiles Ziel ist oft besser als eine stark schwankende maximale Auslastung.']
  ]],
  ['Minecraft Java', [
    ['Graphics auf Fast stellen', 'Reduziert Grafikdetails und entlastet vor allem schwächere GPUs.'],
    ['Render Distance schrittweise reduzieren', 'Jeder weniger gerenderte Chunk spart CPU und GPU; einen noch angenehmen Wert finden.'],
    ['Simulation Distance reduzieren', 'Senkt Server- und CPU-Last durch weniger simulierte Chunks.'],
    ['Clouds ausschalten', 'Kleine, direkte GPU-Entlastung.'],
    ['Entity Shadows ausschalten', 'Spart Renderaufwand bei vielen Mobs und Spielern.'],
    ['Particles auf Decreased setzen', 'Hilft in Kämpfen oder Farmen mit vielen Partikeln.'],
    ['Entity Distance reduzieren', 'Weniger entfernte Entities senkt CPU- und Renderlast.'],
    ['V-Sync nur bewusst nutzen', 'Für weniger Latenz meist aus; VRR-Setups getrennt testen.'],
    ['Spiel-FPS auf stabilem Wert begrenzen', 'Verhindert unnötige GPU-Volllast und kann Frametimes beruhigen.'],
    ['Leistungs-Mods nur aus vertrauenswürdigen Quellen', 'Sodium oder vergleichbare etablierte Mods können helfen; Kompatibilität mit deiner Version prüfen.']
  ]],
  ['Fortnite', [
    ['Fullscreen wählen', 'Kann Eingabe- und Anzeigeverhalten vereinfachen; bei Problemen randlos vergleichen.'],
    ['Performance Rendering Mode testen', 'Auf unterstützten PCs oft der größte FPS-Hebel, mit sichtbaren Qualitätsunterschieden.'],
    ['NVIDIA Reflex aktivieren', 'Bei unterstützter NVIDIA-Hardware für geringere Render-Warteschlange.'],
    ['V-Sync ausschalten', 'Für kompetitives Spielen meist weniger Eingabewartezeit, dafür potenziell Tearing.'],
    ['Motion Blur ausschalten', 'Verbessert Klarheit bei Bewegung und spart teils Renderarbeit.'],
    ['Shadows auf Off oder Low', 'Schatten sind einer der größten GPU-Kostenpunkte.'],
    ['Effects und Post Processing auf Low', 'Entlastet GPU und hilft besonders in unübersichtlichen Kämpfen.'],
    ['Nanite und Lumen bewusst wählen', 'Hohe UE5-Qualität kostet FPS stark; für Wettbewerb Performance-Modus vergleichen.'],
    ['3D Resolution nicht unnötig hoch setzen', 'Bei GPU-Limit etwas senken; Bildklarheit gegen FPS abwägen.'],
    ['Passendes FPS-Limit setzen', 'An Monitor-Hz und Stabilität ausrichten statt einfach „Unlimited“ zu nutzen.']
  ]],
  ['Netzwerk & Stabilität', [
    ['Ethernet statt WLAN nutzen', 'Eine Kabelverbindung reduziert Funkstörungen und Paketverlust-Risiko.'],
    ['Bei WLAN 5/6-GHz bevorzugen', 'In kurzer Distanz meist weniger überlaufen als 2,4 GHz; Reichweite kann geringer sein.'],
    ['Downloads vor dem Spielen pausieren', 'Updates, Cloud-Sync und Streams verursachen Warteschlangen und Jitter.'],
    ['Richtige Serverregion wählen', 'Die nächstgelegene Spielregion hat in der Regel die niedrigste Netzwerklatenz.'],
    ['Router nah und frei platzieren', 'Wände, Metall und Möbel schwächen WLAN und erhöhen Paketverlust.'],
    ['Kein VPN fürs Spielen erzwingen', 'Ein VPN verkürzt den Weg zum Spielserver normalerweise nicht und kann Ping erhöhen.'],
    ['Router-Firmware aktuell halten', 'Kann Stabilitäts- und WLAN-Fehler beheben; ausschließlich Herstellerupdates nutzen.'],
    ['QoS nur bei echter Leitungsauslastung nutzen', 'Bei vielen gleichzeitig aktiven Geräten kann Router-QoS Gaming priorisieren; sonst oft wirkungslos.'],
    ['Ping und Paketverlust getrennt beobachten', 'Niedriger Ping hilft nicht bei Verlusten; beide Werte im Spiel oder Router prüfen.'],
    ['DNS nicht als Ping-Tweak behandeln', 'DNS beschleunigt höchstens die Server-Namensauflösung beim Start, nicht die Spiel-Latenz.']
  ]]
];
const tweakCatalog = tweakGroups.flatMap(([group, items]) => items.map(([title, detail], index) => ({ id: `${group}-${index}`, group, title, detail })));
const checkedTweaks = new Set(JSON.parse(localStorage.getItem('nexus-tweaks-catalog') || '[]'));
function renderTweakCatalog() {
  const category = $('catalog-category').value || 'Alle Kategorien';
  const query = $('catalog-search').value.trim().toLocaleLowerCase('de-DE');
  const visible = tweakCatalog.filter(tweak => (category === 'Alle Kategorien' || tweak.group === category) && `${tweak.title} ${tweak.detail}`.toLocaleLowerCase('de-DE').includes(query));
  $('catalog-progress').textContent = `${checkedTweaks.size} / ${tweakCatalog.length} geprüft`;
  $('tweak-catalog-list').innerHTML = visible.length ? visible.map(tweak => `<button class="catalog-item ${checkedTweaks.has(tweak.id) ? 'done' : ''}" type="button" data-tweak-id="${tweak.id}"><span class="catalog-check">✓</span><span><small>${tweak.group}</small><strong>${tweak.title}</strong><em>${tweak.detail}</em></span></button>`).join('') : '<p class="empty-state">Keine passende Einstellung gefunden.</p>';
  document.querySelectorAll('.catalog-item').forEach(button => button.addEventListener('click', () => { const id = button.dataset.tweakId; checkedTweaks.has(id) ? checkedTweaks.delete(id) : checkedTweaks.add(id); localStorage.setItem('nexus-tweaks-catalog', JSON.stringify([...checkedTweaks])); renderTweakCatalog(); }));
}
$('catalog-category').innerHTML = ['Alle Kategorien', ...tweakGroups.map(([group]) => group)].map(group => `<option value="${group}">${group}</option>`).join('');
$('catalog-category').addEventListener('change', renderTweakCatalog);
$('catalog-search').addEventListener('input', renderTweakCatalog);
$('open-low-latency').addEventListener('click', () => { $('catalog-category').value = 'Low-Latency Grundlagen'; $('catalog-search').value = ''; renderTweakCatalog(); $('tweak-catalog-panel').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
renderTweakCatalog();
let selectedGame = null;
const gameProgress = JSON.parse(localStorage.getItem('inputtune-game-progress') || '{}');
function renderGameProgress() { const completed=(gameProgress[selectedGame] || []).length, total=gameProfiles[selectedGame].items.length; $('game-profile-progress').textContent=`${completed} / ${total} erledigt`; $('game-tweak-list').querySelectorAll('.game-check').forEach(button=>button.classList.toggle('done',(gameProgress[selectedGame] || []).includes(Number(button.dataset.index)))); }
function openGameProfile(game) { const profile=gameProfiles[game]; if (!profile) return; selectedGame=game; $('game-detail-label').textContent=profile.label; $('game-detail-title').textContent=profile.title; $('game-detail-intro').textContent=profile.intro; $('game-tweak-list').innerHTML=profile.items.map((item,index)=>`<button class="game-check" type="button" data-index="${index}"><span>✓</span><b>${String(index+1).padStart(2,'0')}</b>${item}</button>`).join(''); $('game-tweak-list').querySelectorAll('.game-check').forEach(button=>button.addEventListener('click',()=>{const index=Number(button.dataset.index),done=new Set(gameProgress[selectedGame]||[]);done.has(index)?done.delete(index):done.add(index);gameProgress[selectedGame]=[...done];localStorage.setItem('inputtune-game-progress',JSON.stringify(gameProgress));renderGameProgress();})); renderGameProgress(); $('game-tweak-detail').classList.add('active'); document.querySelectorAll('.game-launch-card').forEach(card=>card.classList.toggle('selected',card.dataset.game===game)); $('game-tweak-detail').scrollIntoView({behavior:'smooth',block:'nearest'}); }
document.querySelectorAll('.game-launch-card').forEach(card=>card.addEventListener('click',()=>openGameProfile(card.dataset.game)));
$('close-game-detail').addEventListener('click',()=>{$('game-tweak-detail').classList.remove('active');document.querySelectorAll('.game-launch-card').forEach(card=>card.classList.remove('selected'));selectedGame=null;});
$('download-game-profile').addEventListener('click',()=>{if(selectedGame){const profile=gameProfiles[selectedGame];downloadGuide(profile.file,profile.guide);}});
async function refreshWindowsTweakStatus() {
  const status = $('windows-tweak-status');
  try {
    const result = await fetch('/api/windows-tweaks/status').then(response => response.json());
    if (!result.supported) { status.textContent = 'Nur verfügbar, wenn die App lokal unter Windows läuft.'; $('apply-windows-tweaks').disabled = true; $('restore-windows-tweaks').disabled = true; return; }
    status.textContent = result.backupAvailable ? 'Sicherung vorhanden: Wiederherstellen ist verfügbar.' : 'Bereit. Vor dem Anwenden wird eine Sicherung erstellt.';
    $('restore-windows-tweaks').disabled = !result.backupAvailable;
  } catch { status.textContent = 'Der lokale Windows-Dienst ist nicht erreichbar.'; status.className = 'muted error'; }
}
async function applyGpuPreference() {
  const path = $('gpu-exe-path').value.trim(), status = $('gpu-tweak-status');
  if (!path) { status.textContent = 'Bitte den vollständigen Pfad zu einer Spiel-EXE eingeben.'; status.className = 'muted error'; return; }
  if (!confirm(`Windows soll für genau diese Anwendung die Höchstleistungs-GPU bevorzugen:\n\n${path}\n\nDie Änderung wird lokal in deinem Benutzerprofil gespeichert.`)) return;
  status.textContent = 'GPU-Zuweisung wird gespeichert …'; status.className = 'muted'; $('apply-gpu-preference').disabled = true;
  try {
    const response = await fetch('/api/windows-tweaks/gpu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exe: path }) });
    const result = await response.json(); status.textContent = result.message; status.className = `muted ${result.ok ? 'success' : 'error'}`;
  } catch { status.textContent = 'Der lokale Windows-Dienst ist nicht erreichbar.'; status.className = 'muted error'; }
  $('apply-gpu-preference').disabled = false;
}
$('apply-gpu-preference').addEventListener('click', applyGpuPreference);
function renderHardwareProfile(profile) {
  const gpus = Array.isArray(profile.gpus) ? profile.gpus : [profile.gpus].filter(Boolean);
  const gpuNames = gpus.map(gpu => gpu.name).filter(Boolean).join(' · ') || 'Nicht erkannt';
  $('hardware-summary').innerHTML = `<div><small>CPU</small><strong>${escapeHtml(profile.cpu || 'Nicht erkannt')}</strong></div><div><small>RAM</small><strong>${profile.ramGb || '—'} GB</strong></div><div><small>GRAFIK</small><strong>${escapeHtml(gpuNames)}</strong></div><div><small>WINDOWS</small><strong>${escapeHtml(profile.os || 'Nicht erkannt')}</strong></div>`;
  const recommendations = ['Game Mode und Game DVR kannst du unten direkt mit den Schaltern setzen.', 'Vor dem Spielen Hintergrund-Downloads und Aufnahme-Overlays schließen.'];
  if (Number(profile.ramGb) <= 8) recommendations.unshift('8 GB RAM oder weniger erkannt: Browser und unnötige Launcher vor dem Spielen schließen.');
  if (gpus.length > 1) recommendations.unshift('Mehrere Grafikadapter erkannt: Die Spiel-EXE unten der Höchstleistungs-GPU zuweisen.');
  if (Number(profile.threads) <= 4) recommendations.push('Wenige CPU-Threads erkannt: In Minecraft Render- und Simulationsdistanz eher niedrig halten.');
  $('hardware-recommendations').innerHTML = recommendations.map(text => `<p>${text}</p>`).join('');
}
async function scanHardware() {
  const button = $('scan-hardware');
  $('hardware-summary').dataset.scanned = 'true';
  button.disabled = true; button.textContent = 'Scan läuft …';
  try {
    const result = await fetch('/api/system-profile').then(response => response.json());
    if (!result.ok) throw new Error(result.message);
    renderHardwareProfile(result.profile);
  } catch (error) {
    $('hardware-summary').innerHTML = `<p class="muted">${escapeHtml(error.message || 'Hardware-Scan nicht verfügbar.')}</p>`;
    $('hardware-recommendations').innerHTML = '';
  }
  button.disabled = false; button.textContent = 'PC erneut scannen';
}
$('scan-hardware').addEventListener('click', scanHardware);
const presets = {
  recommended: { label: 'Gaming Balanced', values: { gameMode: true, gameDvr: true, powerPlan: false, mouseAcceleration: true } },
  competitive: { label: 'Low Latency', values: { gameMode: true, gameDvr: true, powerPlan: true, mouseAcceleration: true } },
  stable: { label: 'Minimal', values: { gameMode: true, gameDvr: true, powerPlan: false, mouseAcceleration: false } }
};
function selectPreset(name) {
  const preset = presets[name];
  if (!preset) return;
  document.querySelectorAll('[data-windows-tweak]').forEach(input => { input.checked = preset.values[input.dataset.windowsTweak]; });
  document.querySelectorAll('[data-preset]').forEach(card => card.classList.toggle('active', card.dataset.preset === name));
  const enabled = Object.entries(preset.values).filter(([, enabled]) => enabled).length;
  $('preset-selection').textContent = `Ausgewählt: ${preset.label} · ${enabled} Windows-Tweaks bereit`;
}
document.querySelectorAll('[data-preset]').forEach(card => card.addEventListener('click', () => { selectPreset(card.dataset.preset); runWindowsTweaks('apply'); }));
async function runWindowsTweaks(action) {
  const applying = action === 'apply';
  const selection = Object.fromEntries([...document.querySelectorAll('[data-windows-tweak]')].map(input => [input.dataset.windowsTweak, input.checked]));
  if (applying && !Object.values(selection).some(Boolean)) { $('windows-tweak-status').textContent = 'Wähle mindestens eine Einstellung aus.'; $('windows-tweak-status').className = 'muted error'; return; }
  const names = { gameMode: 'Game Mode', gameDvr: 'Hintergrundaufzeichnung aus', powerPlan: 'Höchstleistung', mouseAcceleration: 'Mausbeschleunigung aus' };
  const chosen = Object.entries(selection).filter(([, enabled]) => enabled).map(([key]) => names[key]);
  if (applying && !confirm(`Folgende Windows-Tweaks werden angewendet und vorher gesichert:\n\n• ${chosen.join('\n• ')}\n\nJetzt anwenden?`)) return;
  const status = $('windows-tweak-status'), applyButton = $('apply-windows-tweaks'), restoreButton = $('restore-windows-tweaks');
  applyButton.disabled = true; restoreButton.disabled = true; status.className = 'muted'; status.textContent = applying ? 'Windows-Einstellungen werden angewendet …' : 'Gesicherte Einstellungen werden wiederhergestellt …';
  try {
    const response = await fetch(applying ? '/api/windows-tweaks/apply-selected' : '/api/windows-tweaks/restore', applying ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(selection) } : { method: 'POST' });
    const result = await response.json();
    status.textContent = result.message; status.className = `muted ${result.ok ? 'success' : 'error'}`;
  } catch { status.textContent = 'Die Änderung konnte nicht ausgeführt werden.'; status.className = 'muted error'; }
  refreshWindowsTweakStatus();
}
$('apply-windows-tweaks').addEventListener('click', () => runWindowsTweaks('apply'));
$('restore-windows-tweaks').addEventListener('click', () => runWindowsTweaks('restore'));
updateDeadzone(state.deadzone,false);updateFilter(state.filterEnabled,false);renderKeyboard();renderProfiles();const first=[...navigator.getGamepads()].find(Boolean);if(first)activateController(first);$('device-status').textContent='Bereit für lokale Tests';requestAnimationFrame(gamepadLoop);
refreshWindowsTweakStatus();
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') { fetch('/api/windows-tweaks/status').then(r=>r.json()).then(s=>{if(!s.supported){$('apply-gpu-preference').disabled=true;$('gpu-tweak-status').textContent='Nur verfügbar, wenn Nexus Tweaks lokal unter Windows läuft.';}}).catch(()=>{}); }

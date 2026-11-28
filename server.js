const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const root = __dirname;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT || 4173);
const backupPath = path.join(os.tmpdir(), 'inputtune-windows-tweaks.json');
const gpuBackupPath = path.join(os.tmpdir(), 'inputtune-gpu-preferences.json');

function sendJson(response, status, data) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(data));
}

function localPost(request) {
  return request.method === 'POST' && (!request.headers.origin || request.headers.origin === `http://127.0.0.1:${port}`);
}

function runPowerShell(script, callback, extraEnv = {}) {
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, env: { ...process.env, INPUTTUNE_TWEAK_BACKUP: backupPath, ...extraEnv } }, (error, stdout, stderr) => {
    if (error) return callback(new Error(stderr.trim() || error.message));
    try { callback(null, JSON.parse(stdout.trim())); } catch { callback(new Error('Windows hat keine gültige Antwort geliefert.')); }
  });
}

const applyTweaks = `
$ErrorActionPreference = 'Stop'
function Read-Value([string]$Path, [string]$Name) { if (Test-Path $Path) { $value = (Get-ItemProperty -Path $Path -Name $Name -ErrorAction SilentlyContinue).$Name; if ($null -ne $value) { return $value } }; return $null }
$gameBar = 'HKCU:\\Software\\Microsoft\\GameBar'; $gameDvr = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR'; $configStore = 'HKCU:\\System\\GameConfigStore'
$mousePath = 'HKCU:\\Control Panel\\Mouse'
$schemeLine = powercfg /getactivescheme; $scheme = if ($schemeLine -match '([0-9a-fA-F-]{36})') { $matches[1] } else { $null }
$backup = [ordered]@{ powerScheme = $scheme; autoGameModeEnabled = Read-Value $gameBar 'AutoGameModeEnabled'; allowAutoGameMode = Read-Value $gameBar 'AllowAutoGameMode'; appCaptureEnabled = Read-Value $gameDvr 'AppCaptureEnabled'; gameDvrEnabled = Read-Value $configStore 'GameDVR_Enabled'; mouseSpeed = Read-Value $mousePath 'MouseSpeed'; mouseThreshold1 = Read-Value $mousePath 'MouseThreshold1'; mouseThreshold2 = Read-Value $mousePath 'MouseThreshold2' }
$backup | ConvertTo-Json -Compress | Set-Content -Path $env:INPUTTUNE_TWEAK_BACKUP -Encoding UTF8
$selected = if ($env:NEXUS_TWEAK_SELECTION) { $env:NEXUS_TWEAK_SELECTION | ConvertFrom-Json } else { [pscustomobject]@{ gameMode = $true; gameDvr = $true; powerPlan = $true; mouseAcceleration = $true } }
$changed = @()
if ($selected.gameMode) { New-Item -Path $gameBar -Force | Out-Null; Set-ItemProperty -Path $gameBar -Name 'AutoGameModeEnabled' -Type DWord -Value 1; Set-ItemProperty -Path $gameBar -Name 'AllowAutoGameMode' -Type DWord -Value 1; $changed += 'Game Mode' }
if ($selected.gameDvr) { New-Item -Path $gameDvr -Force | Out-Null; New-Item -Path $configStore -Force | Out-Null; Set-ItemProperty -Path $gameDvr -Name 'AppCaptureEnabled' -Type DWord -Value 0; Set-ItemProperty -Path $configStore -Name 'GameDVR_Enabled' -Type DWord -Value 0; $changed += 'Hintergrundaufzeichnung' }
if ($selected.powerPlan) { powercfg /setactive SCHEME_MIN; $changed += 'Höchstleistung' }
if ($selected.mouseAcceleration) { Set-ItemProperty -Path $mousePath -Name 'MouseSpeed' -Value '0'; Set-ItemProperty -Path $mousePath -Name 'MouseThreshold1' -Value '0'; Set-ItemProperty -Path $mousePath -Name 'MouseThreshold2' -Value '0'; $changed += 'Mausbeschleunigung aus' }
[pscustomobject]@{ ok = $true; message = ('Angewendet: ' + ($changed -join ', ') + '. Vorherige Werte sind gesichert.') } | ConvertTo-Json -Compress
`;

const restoreTweaks = `
$ErrorActionPreference = 'Stop'
if (-not (Test-Path $env:INPUTTUNE_TWEAK_BACKUP)) { throw 'Keine Sicherung gefunden. Es wurde nichts geändert.' }
$backup = Get-Content -Raw -Path $env:INPUTTUNE_TWEAK_BACKUP | ConvertFrom-Json
function Restore-Value([string]$Path, [string]$Name, $Value) { New-Item -Path $Path -Force | Out-Null; if ($null -eq $Value) { Remove-ItemProperty -Path $Path -Name $Name -ErrorAction SilentlyContinue } else { Set-ItemProperty -Path $Path -Name $Name -Type DWord -Value ([int]$Value) } }
$gameBar = 'HKCU:\\Software\\Microsoft\\GameBar'; $gameDvr = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\GameDVR'; $configStore = 'HKCU:\\System\\GameConfigStore'
$mousePath = 'HKCU:\\Control Panel\\Mouse'
Restore-Value $gameBar 'AutoGameModeEnabled' $backup.autoGameModeEnabled; Restore-Value $gameBar 'AllowAutoGameMode' $backup.allowAutoGameMode; Restore-Value $gameDvr 'AppCaptureEnabled' $backup.appCaptureEnabled; Restore-Value $configStore 'GameDVR_Enabled' $backup.gameDvrEnabled
foreach ($entry in @(@('MouseSpeed',$backup.mouseSpeed),@('MouseThreshold1',$backup.mouseThreshold1),@('MouseThreshold2',$backup.mouseThreshold2))) { if ($null -eq $entry[1]) { Remove-ItemProperty -Path $mousePath -Name $entry[0] -ErrorAction SilentlyContinue } else { Set-ItemProperty -Path $mousePath -Name $entry[0] -Value ([string]$entry[1]) } }
if ($backup.powerScheme) { powercfg /setactive $backup.powerScheme }; Remove-Item -Path $env:INPUTTUNE_TWEAK_BACKUP -Force
$gpuBackup = $env:INPUTTUNE_GPU_BACKUP
if (Test-Path $gpuBackup) { $prefs = Get-Content -Raw $gpuBackup | ConvertFrom-Json -AsHashtable; $gpuKey = 'HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences'; foreach ($exe in $prefs.Keys) { if ($null -eq $prefs[$exe]) { Remove-ItemProperty -Path $gpuKey -Name $exe -ErrorAction SilentlyContinue } else { Set-ItemProperty -Path $gpuKey -Name $exe -Value ([string]$prefs[$exe]) } }; Remove-Item $gpuBackup -Force }
[pscustomobject]@{ ok = $true; message = 'Die gesicherten Windows-Einstellungen wurden wiederhergestellt.' } | ConvertTo-Json -Compress
`;

function readBody(request, callback) {
  let body = '';
  request.on('data', chunk => { body += chunk; if (body.length > 4096) request.destroy(); });
  request.on('end', () => { try { callback(null, JSON.parse(body)); } catch { callback(new Error('Ungültige Anfrage.')); } });
}
const applyGpu = `
$ErrorActionPreference = 'Stop'
$exe = $env:INPUTTUNE_GAME_EXE
if (-not (Test-Path -LiteralPath $exe -PathType Leaf) -or [IO.Path]::GetExtension($exe) -ne '.exe') { throw 'EXE-Datei wurde nicht gefunden.' }
$key = 'HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences'
$current = Get-ItemProperty -Path $key -Name $exe -ErrorAction SilentlyContinue
$existing = if ($null -ne $current) { $current.$exe } else { $null }
$map = @{}
if (Test-Path $env:INPUTTUNE_GPU_BACKUP) { $map = Get-Content -Raw $env:INPUTTUNE_GPU_BACKUP | ConvertFrom-Json -AsHashtable }
if (-not $map.ContainsKey($exe)) { $map[$exe] = $existing; $map | ConvertTo-Json -Compress | Set-Content -Path $env:INPUTTUNE_GPU_BACKUP -Encoding UTF8 }
New-Item -Path $key -Force | Out-Null
Set-ItemProperty -Path $key -Name $exe -Value 'GpuPreference=2;'
[pscustomobject]@{ ok = $true; message = 'Windows weist diese EXE der Höchstleistungs-GPU zu. Spiel neu starten.' } | ConvertTo-Json -Compress
`;
const systemProfile = `
$ErrorActionPreference = 'Stop'
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1 Name, NumberOfCores, NumberOfLogicalProcessors, MaxClockSpeed
$ram = @(Get-CimInstance Win32_PhysicalMemory)
$gpus = @(Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, AdapterRAM)
$osInfo = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version
[pscustomobject]@{
  cpu = $cpu.Name.Trim(); cores = [int]$cpu.NumberOfCores; threads = [int]$cpu.NumberOfLogicalProcessors; maxClockMhz = [int]$cpu.MaxClockSpeed
  ramGb = [math]::Round((($ram | Measure-Object -Property Capacity -Sum).Sum / 1GB), 0)
  ramConfiguredMhz = [int](($ram | Select-Object -First 1).ConfiguredClockSpeed)
  ramRatedMhz = [int](($ram | Select-Object -First 1).Speed)
  gpus = $gpus; os = $osInfo.Caption
} | ConvertTo-Json -Depth 4 -Compress
`;

http.createServer((request, response) => {
  const pathname = request.url.split('?')[0];
  if (pathname === '/api/windows-tweaks/status') return sendJson(response, 200, { supported: process.platform === 'win32', backupAvailable: fs.existsSync(backupPath) || fs.existsSync(gpuBackupPath) });
  if (pathname === '/api/system-profile') {
    if (process.platform !== 'win32') return sendJson(response, 501, { ok: false, message: 'Der Hardware-Scan ist nur in der Windows-App verfügbar.' });
    return runPowerShell(systemProfile, (error, result) => sendJson(response, error ? 500 : 200, error ? { ok: false, message: error.message } : { ok: true, profile: result }));
  }
  if (pathname === '/api/windows-tweaks/apply-selected') {
    if (!localPost(request)) return sendJson(response, 403, { ok: false, message: 'Nur lokale POST-Anfragen sind erlaubt.' });
    if (process.platform !== 'win32') return sendJson(response, 501, { ok: false, message: 'Windows-Tweaks sind nur verfügbar, wenn Nexus Tweaks unter Windows läuft.' });
    return readBody(request, (bodyError, body) => {
      const selection = Object.fromEntries(['gameMode', 'gameDvr', 'powerPlan', 'mouseAcceleration'].map(key => [key, Boolean(body && body[key])]));
      if (bodyError || !Object.values(selection).some(Boolean)) return sendJson(response, 400, { ok: false, message: 'Wähle mindestens eine Einstellung aus.' });
      runPowerShell(applyTweaks, (error, result) => sendJson(response, error ? 500 : 200, error ? { ok: false, message: error.message } : result), { NEXUS_TWEAK_SELECTION: JSON.stringify(selection) });
    });
  }
  if (pathname === '/api/windows-tweaks/apply' || pathname === '/api/windows-tweaks/restore') {
    if (!localPost(request)) return sendJson(response, 403, { ok: false, message: 'Nur lokale POST-Anfragen sind erlaubt.' });
    if (process.platform !== 'win32') return sendJson(response, 501, { ok: false, message: 'Windows-Tweaks sind nur verfügbar, wenn Nexus Tweaks unter Windows läuft.' });
    return runPowerShell(pathname.endsWith('/apply') ? applyTweaks : restoreTweaks, (error, result) => sendJson(response, error ? 500 : 200, error ? { ok: false, message: error.message } : result), { INPUTTUNE_GPU_BACKUP: gpuBackupPath });
  }
  if (pathname === '/api/windows-tweaks/gpu') {
    if (!localPost(request)) return sendJson(response, 403, { ok: false, message: 'Nur lokale POST-Anfragen sind erlaubt.' });
    if (process.platform !== 'win32') return sendJson(response, 501, { ok: false, message: 'GPU-Zuweisung ist nur verfügbar, wenn Nexus Tweaks unter Windows läuft.' });
    return readBody(request, (bodyError, body) => {
      const exe = body && typeof body.exe === 'string' ? body.exe.trim() : '';
      if (bodyError || !/^[A-Za-z]:\\\\.+\\.exe$/i.test(exe)) return sendJson(response, 400, { ok: false, message: 'Gib einen vollständigen lokalen Pfad zu einer .exe-Datei ein.' });
      runPowerShell(applyGpu, (error, result) => sendJson(response, error ? 400 : 200, error ? { ok: false, message: error.message } : result), { INPUTTUNE_GAME_EXE: exe, INPUTTUNE_GPU_BACKUP: gpuBackupPath });
    });
  }
  const staticPath = pathname === '/' ? '/index.html' : pathname;
  const target = path.resolve(root, `.${staticPath}`);
  if (!target.startsWith(root + path.sep)) { response.writeHead(403); response.end('Forbidden'); return; }
  fs.readFile(target, (error, content) => {
    if (error) { response.writeHead(error.code === 'ENOENT' ? 404 : 500); response.end('Not found'); return; }
    response.writeHead(200, { 'Content-Type': types[path.extname(target)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    response.end(content);
  });
}).listen(port, '127.0.0.1', () => console.log(`Nexus Tweaks: http://127.0.0.1:${port}`));

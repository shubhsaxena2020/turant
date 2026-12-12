# Stage launcher: local Turant brain (Sonnet 5.5 via 9Router) reachable from https://turant-app.vercel.app on any device.
# 1. starts the demo (visible brain window on 127.0.0.1:8791 + backup app on http://localhost:4400)
# 2. opens a Cloudflare quick tunnel to the brain only (never to 9Router; the 9Router key stays on this laptop)
# 3. points the turant-app Vercel project at the tunnel (TURANT_BRAIN_URL / TURANT_BRAIN_SECRET) and redeploys
# The brain's public routes require TURANT_BRAIN_SECRET (from %USERPROFILE%\.turant-brain.env). Close the tunnel window to cut public access.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$app = Join-Path $root 'prototype'

$line = Get-Content (Join-Path $env:USERPROFILE '.turant-brain.env') | Where-Object { $_ -match '^TURANT_BRAIN_SECRET=' } | Select-Object -First 1
$secret = ($line -replace '^TURANT_BRAIN_SECRET=', '').Trim()
if ($secret.Length -lt 24) { throw 'TURANT_BRAIN_SECRET in %USERPROFILE%\.turant-brain.env is missing or shorter than 24 characters.' }
$env:TURANT_BRAIN_SECRET = $secret
# Optional: the Kaggle GPU speech-to-text server (kaggle-speech\push.ps1). Without it the app uses in-browser speech.
$kaggleEnv = Join-Path $env:USERPROFILE '.turant-kaggle.env'
if (Test-Path $kaggleEnv) {
    foreach ($l in Get-Content $kaggleEnv) { if ($l -match '^(KAGGLE_SPEECH_KEY|KAGGLE_SPEECH_TOPIC)=(.+)$') { Set-Item "env:$($Matches[1])" $Matches[2].Trim() } }
}
# The laptop's own speech-to-text (Whisper large-v3-turbo on the Arc GPU): every phone and laptop on the site uses it.
$sttPy = 'C:\Users\shubh\Projects\clipping\.venv-asr\Scripts\python.exe'
$sttUp = $false; try { $sttUp = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 'http://127.0.0.1:8792/health').StatusCode -eq 200 } catch {}
if (!$sttUp -and $env:KAGGLE_SPEECH_KEY -and (Test-Path $sttPy)) {
    Write-Output 'Starting the speech-to-text server (Arc GPU) in a new window...'
    $p = Start-Process $sttPy -ArgumentList '-u', (Join-Path $PSScriptRoot 'local_stt.py') -WorkingDirectory $PSScriptRoot -WindowStyle Normal -PassThru
    Start-Sleep 1; try { $p.PriorityClass = 'BelowNormal' } catch {}
}

try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 5 'http://127.0.0.1:20128/v1/models' | Out-Null } catch { throw '9Router is not answering on 127.0.0.1:20128. Open 9Router first.' }

$brainUp = { try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 'http://127.0.0.1:8791/health').StatusCode -eq 200 } catch { $false } }
if (-not (& $brainUp)) {
    Write-Output 'Starting the demo (brain + backup app) in a new window...'
    Start-Process powershell -ArgumentList '-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'start-demo.ps1') -WorkingDirectory $app -WindowStyle Normal | Out-Null
    $deadline = (Get-Date).AddMinutes(4)
    while (-not (& $brainUp)) { if ((Get-Date) -gt $deadline) { throw 'The brain did not come up on 8791 within 4 minutes. Check the demo window.' }; Start-Sleep 3 }
} else { Write-Output 'Brain already running on 8791 (it must have been started by this script so it has the secret).' }

$cf = @('C:\Program Files (x86)\cloudflared\cloudflared.exe', 'C:\Program Files\cloudflared\cloudflared.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $cf) { $cf = (Get-Command cloudflared -ErrorAction Stop).Source }
$log = Join-Path $env:TEMP ("turant-tunnel-{0}.log" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
Write-Output 'Opening the Cloudflare tunnel to the brain in a new window (close that window to stop public access)...'
Start-Process $cf -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://127.0.0.1:8791', '--logfile', $log -WindowStyle Normal | Out-Null
$url = $null; $deadline = (Get-Date).AddMinutes(2)
while (-not $url) {
    if ((Get-Date) -gt $deadline) { throw "No tunnel address after 2 minutes. See $log" }
    Start-Sleep 2
    if (Test-Path $log) { $m = Select-String -Path $log -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -First 1; if ($m) { $url = $m.Matches[0].Value } }
}
Write-Output "Tunnel: $url"
$deadline = (Get-Date).AddMinutes(2)
while ($true) { try { if ((Invoke-WebRequest -UseBasicParsing -TimeoutSec 8 "$url/health").StatusCode -eq 200) { break } } catch {}; if ((Get-Date) -gt $deadline) { throw 'The tunnel address does not reach the brain yet.' }; Start-Sleep 3 }

Push-Location $app
# the Vercel CLI writes notices to stderr; PowerShell 5.1 would treat those as fatal under 'Stop'. Exit codes are checked instead.
$ErrorActionPreference = 'Continue'
try {
    Write-Output 'Pointing turant-app at the tunnel and redeploying (about 1 minute)...'
    foreach ($pair in @(@('TURANT_BRAIN_URL', $url), @('TURANT_BRAIN_SECRET', $secret))) {
        # exact bytes, no trailing newline (PowerShell pipes add CRLF to native stdin)
        $tmp = [IO.Path]::GetTempFileName()
        try {
            [IO.File]::WriteAllText($tmp, $pair[1])
            # update in place (env rm needs a human confirmation in newer CLIs); add only if it does not exist yet
            cmd /c "vercel env update $($pair[0]) --environment production --yes < `"$tmp`"" 2>&1 | Out-Null
            if ($LASTEXITCODE -ne 0) { cmd /c "vercel env add $($pair[0]) production --sensitive < `"$tmp`"" 2>&1 | Out-Null }
            if ($LASTEXITCODE -ne 0) { throw "Could not set $($pair[0]) on Vercel." }
        } finally { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
    }
    & vercel deploy --prod --yes 2>&1 | Select-String -Pattern 'Aliased|Error' | ForEach-Object { $_.Line }
} finally { Pop-Location }

$health = Invoke-RestMethod -TimeoutSec 15 'https://turant-app.vercel.app/api/chat'
if ($health.available) { Write-Output 'READY: https://turant-app.vercel.app is using the laptop brain on any device.' }
else { Write-Output 'WARNING: the site does not see the brain yet. The backup app at http://localhost:4400 still works on this laptop.' }

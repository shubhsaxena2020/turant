# Keep this console open during the demo. Ctrl+C stops the two children it started.
$ErrorActionPreference = 'Stop'
$app = Join-Path (Split-Path $PSScriptRoot) 'prototype'
$origin = 'http://localhost:4400'
$brainUrl = 'http://127.0.0.1:8791'
$key = [Environment]::GetEnvironmentVariable('NINEROUTER_API_KEY', 'User')
if (!$key) { throw 'Set NINEROUTER_API_KEY in the Windows user environment.' }
if (Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 4400,8791) {
    throw 'Port 4400 or 8791 is already in use. Check the existing demo window.'
}

function Wait-DemoHttp($url, $child, $check) {
    for ($i = 0; $i -lt 30; $i++) {
        if ($child.HasExited) { throw "Demo process exited before $url was ready." }
        try {
            $response = Invoke-WebRequest $url -Headers @{ Origin = $origin } -UseBasicParsing -TimeoutSec 2
            if (& $check $response) { return }
        } catch { }
        Start-Sleep -Milliseconds 250
    }
    throw "Timed out waiting for $url."
}

$router = 'http://127.0.0.1:20128/v1'
$model = 'cc/claude-sonnet-5-5'
$probe = @{ model = $model; stream = $false; max_tokens = 32; messages = @(@{role = 'user'; content = 'Reply with ready.'}) } | ConvertTo-Json -Depth 4
try {
    $answer = Invoke-RestMethod "$router/chat/completions" -Method Post -ContentType 'application/json' -Body $probe -Headers @{Authorization = "Bearer $key"} -TimeoutSec 40
    if (!$answer.choices[0].message.content) { throw 'Empty reply' }
} catch { throw 'The local 9Router did not return a model reply. Check 9Router and the user environment key.' }

$shellProcess = Get-Process -Id $PID
$priority = $shellProcess.PriorityClass
$affinity = $shellProcess.ProcessorAffinity
$saved = @{}
foreach ($name in 'NINEROUTER_API_KEY','NINEROUTER_URL','BRAIN_MODEL','BRAIN_PORT','GOMAXPROCS','RAYON_NUM_THREADS','JWT_SECRET') {
    $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
}
$brain = $null
$preview = $null
Push-Location $app
try {
    $shellProcess.PriorityClass = 'BelowNormal'
    # Limit child builds to at most two of the logical processors available to this shell.
    $mask = [int64]$affinity
    $first = $mask -band (-$mask)
    $rest = $mask -bxor $first
    $shellProcess.ProcessorAffinity = $first -bor ($rest -band (-$rest))
    $env:GOMAXPROCS = '2'
    $env:RAYON_NUM_THREADS = '2'
    $env:NINEROUTER_API_KEY = $key
    $env:NINEROUTER_URL = $router
    $env:BRAIN_MODEL = $model
    $env:BRAIN_PORT = '8791'
    $brain = Start-Process node -ArgumentList 'server.mjs','--demo' -WorkingDirectory $PSScriptRoot -WindowStyle Normal -PassThru
    Remove-Item Env:NINEROUTER_API_KEY
    Wait-DemoHttp "$brainUrl/v1/health" $brain { param($r) ($r.Content | ConvertFrom-Json).ok -eq $true }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'The demo build failed.' }
    # In-memory accounts and their sessions share the preview process's lifetime.
    if (!$env:JWT_SECRET -and !$env:DATABASE_URL) {
        $bytes = New-Object byte[] 48
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $random.GetBytes($bytes) } finally { $random.Dispose() }
        $env:JWT_SECRET = [Convert]::ToBase64String($bytes)
    }
    $preview = Start-Process node -ArgumentList 'node_modules/vite/bin/vite.js preview --host localhost --port 4400 --strictPort' -WorkingDirectory $app -WindowStyle Hidden -PassThru
    Wait-DemoHttp $origin $preview { param($r) $r.Content -match '<div id="root">' }
    Write-Host "Demo app: $origin"
    Write-Host "Local brain: $brainUrl (browser API under /v1)"
    Write-Host 'Hosted app: https://turant-app.vercel.app (requires the client with local brain support)'
    Write-Host 'Press Ctrl+C here to stop this demo.'
    Wait-Process -Id $preview.Id
} finally {
    foreach ($child in @($preview, $brain)) {
        if ($child -and !$child.HasExited) { Stop-Process -InputObject $child }
    }
    foreach ($name in $saved.Keys) { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
    $shellProcess.ProcessorAffinity = $affinity
    $shellProcess.PriorityClass = $priority
    Pop-Location
}

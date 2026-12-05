# Starts Turant's conversation brain (brain/server.mjs) with the settings in %USERPROFILE%\.turant-brain.env
# (TURANT_BRAIN_SECRET, NINEROUTER_URL, BRAIN_MODEL, BRAIN_PORT; NINEROUTER_API_KEY comes from the user environment).
# Restarts it if it stops, and keeps its Funnel route (:8443) in place. Logs to %USERPROFILE%\.turant-brain.log. Run at logon by the "TurantBrain" scheduled task.
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $env:USERPROFILE '.turant-brain.env'
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*([A-Z0-9_]+)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') }
}
if (-not $env:NINEROUTER_API_KEY) { $env:NINEROUTER_API_KEY = [Environment]::GetEnvironmentVariable('NINEROUTER_API_KEY', 'User') }
$server = Join-Path $PSScriptRoot 'server.mjs'
$log = Join-Path $env:USERPROFILE '.turant-brain.log'
# Idempotent: only one supervisor per user (a named mutex), and it does not start a second brain if the port is taken.
$mutex = New-Object System.Threading.Mutex($false, 'Local\TurantBrainSupervisor')
if (-not $mutex.WaitOne(0)) { Write-Output 'TurantBrain: a supervisor is already running'; exit 0 }
$port = if ($env:BRAIN_PORT) { [int]$env:BRAIN_PORT } else { 8791 }
# The site reaches the brain through a Tailscale Funnel route (public :8443 -> this port). On 5 Dec it vanished and the
# site lost its brain, so the supervisor re-adds it when missing. Only this route is touched; :443 (9Router) is left alone.
$funnelLog = Join-Path $env:USERPROFILE '.turant-brain-funnel.log'
# 5 Dec, Shubh: the Funnel route is dropped for security until a private alternative exists. While this file exists the
# supervisor only keeps the brain alive and never touches Tailscale. Delete the file to bring the re-add back.
$funnelOff = Join-Path $env:USERPROFILE '.turant-funnel-off'
function Confirm-FunnelRoute {
  if (Test-Path $funnelOff) { return }
  try {
    $status = (& tailscale funnel status 2>&1) -join "`n"
    if ($status.Contains(':8443 (Funnel on)') -and $status.Contains("proxy http://127.0.0.1:$port")) { return }
    $out = (& tailscale funnel --bg --https=8443 "http://127.0.0.1:$port" 2>&1) -join ' '
    Add-Content -Path $funnelLog -Value "$(Get-Date -Format o) funnel :8443 was missing, re-added: $out"
  } catch {
    Add-Content -Path $funnelLog -Value "$(Get-Date -Format o) funnel check failed: $_"
  }
}
$lastFunnelCheck = [datetime]::MinValue
while ($true) {
  if (((Get-Date) - $lastFunnelCheck).TotalSeconds -ge 60) { Confirm-FunnelRoute; $lastFunnelCheck = Get-Date }
  if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
    # something already serves the port (a brain started by hand): watch it instead of starting another
    Start-Sleep -Seconds 15
    continue
  }
  $p = Start-Process -FilePath 'node' -ArgumentList "`"$server`"" -NoNewWindow -PassThru -RedirectStandardOutput $log -RedirectStandardError "$log.err"
  try { $p.PriorityClass = 'BelowNormal' } catch { }
  # Wait in 15 s steps, not one blocking WaitForExit(): the Funnel check must keep running while this brain is up
  # (5 Dec: the :8443 route vanished at ~17:52 and was never re-added, because the loop sat here since 06:37).
  while (-not $p.WaitForExit(15000)) {
    if (((Get-Date) - $lastFunnelCheck).TotalSeconds -ge 60) { Confirm-FunnelRoute; $lastFunnelCheck = Get-Date }
  }
  Start-Sleep -Seconds 5
}

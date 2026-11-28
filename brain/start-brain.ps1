# Starts Turant's conversation brain (brain/server.mjs) with the settings in %USERPROFILE%\.turant-brain.env
# (TURANT_BRAIN_SECRET, NINEROUTER_URL, BRAIN_MODEL, BRAIN_PORT; NINEROUTER_API_KEY comes from the user environment).
# Restarts it if it stops. Logs to %USERPROFILE%\.turant-brain.log. Run at logon by the "TurantBrain" scheduled task.
$ErrorActionPreference = 'Stop'
$envFile = Join-Path $env:USERPROFILE '.turant-brain.env'
foreach ($line in Get-Content $envFile) {
  if ($line -match '^\s*([A-Z0-9_]+)=(.*)$') { [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process') }
}
if (-not $env:NINEROUTER_API_KEY) { $env:NINEROUTER_API_KEY = [Environment]::GetEnvironmentVariable('NINEROUTER_API_KEY', 'User') }
$server = Join-Path $PSScriptRoot 'server.mjs'
$log = Join-Path $env:USERPROFILE '.turant-brain.log'
while ($true) {
  $p = Start-Process -FilePath 'node' -ArgumentList "`"$server`"" -NoNewWindow -PassThru -RedirectStandardOutput $log -RedirectStandardError "$log.err"
  try { $p.PriorityClass = 'BelowNormal' } catch { }
  $p.WaitForExit()
  Start-Sleep -Seconds 5
}

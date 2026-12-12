$envf = Join-Path $env:USERPROFILE '.turant-kaggle.env'
$cfg = @{}; Get-Content $envf | % { if ($_ -match '^([^=]+)=(.*)$') { $cfg[$Matches[1]] = $Matches[2] } }
$lines = (Invoke-WebRequest -UseBasicParsing "https://ntfy.sh/$($cfg.KAGGLE_SPEECH_TOPIC)/json?poll=1&since=10m").Content -split "`n" | ? { $_.Trim() }
if (-not $lines) { Write-Error 'no messages'; exit 1 }
$m = ($lines[-1] | ConvertFrom-Json).message
if ($m -like 'ERR:*') { Write-Output $m; exit 2 }
Write-Output $m

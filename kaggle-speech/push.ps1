$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$envf = Join-Path $env:USERPROFILE '.turant-kaggle.env'
if (-not (Test-Path $envf)) {
  $chars = [char[]](48..57 + 97..122)
  $k = -join (1..32 | % { $chars | Get-Random }); $t = -join (1..24 | % { $chars | Get-Random })
  Set-Content -Path $envf -Value "KAGGLE_SPEECH_KEY=$k`nKAGGLE_SPEECH_TOPIC=$t" -Encoding ascii
}
$cfg = @{}; Get-Content $envf | % { if ($_ -match '^([^=]+)=(.*)$') { $cfg[$Matches[1]] = $Matches[2] } }
$tmp = Join-Path $env:TEMP ("turant-kaggle-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $tmp | Out-Null
try {
  $src = (Get-Content (Join-Path $here 'server.template.py') -Raw).Replace('__KEY__', $cfg.KAGGLE_SPEECH_KEY).Replace('__TOPIC__', $cfg.KAGGLE_SPEECH_TOPIC)
  [IO.File]::WriteAllText((Join-Path $tmp 'server.py'), $src, (New-Object Text.UTF8Encoding $false))
  Copy-Item (Join-Path $here 'kernel-metadata.json') $tmp
  python -m kaggle kernels push -p $tmp
} finally { Remove-Item -Recurse -Force $tmp }

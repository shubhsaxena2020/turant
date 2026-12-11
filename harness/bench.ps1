param([switch]$FreshAudio, [switch]$FreshLive, [switch]$FreshJudge)
$ErrorActionPreference = 'Stop'
$process = Get-Process -Id $PID
$process.PriorityClass = 'BelowNormal'
$cores = [Math]::Max(1, [Math]::Min(4, [Math]::Floor([Environment]::ProcessorCount * .6)))
$process.ProcessorAffinity = [intptr]([int64][Math]::Pow(2, $cores) - 1)
$env:OMP_NUM_THREADS = '2'
$env:OPENBLAS_NUM_THREADS = '2'
$env:RAYON_NUM_THREADS = '2'
$env:TZ = 'Asia/Kolkata'
function Run($program, [string[]]$arguments) {
    & $program @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program failed with exit code $LASTEXITCODE" }
}
Push-Location $PSScriptRoot
try {
    Run node @('scenarios/manifest.mjs')
    if ($FreshAudio) {
        if (!$env:VOICE_OV_MODEL) { throw 'Set VOICE_OV_MODEL to the OpenVINO model directory.' }
        $audioPython = if ($env:VOICE_AUDIO_PYTHON) { $env:VOICE_AUDIO_PYTHON } else { 'python' }
        Run $audioPython @('voice_audio.py','scenarios/manifest.json','scenarios/transcripts.json')
        Run python @('bench_whisper.py')
    }
    if ($FreshLive -or !(Test-Path 'reports/voice-live.json')) { Run node @('bench-live.mjs') }
    Run python @('bench_browser.py','--output','reports/voice-browser.json')
    if ($FreshJudge) { Run node @('bench-judge.mjs','--fresh') }
    else { Run node @('bench-judge.mjs') }
    Run node @('run_eval.mjs','--name','voice_after','--transcripts','transcripts_lv3')
    Run node @('run_eval.mjs','--name','voice_blind_after','--transcripts','transcripts_lv3','--cases','corpus/blind.jsonl','--plan','plan_blind.json')
    Run node @('score-voice.mjs')
    Write-Host 'Wrote harness/SCORECARD.md and harness/SCORECARD.json'
} finally {
    Pop-Location
}

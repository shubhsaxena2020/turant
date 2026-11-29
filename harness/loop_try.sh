#!/usr/bin/env bash
# Re-decode the clips whose in-page transcript got stuck in a loop, with the app's loop retry (asrloop.ts). bash loop_try.sh
set -u
cd "$(dirname "$0")"
MODELS=../prototype/public/models/turant
for p in plan_dev4_hienmr plan_unseen_hienmr plan_noise_hienmr; do
  node asr_wbase.mjs --plan $p.json --tiers all --threads 1 --loop-retry --model Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX --out transcripts_swift_loop
done
for p in plan_kn plan_unseen_kn; do
  node asr_wbase.mjs --plan $p.json --tiers all --threads 1 --loop-retry --local $MODELS --model whisper-kannada-base-onnx --out transcripts_knbase_loop
done
echo "loop retry done"

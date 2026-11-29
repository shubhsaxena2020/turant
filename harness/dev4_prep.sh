#!/usr/bin/env bash
# Experiment: the app's audio clean-up (--prep) on dev set 4, half A only, into *_prep transcript folders.
set -u
cd "$(dirname "$0")"
MODELS=../prototype/public/models/turant
H=${1:-A}
node asr_wbase.mjs --prep --plan plan_dev4${H}_hienmr.json --tiers dev4 --threads 1 --model Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX --out transcripts_swift_prep
node asr_wbase.mjs --prep --plan plan_dev4${H}_bn.json --tiers dev4 --threads 1 --model shamim1122/whisper-small-bangla-onnx --out transcripts_bnsmall_prep
node asr_wbase.mjs --prep --plan plan_dev4${H}_te.json --tiers dev4 --threads 1 --local $MODELS --model whisper-telugu-base-onnx --out transcripts_tebase_prep
node asr_wbase.mjs --prep --plan plan_dev4${H}_kn.json --tiers dev4 --threads 1 --local $MODELS --model whisper-kannada-base-onnx --out transcripts_knbase_prep
node asr_wbase.mjs --prep --plan plan_dev4${H}_ta.json --tiers dev4 --threads 1 --local $MODELS --model whisper-tamil-small-onnx --out transcripts_tasmall_prep
echo "prep $H done"

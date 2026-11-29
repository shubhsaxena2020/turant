#!/usr/bin/env bash
# Dev set 7 through the models the app actually runs in the page (one after another, 1 thread each, to keep the laptop under its CPU cap).
set -u
cd "$(dirname "$0")"
MODELS=../prototype/public/models/turant
node asr_wbase.mjs --plan plan_dev7_hienmr.json --tiers dev7 --threads 1 --model Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX --out transcripts_swift
node asr_wbase.mjs --plan plan_dev7_bn.json --tiers dev7 --threads 1 --model shamim1122/whisper-small-bangla-onnx --out transcripts_bnsmall
node asr_wbase.mjs --plan plan_dev7_te.json --tiers dev7 --threads 1 --local $MODELS --model whisper-telugu-base-onnx --out transcripts_tebase
node asr_wbase.mjs --plan plan_dev7_kn.json --tiers dev7 --threads 1 --local $MODELS --model whisper-kannada-base-onnx --out transcripts_knbase
node asr_wbase.mjs --plan plan_dev7_ta.json --tiers dev7 --threads 1 --local $MODELS --model whisper-tamil-small-onnx --out transcripts_tasmall
echo "in-page dev7 done"

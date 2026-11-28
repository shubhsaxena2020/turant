#!/usr/bin/env bash
# Dev set 4 through the models the app actually runs in the page (one after another, 1 thread each, to keep the laptop under its CPU cap).
set -u
cd "$(dirname "$0")"
MODELS=../prototype/public/models/turant
node asr_wbase.mjs --plan plan_dev4_hienmr.json --tiers dev4 --threads 1 --model Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX --out transcripts_swift
node asr_wbase.mjs --plan plan_dev4_bn.json --tiers dev4 --threads 1 --model shamim1122/whisper-small-bangla-onnx --out transcripts_bnsmall
node asr_wbase.mjs --plan plan_dev4_te.json --tiers dev4 --threads 1 --local $MODELS --model whisper-telugu-base-onnx --out transcripts_tebase
node asr_wbase.mjs --plan plan_dev4_kn.json --tiers dev4 --threads 1 --local $MODELS --model whisper-kannada-base-onnx --out transcripts_knbase
node asr_wbase.mjs --plan plan_dev4_ta.json --tiers dev4 --threads 1 --local $MODELS --model whisper-tamil-small-onnx --out transcripts_tasmall
echo "in-page dev4 done"

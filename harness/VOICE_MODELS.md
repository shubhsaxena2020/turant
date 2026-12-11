# ASR models and domain prompt decision

| Speech | Selected browser weights | License and measured selection evidence |
| --- | --- | --- |
| Hindi, Hinglish, Indian English | Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX | Apache-2.0. The earlier matched clean tests scored Hindi 90.0% and Indian English 75.0% fully correct, versus 13.8% and 50.0% on stock base. [Converted weights](https://huggingface.co/Hirecentive-D3l/Whisper-Hindi2Hinglish-Swift-ONNX) |
| Marathi | Same Swift weights | Apache-2.0. The prior Marathi-specific challenger reduced unseen completion from 42.5% to 16.3%. |
| Bengali | shamim1122/whisper-small-bangla-onnx | Apache-2.0. The earlier clean comparison was 36.3% versus 5.0% for stock base. [Converted weights](https://huggingface.co/shamim1122/whisper-small-bangla-onnx) |
| Telugu, Kannada | Self-served q8 conversions of vasista22 base | Apache-2.0. Earlier clean comparison was 68.8% and 50.0%. Larger Kannada did not improve unseen completion. [Telugu](https://huggingface.co/vasista22/whisper-telugu-base) · [Kannada](https://huggingface.co/vasista22/whisper-kannada-base) |
| Tamil | Self-served q8 conversion of vasista22 small | Apache-2.0. Earlier clean comparison was 47.5% versus 6.3%. [Tamil](https://huggingface.co/vasista22/whisper-tamil-small) |
| Stock fallback | onnx-community/whisper-base | Converted card lists Apache-2.0, upstream OpenAI weights MIT. [ONNX](https://huggingface.co/onnx-community/whisper-base) · [upstream](https://github.com/openai/whisper) |
| Archived evaluation | OpenVINO/whisper-large-v3-int8-ov | Conversion card lists Apache-2.0. [Model](https://huggingface.co/OpenVINO/whisper-large-v3-int8-ov) |
| Fresh GPU evaluation | OpenVINO/whisper-large-v3-turbo-int8-ov | MIT. [Model](https://huggingface.co/OpenVINO/whisper-large-v3-turbo-int8-ov) |

The browser uses the OS recognition service first. Its underlying model/version is opaque. The specialized large ONNX files for Telugu, Kannada and Tamil are absent from this checkout. Local browser use therefore depends on provisioning those assets or downloading the stock fallback.

Six newly synthesized development stories (two Hindi, three English, one Hinglish) were decoded sequentially on the Intel GPU using identical audio, language tokens and weights. The second decode supplied a real OpenVINO `initial_prompt` containing UPI, UTR, banks, 1930, OTP and Hindi number words. WER went from 27.71% to 27.11%, while CER rose from 26.28% to 26.58%. Raw texts, audio digests and individual timings are in `reports/voice-prompt.json`. The first unprompted run includes warm-up. The blind references were excluded.

The prompt is available for reproducible experiments through `voice_audio.py --prompt-test`. The mixed result, earlier Hindi field regression and lack of native prompt_ids support in Transformers.js 3.8.1 did not justify enabling it for browser users. Browser language selection follows the measured language-specific comparisons above.

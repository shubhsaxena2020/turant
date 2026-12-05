# Voice-call eval dev_r10

correct 11 · honest-degrade 2 · wrong 0 (of 13) · tool choice 13/13 · median first audible word 1235 ms (no lookup: 1238 ms; may be the short 'Okay.') · median first answer text 12707 ms · median speech recognition 3400 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | correct | Hi, turant, who are you and what can you do? |  | 1232 ms |  |
| web | degrade | What is the latest news about UPI fraud in India this week? | web_search | 1243 ms | fact, sources, notDegraded |
| deep | degrade | Can you research properly what BRBI rules say about getting money back | deep_research | 1230 ms | fact, sources, notDegraded |
| helpline | correct | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1234 ms |  |
| report-hi | correct | Kal shaam saat baje customer care ke naam se call aaya, Anidisk downlo | note_report | 1241 ms |  |
| guide | correct | What exactly should I say when I call 1 9 03:01? | turant_guide | 1238 ms |  |
| bargein | correct | Stop. Just tell me the cyber fraud helpline number. |  | 1240 ms |  |
| two-hello | correct | Hello turant, I just opened this. What can you actually help me with? |  | 1235 ms |  |
| two-otp | correct | Someone from my bank called me just now. Should I tell them the OTP th |  | 1238 ms |  |
| two-kotak | correct | Money went out of my Kotak account without my permission. What is Kota | bank_helpline, note_report | 1235 ms |  |
| two-steps | correct | I lost 8000 rupees in a fake job scam an hour ago. What should I do in | note_report, turant_guide | 1253 ms |  |
| two-report-hi | correct | Mujhe bijli bill ke naam se ek SMS aaya tha. Link kholne ke baad mere  | note_report, turant_guide | 1234 ms |  |
| two-parcel | correct | My mother keeps getting calls about a parcel stuck in customs. Is this |  | 1233 ms |  |

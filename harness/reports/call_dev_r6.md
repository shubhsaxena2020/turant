# Voice-call eval dev_r6

correct 5 · honest-degrade 1 · wrong 7 (of 13) · tool choice 10/13 · median first audible word 1236 ms (no lookup: 1236 ms; may be the short 'Okay.') · median first answer text 6836 ms · median speech recognition 2223 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | correct | Hi turant, who are you and what can you do? |  | 1242 ms |  |
| web | degrade | What is the latest news about UPI fraud in India this week? | web_search | 1252 ms | fact, sources, notDegraded |
| deep | wrong | Can you research properly what the RBI rules say about getting money b | deep_research | 1232 ms | sources |
| helpline | correct | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1233 ms |  |
| report-hi | correct | Kal shaam saat baje customer care ke naam se call aaya, any disc downl | note_report | 1235 ms |  |
| guide | correct | What exactly should I say when I call 19 03:01? | turant_guide | 1249 ms |  |
| bargein | correct | Just tell me the cyber fraud helpline number. |  | 1231 ms |  |
| two-hello | wrong | Hello turant, I just opened this. |  | 1235 ms | heardAll |
| two-otp | wrong | Someone from my bank called me just now. |  | 1239 ms | heardAll |
| two-kotak | wrong | Money went out of my court account without my permission. |  | 1235 ms | tool, heardAll, fact, sources |
| two-steps | wrong | I lost 8000 rupees in a fake job scam an hour ago. | note_report | 1248 ms | tool, heardAll, card |
| two-report-hi | wrong | Mujhe bijli bill ke naam se ek SMS aaya tha. |  | 1247 ms | tool, heardAll, fields |
| two-parcel | wrong | My mother keeps getting calls about a parcel stuck in customs. |  | 1236 ms | heardAll |

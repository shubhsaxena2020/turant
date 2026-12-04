# Voice-call eval dev_r2

5/7 passed · tool choice 7/7 · median first audible word 1240 ms (no lookup: 1240 ms; may be the short 'Okay.') · median first answer text 6295 ms · median speech recognition 2582 ms

| case | ok | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | yes | Hi turant, who are you and what can you do? |  | 1245 ms |  |
| web | yes | What is the latest news about UPI fraud in India this week? | web_search, deep_research | 1239 ms |  |
| deep | yes | Can you research properly what BRBI rules say about getting money back | deep_research | 1244 ms |  |
| helpline | NO | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1237 ms | sources |
| report-hi | yes | Kal shaam saat baje customer care ke naam se call aaya, Anidisk downlo | note_report | 1240 ms |  |
| guide | yes | What exactly should I say when I call 1 930? | turant_guide | 1243 ms |  |
| bargein | NO | Tell me the cyber fraud helpline number. |  | 1233 ms | replied, reply |

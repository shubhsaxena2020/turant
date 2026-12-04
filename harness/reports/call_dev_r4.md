# Voice-call eval dev_r4

correct 3 · honest-degrade 1 · wrong 3 (of 7) · tool choice 7/7 · median first audible word 1240 ms (no lookup: 1232 ms; may be the short 'Okay.') · median first answer text 5888 ms · median speech recognition 2728 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | correct | Hi turant, who are you and what can you do? |  | 1245 ms |  |
| web | degrade | What is the latest news about UPI fraud in India this week? | web_search | 1255 ms | fact, sources, notDegraded |
| deep | wrong | Can you research properly what the RBI rules say about getting money b | deep_research | 1244 ms | sources |
| helpline | wrong | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1240 ms | fact |
| report-hi | correct | Kal shaam saat baje customer care ke naam se call aaya, Anidus downloa | note_report | 1232 ms |  |
| guide | correct | What exactly should I say when I call 1 930? | turant_guide | 1235 ms |  |
| bargein | wrong | Stop. |  | 1232 ms | reply |

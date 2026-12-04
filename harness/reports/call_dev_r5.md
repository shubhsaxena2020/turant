# Voice-call eval dev_r5

correct 4 · honest-degrade 2 · wrong 1 (of 7) · tool choice 6/7 · median first audible word 1235 ms (no lookup: 1235 ms; may be the short 'Okay.') · median first answer text 3675 ms · median speech recognition 2678 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | correct | Hi turant, who are you and what can you do? |  | 1244 ms |  |
| web | degrade | What is the latest news about UPI fraud in India this week? | web_search | 1234 ms | sources, notDegraded |
| deep | degrade | Can you research properly what BRBI rules say about getting money back | deep_research | 1239 ms | fact, sources, notDegraded |
| helpline | correct | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1234 ms |  |
| report-hi | correct | Kal shaam saat baje customer care ke naam se call aaya, Anidisk downlo | note_report | 1235 ms |  |
| guide | wrong | What exactly should I say when I call 19 03:01? |  | 1231 ms | tool, replied |
| bargein | correct | Stop. Just tell me the cyber fraud helpline number. |  | 1240 ms |  |

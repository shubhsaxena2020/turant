# Voice-call eval dev_r3

5/7 passed · tool choice 6/7 · median first audible word 1234 ms (no lookup: 1233 ms; may be the short 'Okay.') · median first answer text 6036 ms · median speech recognition 2469 ms

| case | ok | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | yes | Hi turant, who are you and what can you do? |  | 1232 ms |  |
| web | yes | What is the latest news about UPI fraud in India this week? | web_search, deep_research | 1236 ms |  |
| deep | yes | Can you research properly what the RBI rules say about getting money b | deep_research | 1238 ms |  |
| helpline | NO | What is the official SBI number to block my debit card after a fraud? | bank_helpline | 1234 ms | sources |
| report-hi | yes | Kal shaam saat baje customer care ke naam se call aaya, any desk downl | note_report | 1240 ms |  |
| guide | yes | What exactly should I say when I call 1 930? | turant_guide | 1233 ms |  |
| bargein | NO |  |  | - ms |  error: page.waitForFunction: Timeout 120000ms exceeded. |

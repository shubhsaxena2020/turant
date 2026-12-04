# Voice-call eval dev_r1

2/7 passed · tool choice 5/7 · median first audible word 6597 ms (no lookup: 6597 ms) · median speech recognition -746 ms

| case | ok | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| plain | yes | Hi turant, who are you and what can |  | 4426 ms |  |
| web | yes | What is the latest news about UPI fraud in India this week? | web_search, web_search, deep_research | 9828 ms |  |
| deep | NO | Can you research properly what we are? |  | 9831 ms | tool, reply, sources |
| helpline | NO | What is the official SBI number? | bank_helpline | 4638 ms | sources |
| report-hi | NO | Kal shaam saat baje customer ke | note_report | 6597 ms | fields |
| guide | NO | What exactly should I say when I call 19 03:01? |  | 87223 ms | tool, replied |
| bargein | NO | Explain all the common UPI |  | 5343 ms | reply, bargeIn error: page.waitForSelector: Timeout 60000ms exceeded.
Call log:
[ |

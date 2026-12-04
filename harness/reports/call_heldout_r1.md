# Voice-call eval heldout_r1

correct 3 · honest-degrade 1 · wrong 2 (of 6) · tool choice 5/6 · median first audible word 1238 ms (no lookup: 1237 ms; may be the short 'Okay.') · median first answer text 4624 ms · median speech recognition 2259 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| h-plain | wrong | Hello, can you hear me? |  | 1234 ms | reply |
| h-web | degrade | Search the web, what has RBI announced recently about digital payment  | web_search | 1238 ms | sources, notDegraded |
| h-deep | wrong | I want a careful answer with sources. |  | 1237 ms | tool, fact, sources |
| h-helpline | correct | Give me HDFC bank's official customer care number for reporting fraud. | bank_helpline | 1250 ms |  |
| h-report-hi | correct | Mere saath fraud hua hai. Aaj subah das baje kisi ne PhonePePe QR code | note_report | 1242 ms |  |
| h-guide | correct | Can you write a message to warn my family about this? | turant_guide | 1257 ms |  |

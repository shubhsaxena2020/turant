# Voice-call eval heldout2_r1

correct 3 · honest-degrade 1 · wrong 3 (of 7) · tool choice 6/7 · median first audible word 1239 ms (no lookup: 1239 ms; may be the short 'Okay.') · median first answer text 9424 ms · median speech recognition 3494 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| h2-intro | correct | Hi, my uncle told me about you. How exactly can you help someone who g |  | 1233 ms |  |
| h2-helpline | wrong | I think my SSI debit card details were stolen. Which number should I c | bank_helpline | 1244 ms | fact |
| h2-report-hi | wrong | Kal raat kisi ne khud ko bank ka avastha bata kar phone kiya. Usne OTP | note_report | 1238 ms | heardAll |
| h2-golden | wrong | 20 minutes ago, I paid 4000 rupees to a fake electricity board number. | note_report | 1244 ms | tool, heardAll, card |
| h2-otp | correct | A delivery agent is asking me to read out a code that just came on my  |  | 1239 ms |  |
| h2-web | degrade | Search the internet for me. What is the official website for reporting | web_search | 1239 ms | sources, notDegraded |
| h2-bargein | correct | Stop there. What number do I call to report it? |  | 1242 ms |  |

# Voice-call eval two_base

correct 3 · honest-degrade 0 · wrong 3 (of 6) · tool choice 3/6 · median first audible word 1236 ms (no lookup: 1236 ms; may be the short 'Okay.') · median first answer text 3855 ms · median speech recognition -3542 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| two-hello | correct | Hello turant, I just opened this. |  | 1235 ms |  |
| two-otp | correct | Someone from my bank called me just now. |  | 1235 ms |  |
| two-kotak | wrong | Money went out of my court account without my permission. |  | 1243 ms | tool, fact, sources |
| two-steps | wrong | I lost 8000 rupees in a fake job scam an hour ago. | note_report | 1239 ms | tool, card |
| two-report-hi | wrong | Mujhe bijli bill ke naam se ek SMS aaya tha. |  | 1240 ms | tool, fields |
| two-parcel | correct | My mother keeps getting calls about a parcel stuck in customs. |  | 1236 ms |  |

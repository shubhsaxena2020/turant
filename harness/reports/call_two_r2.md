# Voice-call eval two_r2

correct 4 · honest-degrade 0 · wrong 2 (of 6) · tool choice 5/6 · median first audible word 1235 ms (no lookup: 1236 ms; may be the short 'Okay.') · median first answer text 3599 ms · median speech recognition 2926 ms

| case | outcome | heard | tools | first word | failed checks |
|---|---|---|---|---|---|
| two-hello | correct | Hello turant, I just opened this. What can you actually help me with? |  | 1235 ms |  |
| two-otp | correct | Someone from my bank called me just now. Should I tell them the OTP th |  | 1244 ms |  |
| two-kotak | correct | Money went out of my Kotak account without my permission. What is Kota | bank_helpline, note_report | 1234 ms |  |
| two-steps | wrong | I lost 8000 rupees in a fake job scam an hour ago. What should I do in | note_report | 1236 ms | tool, card |
| two-report-hi | correct | Mujhe bijli bill ke naam se ek SMS aaya tha. Link kholne ke baad mere  | note_report | 1242 ms |  |
| two-parcel | wrong | My mother keeps getting calls about a parcel stuck in customs. Is this |  | 1235 ms | replied, reply |

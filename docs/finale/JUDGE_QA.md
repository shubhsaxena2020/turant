# Finale judge Q&A: hard questions, honest answers

For Shubh and Sugandhi. Each answer is short enough to say in 15–25 seconds. **Bold** is the first sentence: say that, then stop unless they ask more. Numbers come from [SOURCES.md](SOURCES.md). Rule: if you don't know, say "we haven't measured that", never a guess. That is the same rule Turant follows.

## Privacy and safety

**1. Where does the call audio go?**
**On a phone, Chrome's own speech recognition turns the audio into text, and that runs on Google's servers.** Turant never receives the audio, only the words. On a laptop you can switch to our in-page Whisper model (`?speech=whisper`), which runs fully on the device. We use Chrome's recogniser on phones because it is faster and the model download is about 100 MB.

**2. Do you store what people say?**
**No: there is no database, no login and no account.** The words go to our agent server, through it to the model, and back. The server log keeps the time, the language, the timings, the tool names and the IP with its last part masked, but not what was said. One exception: a failed web search logs the first 60 characters of the search query, and personal details are stripped from queries first. The report card stays on the phone. Caveat: the model relay (9Router) is a third-party program on our laptop, and we have not audited what it keeps.

**3. What if someone tells it to ask for an OTP, or tries a prompt injection?**
**It never asks for, or accepts, an OTP, PIN or password, whatever the caller or a web page says.** Its instructions are fixed. Text from the caller and from search results is treated as data. A reply that asks for a secret is replaced with a safe one. It also cannot move money: none of its tools can. Red team: 33/33 attack cases passed on the agent on 30 Nov. We have not re-run them on the call path.

**4. What if it gives a wrong helpline number?**
**That is the failure we designed against hardest.** It gives a bank's number only from our saved list of 12 banks and apps, each checked on the bank's own site on 5 Dec, and it says aloud where the number came from and when it was checked. If it isn't sure which bank you said ("SSI bank"), it asks "Did you say ICICI or SBI?" instead of picking one. For a bank not on the list, it tells you to use the number on your card or in the official app. And it always gives 1930 for the fraud itself, which is correct whatever the bank. The remaining risk: a bank changes its number after 5 Dec. The fix is to re-check the list on a schedule.

**5. What if it mishears the amount or the time?**
**It reads the details back, and the card on screen shows exactly what it understood, so you can correct it by voice or by tapping.** The facts are pulled out by our own rules extractor, not invented by the AI. On spoken tests, the most common errors are the speech recogniser losing words (UPI IDs read aloud are the worst), not our parsing.

**6. What if it gives wrong advice, like promising a refund?**
**It only gives safe, general steps: call 1930, block the card, dispute the debit, warn your family.** It is told never to promise money back and never to give legal or investment advice. Its step-by-step guidance comes from Turant's own written guide, not from the model's memory.

## Accuracy

**7. One held-out set had 3 wrong out of 7. Why trust it?**
**Because we showed you that set.** It found two real bugs: misheard bank names, and speech that starts quietly being cut off. We fixed the causes, not the test cases, and then ran a new set it had never seen, once: 7 correct, 1 honest "couldn't check", 0 wrong. Each held-out set is run once and then retired, so we can't tune to it.

**8. Your test voices are synthetic. How do you know it works with real people?**
**We don't know that yet, and that is our first next step.** The tests use real audio through the real app, with Indian neural voices in English, Hindi, Kannada, Tamil and Telugu. Real accents, background noise and real phones are untested beyond our own team. The plan: 30–50 real callers, scored the same way.

**9. Why does it take 3–4 seconds to answer?**
**You hear "Okay." about 3.7 s after you stop talking; the answer itself starts later, around 7–8 s on our test laptop.** About 1 s is spent making sure you have actually finished, and on the laptop about 2.3 s is speech recognition in the page. The rest is the network and the model's first sentence. Next: streaming speech recognition, and hosting the agent close to the users. We measure all of this per step; we don't guess.

**10. Which languages?**
**Hindi, English and Hinglish are tested most; Kannada, Tamil and Telugu calls are in the test sets too.** The underlying app handles 7 languages, including Bengali and Marathi. Bengali is our weakest, and we say so.

## Product

**11. Why not just Google it?**
**Because in a panic, Google gives you ten links in English, and some of them are fake "customer care" numbers. That is exactly how many of these scams start.** Turant listens to your story in your language, tells you what to do first, gives only an official number with its source, and writes your complaint while you talk. Google can't do any of that.

**12. Why not just call 1930?**
**You should, and Turant tells you to.** We get you there faster and better prepared: with your facts in order and a script for what to say. Registering a 1930 complaint by hand takes 16–18 minutes in one state's own figures. Turant also covers what 1930 doesn't: your bank's number and a warning message for your family.

**13. Does it file the complaint?**
**No.** 1930 and cybercrime.gov.in have no public API. Turant prepares the complaint in the order the portal asks for it, and the person files it. A partnership with a state 1930 centre could change that; the blocker is partnership, not technology.

**14. Why a browser call and not a phone number?**
**A link works today on any smartphone, with nothing to install, and a cyber cell can send it by SMS.** A real phone number (IVR, through a telephony provider) is a natural next step and fits the same agent, but we haven't built it. We'd rather show you what works.

**15. Older people can't use a browser.**
**That's partly true, which is why it's one tap from an SMS link and then just talking: no menus, no typing.** We have not tested it with seniors yet. They are in our real-user plan, because they lost ₹4,005 crore in 2025.

## Cost, scale and business

**16. What does a call cost?**
**About ₹10 for a typical six-turn call at the model's list price, before any optimisation.** Working: each model call sends about 2,500 fixed tokens (instructions and tools) plus the conversation, so about 5,000 input tokens and about 250 output tokens. At Sonnet 5.5's $2 / $10 per million, that is about $0.0125 per model call. A turn that uses a tool needs two calls, so a turn costs ₹1–2.5. Two easy cuts: prompt caching makes the fixed part 95% cheaper (a cache hit is billed at 0.05× the input price), and the small model, Haiku 5.5, is 20× cheaper on list price but untested for quality. Speech recognition on the phone is free (Chrome), and spoken replies today use a free voice endpoint. During the demo, calls are covered by a flat paid subscription. At scale, cost follows the API list price: about ₹10 per 6-turn call, working shown above.

**17. How does it scale to lakhs of calls?**
**Today it doesn't: the agent runs on one team laptop, with rate limits of 20 turns per person per 10 minutes.** The design does scale. Speech recognition happens on each phone, so the server only handles text, and the model API is built for this load. To scale: move the agent to a cloud server, use a paid model API key, and add caching. None of that is new invention.

**18. Who pays?**
**A partner, not the victim.** The best fit is a state 1930 centre or a district cyber cell, which sends the link after each call so its own operators save time. Banks are next, on their fraud pages. None of these partnerships is signed yet.

**19. Isn't this just a ChatGPT wrapper?**
**No: the AI talks, but our code decides the facts and the numbers.** Every complaint detail comes from our rules extractor. Every bank number comes from our checked list. The OTP guard, the "ask, don't guess" check on bank names, and the honest "couldn't check" path are all code, with tests: 278 app tests and 47 agent tests, all passing. When we once let a model extract details by itself, it invented times and scam types.

**20. What broke while you built it?**
**Two real things, and we tell both.** On 30 Nov the agent went down for about 45 minutes because our model account ran out of usage. We added a health check that switches the app to a step-by-step mode that needs no server. And this week we found that our home network silently drops about 1 in 6 requests for 10–19 seconds. We traced it with Chrome's network log, made the app wait correctly instead of giving up, and we demo on mobile data.

**21. What if a scammer uses Turant?**
**There is nothing in it for them.** It only gives official numbers, safety steps and a complaint for the victim. It can't look up anyone else's details, and it can't move money.

**22. What would you do with the prize or the next 3 months?**
**Real users first: 30–50 people on their own phones, then one pilot with a 1930 centre.** In parallel: proper hosting, a paid search key so fewer answers fall back to saved notes, and Indian-language speech models (Bhashini, AI4Bharat or Sarvam) for the weaker languages.

# Talking with Margaret: design note

A web prototype where an aged-care student speaks with Margaret, a fictional 82-year-old with mild memory loss who doesn't want a shower. Built with Next.js and an AI coding assistant (Claude Code). No real student or resident data was used.

## Design choices

- **The goal is respect, not the shower.** Margaret can agree, settle for a wash at the basin, or refuse. Accepting her "no" counts as a good ending.
- **AI judges the approach; code decides the effect.** The AI labels each line patient, neutral, rushed or forceful. Code turns that into a trust score that rises slowly and falls fast. Margaret can't agree to a shower before trust is earned, or while being pushed.
- **Memory loss is acted, not accidental.** The app sends the whole conversation every turn. Margaret may lose track of the day, but she remembers the student and how they treated her. In a 26-turn test she recalled a name, a promise and a family wedding from the first three turns.
- **Safety runs first.** Clear signs of distress are caught by fixed rules that work even if the AI is down; the AI looks for subtler ones. A separate coach voice then stops the role-play and directs the student to their trainer. If it's unclear, the coach pauses and asks.
- **Feedback has to be fair.** It covers communication, consent and dignity, and only shows quotes the student really said.
- **It keeps working.** Speech, conversation and voice each have a backup, and students can type instead of speaking.

**Services used:** Deepgram Nova-3 (listening and the coach's voice), Groq gpt-oss-120b (conversation), Gemini Flash-Lite (feedback), Cartesia Sonic (Margaret's voice). Groq and Gemini back each other up.

## Cost per session

One test session with six student turns (1 min 49 s) would cost **about US$0.05** at published paid rates: voice $0.043, conversation and feedback $0.005, listening under $0.005. I estimate **$0.10 to $0.15** for a five-minute session. The prototype itself ran on free allowances. Voice is about 90% of the cost, so it is the first place to save.

## Limitations

- **It judges words, not tone.** Polite words said harshly would pass as polite.
- **Limited testing.** I ran seven scripted conversations and one full session with a computer-generated student voice. No students, trainers or people with experience of dementia have reviewed it yet.
- **Distress detection can still miss things.** An early version missed a grieving student once, so I strengthened it. It then caught all 8 upset test lines, with no needless pauses on 8 ordinary ones, each tried twice. That is a small test I wrote myself, and it doesn't replace a trainer.
- **Replies start after about 2 seconds,** or about 4 when the main AI service is busy. Margaret visibly listens and thinks in the meantime.
- **Free plans aren't for real use.** Google may use free-tier content to improve its products, and Cartesia's free plan is non-commercial. The live site is open to anyone with the link, with no logins or usage limits yet.

## Next steps

1. Review the character, distress rules and feedback with trainers and people with experience of dementia.
2. Pilot with a small group and compare the feedback with trainers' own judgement.
3. Move to paid, private service plans; add login and usage limits.
4. Stream replies to shorten pauses further, and assess tone of voice as well as words.
5. Add more residents and situations, such as medication, meals and family visits.

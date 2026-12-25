# Talking with Margaret

Live site: https://margaret-roleplay.vercel.app (needs a passcode)

A voice role-play for aged-care students. Margaret is a fictional 82-year-old with mild memory loss who doesn't want a shower. The student talks with her, then gets short feedback on communication, consent and dignity.

## Run it

Needs Node 22.18 or newer.

1. `npm install`
2. Copy `.env.example` to `.env.local` and add your keys.
3. `npm run dev`, then open http://localhost:3000
4. Choose Margaret's voice at http://localhost:3000/voices and put its ID in `.env.local`.

Without keys it runs as a labelled scripted demo with typed input.

## How it works

| Step | Service | Backup |
|---|---|---|
| Student's speech to text | Deepgram Nova-3 | Groq Whisper, then typing |
| Judging the approach, and Margaret's reply | Groq gpt-oss-120b | Gemini 3.5 Flash-Lite, then 3.1 |
| Feedback at the end | Gemini 3.5 Flash-Lite | Gemini 3.1 Flash-Lite, then Groq |
| Margaret's voice | Cartesia Sonic 3.6 | Deepgram Aura-2, then the browser |
| Coach's voice | Deepgram Aura-2 | Cartesia, then the browser |

- **Trust** (`lib/engine.ts`): the AI labels how each line came across; code turns that into a score from 0 to 100. Margaret can't agree to a shower below 70, or while being rushed or forced.
- **Private worries** (`lib/prompts.ts`): Margaret has three reasons for avoiding the shower. The AI is given one at a time, and only once trust has grown.
- **Memory** (`lib/prompts.ts`): every turn includes the whole conversation (up to 40 student turns), how each line came across, and a list of facts and promises.
- **Speed** (`lib/llm.ts`, `app/api/warm`): Groq answers first; if it fails or takes over 1.2 seconds, Gemini starts too and the first good answer wins. Connections open while the student is still talking.
- **Touching her face** (`lib/touch.ts`): clicking Margaret's face without asking makes her pull away and object out loud. Each of the first four times lowers trust, and she remembers it.
- **Sound and movement** (`lib/sound.ts`, `components/Portrait.tsx`): Margaret's face and the sound bars follow the real volume. The light in her room follows her mood. The quiet room sound is made in code and goes silent while recording.
- **Distress** (`lib/safety.ts`): fixed phrases are checked first and work without AI. The AI looks for subtler signs. Clear distress ends the role-play; possible distress pauses it and asks.
- **Feedback** (`lib/llm.ts`): a quote is shown only if the student really said it.
- **Privacy**: the app stores nothing; the conversation lives in the browser tab. Audio and text do go to the services above, and Google may use free-tier content to improve its products. Use a paid tier before involving real students.

## Tests

- `npm test`: rules, safety phrases and service backups. No keys needed.
- `npm run scenarios`: seven conversations against the real AI, including rushed, forceful and distressed students. Uses up to 15 AI requests.
- `npm run distress`: checks the AI's own judgement of distress on 16 lines, twice each. Uses at least 32 AI requests.

## Known limits

- The public site has one shared passcode (`ACCESS_CODE`), not separate logins or usage limits. On Vercel it stays closed until a passcode is set.
- Cost figures use list prices in `lib/costs.ts`. Deepgram may charge more because the app opts out of its model training.
- Groq's free plan allows 100 replies a day and about four or five a minute. After that, replies come from Gemini and are slower.
- Cartesia's free plan is for non-commercial use.

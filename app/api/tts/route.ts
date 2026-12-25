import { deepgramKey } from "../../../lib/keys.ts";
import { fail } from "../../../lib/request.ts";
import type { Mood } from "../../../lib/types.ts";

/** Slower than normal speech throughout; slower still when she is upset. */
const DELIVERY: Record<Mood, { emotion: string; speed: number }> = {
  calm: { emotion: "calm", speed: 0.85 },
  content: { emotion: "content", speed: 0.88 },
  guarded: { emotion: "neutral", speed: 0.85 },
  anxious: { emotion: "scared", speed: 0.82 },
  annoyed: { emotion: "angry", speed: 0.9 },
  sad: { emotion: "sad", speed: 0.78 },
};

function cartesia(text: string, voice: string, delivery?: { emotion: string; speed: number }) {
  return fetch("https://api.cartesia.ai/tts/bytes", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.CARTESIA_API_KEY}`, "Cartesia-Version": "2026-08-14", "Content-Type": "application/json" },
    body: JSON.stringify({
      model_id: "sonic-3.6",
      transcript: text,
      voice: { id: voice },
      language: "en",
      output_format: { container: "mp3", sample_rate: 44100, bit_rate: 128000 },
      ...(delivery && { generation_config: delivery }),
    }),
    signal: AbortSignal.timeout(20_000),
  });
}

function deepgram(text: string, model: string) {
  return fetch(`https://api.deepgram.com/v1/speak?model=${model}&encoding=mp3&mip_opt_out=true`, {
    method: "POST",
    headers: { Authorization: `Token ${deepgramKey()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal: AbortSignal.timeout(20_000),
  });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim().slice(0, 700) : "";
  if (!text) return fail(400, "Nothing to say.");
  const mood: Mood = body.mood in DELIVERY ? body.mood : "calm";

  const attempts: [string, () => Promise<Response>][] = [];
  if (body.speaker === "coach") {
    // A clearly different voice, so nobody mistakes the coach for Margaret.
    if (deepgramKey()) attempts.push(["deepgram", () => deepgram(text, "aura-2-hyperion-en")]);
    if (process.env.CARTESIA_API_KEY) attempts.push(["cartesia", () => cartesia(text, "ef191366-f52f-447a-a398-ed8c0f2943a1")]);
  } else {
    // The voices page passes an ID to preview it.
    const voice = typeof body.voiceId === "string" && /^[\w-]{36}$/.test(body.voiceId) ? body.voiceId : process.env.CARTESIA_VOICE_ID;
    if (process.env.CARTESIA_API_KEY && voice) attempts.push(["cartesia", () => cartesia(text, voice, DELIVERY[mood])]);
    if (deepgramKey()) attempts.push(["deepgram", () => deepgram(text, "aura-2-theia-en")]);
  }
  for (const [name, call] of attempts) {
    try {
      const res = await call();
      if (res.ok) return new Response(res.body, { headers: { "Content-Type": "audio/mpeg", "X-Voice-Provider": name, "Cache-Control": "no-store" } });
      console.error("[tts]", name, res.status, (await res.text()).slice(0, 300));
    } catch (e) {
      console.error("[tts]", name, e instanceof Error ? e.message : e);
    }
  }
  return fail(503, "No voice service is available."); // the browser voice takes over
}

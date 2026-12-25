import { deepgramKey } from "../../../lib/keys.ts";
import { fail } from "../../../lib/request.ts";

const MAX_BYTES = 4_000_000;

async function deepgram(audio: ArrayBuffer, type: string): Promise<string> {
  const q = new URLSearchParams({ model: "nova-3", language: "en", smart_format: "true", mip_opt_out: "true" });
  q.append("keyterm", "Margaret");
  const res = await fetch(`https://api.deepgram.com/v1/listen?${q}`, {
    method: "POST",
    headers: { Authorization: `Token ${deepgramKey()}`, "Content-Type": type },
    body: audio,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`deepgram ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return data.results?.channels?.[0]?.alternatives?.[0]?.transcript ?? "";
}

async function groq(audio: ArrayBuffer, type: string): Promise<string> {
  const form = new FormData();
  form.append("file", new Blob([audio], { type }), type.includes("mp4") ? "speech.mp4" : "speech.webm");
  form.append("model", "whisper-large-v3-turbo");
  form.append("language", "en");
  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: form,
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`groq ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).text ?? "";
}

export async function POST(req: Request) {
  const type = req.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/")) return fail(415, "Expected audio.");
  const audio = await req.arrayBuffer();
  if (!audio.byteLength || audio.byteLength > MAX_BYTES) return fail(413, "That recording was empty or too long.");
  for (const [name, key, call] of [["deepgram", deepgramKey(), deepgram], ["groq", process.env.GROQ_API_KEY, groq]] as const) {
    if (!key) continue;
    try {
      return Response.json({ text: (await call(audio, type)).trim(), provider: name });
    } catch (e) {
      console.error("[stt]", e instanceof Error ? e.message : e);
    }
  }
  return fail(503, "I couldn't hear that. Try again, or type instead.");
}

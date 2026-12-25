import type { Feedback, FeedbackArea, LlmUsage, ModelTurn, Signal, Turn } from "./types.ts";
import { SIGNALS } from "./types.ts";

export interface LlmResult {
  json: Record<string, unknown>;
  usage: LlmUsage;
}

interface Request {
  system: string;
  input: string;
  schema: object;
  name: string;
}

export const hasLlm = () => Boolean(process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY);

async function post(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
  });
  if (!res.ok) throw new Error(`${new URL(url).host} ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function gemini({ system, input, schema }: Request, signal: AbortSignal, model: string): Promise<LlmResult> {
  const data = await post(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    { "x-goog-api-key": process.env.GEMINI_API_KEY!, "Api-Revision": "2026-05-20" },
    {
      model,
      store: false, // do not keep the conversation on Google's side
      system_instruction: system,
      input,
      response_format: { type: "text", mime_type: "application/json", schema },
    },
    signal,
  );
  const text = (data.steps ?? [])
    .filter((s: { type: string }) => s.type === "model_output")
    .flatMap((s: { content?: { type: string; text?: string }[] }) => s.content ?? [])
    .map((c: { text?: string }) => c.text ?? "")
    .join("");
  const u = data.usage ?? {};
  return {
    json: JSON.parse(text),
    usage: {
      provider: "gemini",
      inputTokens: u.total_input_tokens ?? 0,
      outputTokens: (u.total_output_tokens ?? 0) + (u.total_thought_tokens ?? 0),
    },
  };
}

async function groq({ system, input, schema, name }: Request, signal: AbortSignal): Promise<LlmResult> {
  const data = await post(
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    {
      model: "openai/gpt-oss-120b",
      reasoning_effort: "low",
      messages: [
        { role: "system", content: system },
        { role: "user", content: input },
      ],
      response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
    },
    signal,
  );
  return {
    json: JSON.parse(data.choices[0].message.content),
    usage: { provider: "groq", inputTokens: data.usage?.prompt_tokens ?? 0, outputTokens: data.usage?.completion_tokens ?? 0 },
  };
}

/**
 * Takes the first good answer. The next provider starts as soon as one fails,
 * or after `patience` ms if it is merely slow, so one busy service can't hold
 * up the conversation.
 */
export function firstAnswer<T>(calls: ((signal: AbortSignal) => Promise<T>)[], patience: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const stop = new AbortController();
    let next = 0, running = 0, settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = () => {
      clearTimeout(timer);
      if (settled || next >= calls.length) return;
      const call = calls[next++];
      running++;
      if (next < calls.length) timer = setTimeout(start, patience);
      call(stop.signal).then(
        (value) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(value);
          stop.abort();
        },
        (e) => {
          running--;
          if (settled) return;
          console.error("[llm]", e instanceof Error ? e.message : e);
          if (next < calls.length) start();
          else if (!running) { settled = true; reject(e); }
        },
      );
    };
    if (calls.length) start();
    else reject(new Error("No conversation provider is configured"));
  });
}

/**
 * "fast" is for live replies: Groq answers in about half a second. "careful" is
 * for feedback, where a short wait is fine and Groq's daily allowance is saved.
 */
export function askJson(req: Request, mode: "fast" | "careful" = "fast"): Promise<LlmResult> {
  const viaGroq = process.env.GROQ_API_KEY ? [(s: AbortSignal) => groq(req, s)] : [];
  const models = process.env.GEMINI_API_KEY ? new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]) : [];
  const viaGemini = [...models].map((m) => (s: AbortSignal) => gemini(req, s, m));
  return mode === "fast" ? firstAnswer([...viaGroq, ...viaGemini], 1200) : firstAnswer([...viaGemini, ...viaGroq], 5000);
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Strips stage directions such as *sighs* or (pauses), which would be read aloud. */
export function speakable(s: string): string {
  return s.replace(/\*[^*]*\*|\([^)]*\)|\[[^\]]*\]/g, " ").replace(/^\s*margaret:\s*/i, "").replace(/\s+/g, " ").trim();
}

const UNKIND: Signal[] = ["ignored_refusal", "threatened", "talked_down", "misled"];

export function parseTurn(j: Record<string, unknown>): ModelTurn {
  const signals = Array.isArray(j.signals) ? j.signals.filter((s): s is Signal => SIGNALS.includes(s as Signal)) : [];
  const judged = oneOf(j.approach, ["patient", "neutral", "rushed", "forceful"], "neutral");
  // Models differ on what counts as merely "neutral". Doing something respectful, and nothing unkind, is patient.
  const respectful = signals.length > 0 && !signals.some((s) => UNKIND.includes(s));
  return {
    distress: oneOf(j.distress, ["none", "possible", "clear"], "none"),
    approach: judged === "neutral" && respectful ? "patient" : judged,
    signals: [...new Set(signals)],
    outcome: oneOf(j.outcome, ["ongoing", "agreed_shower", "agreed_alternative", "refusal_respected"], "ongoing"),
    mood: oneOf(j.mood, ["calm", "content", "guarded", "anxious", "annoyed", "sad"], "guarded"),
    memory_note: text(j.memory_note, 120),
    reply: speakable(text(j.reply, 500)) || "Sorry, dear, I didn't catch that.",
  };
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Keeps a quote only if the student really said it. */
export function verifiedQuote(quote: string, history: Turn[]): string {
  const q = plain(quote);
  return q && history.some((t) => t.role === "student" && plain(t.text).includes(q)) ? quote.replace(/^["“]|["”]$/g, "") : "";
}

export function parseFeedback(j: Record<string, unknown>, history: Turn[]): Feedback {
  const area = (v: unknown): FeedbackArea => {
    const a = (v ?? {}) as Record<string, unknown>;
    return {
      rating: oneOf(a.rating, ["strong", "developing", "needs_work"], "developing"),
      strength: text(a.strength, 400),
      quote: verifiedQuote(text(a.quote, 300), history),
      next_time: text(a.next_time, 400),
    };
  };
  const communication = area(j.communication);
  // Rushing or forcing her at any point rules out the top rating, however well it ended.
  const pressured = history.some((t) => t.approach === "rushed" || t.approach === "forceful");
  if (pressured && communication.rating === "strong") communication.rating = "developing";
  return { summary: text(j.summary, 500), communication, consent: area(j.consent), dignity: area(j.dignity) };
}

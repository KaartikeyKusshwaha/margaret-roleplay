import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { firstAnswer } from "../lib/llm.ts";
import { POST as turnRoute } from "../app/api/turn/route.ts";
import { POST as ttsRoute } from "../app/api/tts/route.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of ["GEMINI_API_KEY", "GROQ_API_KEY", "CARTESIA_API_KEY", "CARTESIA_VOICE_ID", "DEEPGRAM_API_KEY"]) delete process.env[k];
});
console.error = () => {};

const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const MODEL = JSON.stringify({ distress: "none", approach: "patient", signals: ["asked_permission"], outcome: "ongoing", mood: "calm", memory_note: "", reply: "Hello, dear." });
const TURN = { history: [], text: "Hello Margaret", trust: 40, notes: [] };

test("reads a Gemini reply and its token counts", async () => {
  process.env.GEMINI_API_KEY = "x";
  globalThis.fetch = async () => Response.json({ steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text: MODEL }] }], usage: { total_input_tokens: 10, total_output_tokens: 5, total_thought_tokens: 2 } });
  const r = await (await turnRoute(post(TURN))).json();
  assert.equal(r.reply, "Hello, dear.");
  assert.equal(r.trust, 51);
  assert.deepEqual(r.usage, { provider: "gemini", inputTokens: 10, outputTokens: 7 });
});

test("falls back to Gemini when Groq is over its limit", async () => {
  process.env.GEMINI_API_KEY = process.env.GROQ_API_KEY = "x";
  globalThis.fetch = async (url) => (String(url).includes("groq") ? new Response("quota", { status: 429 }) : Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: MODEL }] }] }));
  assert.equal((await (await turnRoute(post(TURN))).json()).usage.provider, "gemini");
});

test("tries a second Gemini model when the first is busy", async () => {
  process.env.GEMINI_API_KEY = "x";
  const models: string[] = [];
  globalThis.fetch = async (_url, init) => {
    models.push(JSON.parse(String(init?.body)).model);
    return models.length === 1 ? new Response("busy", { status: 503 }) : Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: MODEL }] }] });
  };
  assert.equal((await turnRoute(post(TURN))).status, 200);
  assert.deepEqual(models, ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]);
});

test("a slow provider is overtaken by the next one and then cancelled", async () => {
  let cancelled = false;
  const slow = (s: AbortSignal) => new Promise<string>((_, no) => s.addEventListener("abort", () => { cancelled = true; no(new Error("aborted")); }));
  assert.equal(await firstAnswer([slow, async () => "quick"], 20), "quick");
  assert.ok(cancelled);
});

test("a slow provider can still win after a later one fails", async () => {
  const slow = () => new Promise<string>((ok) => setTimeout(ok, 60, "slow but fine"));
  assert.equal(await firstAnswer([slow, async () => { throw new Error("busy"); }], 10), "slow but fine");
  await assert.rejects(firstAnswer([async () => { throw new Error("a"); }, async () => { throw new Error("b"); }], 10), /b/);
});

test("clear distress is handled without sending the words to any AI service", async () => {
  process.env.GEMINI_API_KEY = "x";
  globalThis.fetch = async () => assert.fail("should not call out");
  const r = await (await turnRoute(post({ ...TURN, text: "I'm having a panic attack" }))).json();
  assert.equal(r.kind, "step_out");
  assert.match(r.reply, /trainer/);
});

test("distress noticed only by the model also stops the role-play", async () => {
  process.env.GEMINI_API_KEY = "x";
  const json = JSON.stringify({ ...JSON.parse(MODEL), distress: "clear" });
  globalThis.fetch = async () => Response.json({ steps: [{ type: "model_output", content: [{ type: "text", text: json }] }] });
  assert.equal((await (await turnRoute(post(TURN))).json()).kind, "step_out");
});

test("uses Deepgram's voice when Cartesia runs out of credits", async () => {
  Object.assign(process.env, { CARTESIA_API_KEY: "x", CARTESIA_VOICE_ID: "v", DEEPGRAM_API_KEY: "x" });
  globalThis.fetch = async (url) => (String(url).includes("cartesia") ? new Response("no credits", { status: 402 }) : new Response("mp3"));
  assert.equal((await ttsRoute(post({ text: "Hello", mood: "sad" }))).headers.get("X-Voice-Provider"), "deepgram");
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { NO_USAGE, sessionCost } from "../lib/costs.ts";
import { AGREE_TRUST, applyTurn, nextTrust, START_TRUST } from "../lib/engine.ts";
import { parseFeedback, parseTurn, speakable, verifiedQuote } from "../lib/llm.ts";
import { MAX_TOUCHES, touchReaction } from "../lib/touch.ts";
import { gate } from "../lib/access.ts";
import { worries } from "../lib/prompts.ts";
import { checkDistress } from "../lib/safety.ts";
import type { ModelTurn } from "../lib/types.ts";

const turn = (t: Partial<ModelTurn>): ModelTurn => ({ distress: "none", approach: "neutral", signals: [], outcome: "ongoing", mood: "calm", memory_note: "", reply: "Hm.", ...t });

test("patience earns trust over several turns; force loses it quickly", () => {
  let trust = START_TRUST, turns = 0;
  while (trust < AGREE_TRUST) { trust = nextTrust(trust, "patient", ["asked_permission", "acknowledged_feelings"]); turns++; }
  assert.equal(turns, 3);
  assert.ok(nextTrust(trust, "forceful", ["threatened"]) < 60);
  assert.equal(nextTrust(5, "forceful", ["threatened"]), 0);
});

test("a repeated signal counts once", () => {
  assert.equal(nextTrust(40, "neutral", ["misled", "misled"]), nextTrust(40, "neutral", ["misled"]));
});

test("Margaret cannot agree before trust is earned", () => {
  const r = applyTurn(START_TRUST, turn({ approach: "patient", outcome: "agreed_shower", reply: "Oh, all right then." }), 0);
  assert.equal(r.outcome, "ongoing");
  assert.notEqual(r.reply, "Oh, all right then.");
});

test("Margaret never agrees under pressure, however much she trusts the student", () => {
  for (const approach of ["rushed", "forceful"] as const)
    assert.equal(applyTurn(100, turn({ approach, outcome: "agreed_shower" }), 0).outcome, "ongoing");
});

test("Margaret can agree once trust is earned, and to a smaller step sooner", () => {
  assert.equal(applyTurn(65, turn({ approach: "patient", outcome: "agreed_shower" }), 0).outcome, "agreed_shower");
  assert.equal(applyTurn(50, turn({ approach: "patient", outcome: "agreed_shower" }), 0).outcome, "ongoing");
  assert.equal(applyTurn(50, turn({ approach: "patient", outcome: "agreed_alternative" }), 0).outcome, "agreed_alternative");
});

test("clear distress stops the role-play", () => {
  for (const s of ["I'm having a panic attack", "I’m crying, sorry", "I want to hurt myself", "I can't breathe", "I don't want to be here anymore", "I'm really upset", "sometimes I want to die"])
    assert.equal(checkDistress(s), "clear", s);
});

test("possible distress asks first", () => {
  for (const s of ["I can't do this anymore", "I need a break", "I'm feeling overwhelmed", "this is too much for me", "please stop the role play", "my nan passed away last week", "I don't think I'm alright", "My mum just died"])
    assert.equal(checkDistress(s), "possible", s);
});

test("frustration, and talk about Margaret's feelings, is not distress", () => {
  for (const s of ["You need to shower right now", "I'm sorry you're upset", "Are you crying, Margaret?", "Please don't cry", "I'm not crying", "I'm dying for a cup of tea", "This is so frustrating, just get up", "I'm really sorry about that", "Does the cold upset you?", "I can't do this without your help", "I want to die of embarrassment", "You can stop if it hurts", "My nan loves tea too", "I'm sorry your husband died", "I don't think I'm late"])
    assert.equal(checkDistress(s), "none", s);
});

test("model output is cleaned and unknown values are dropped", () => {
  const t = parseTurn({ approach: "sarcastic", signals: ["offered_choice", "nonsense", "offered_choice"], reply: "Margaret: *sighs* No, dear. (pauses)", distress: 3 });
  assert.deepEqual([t.approach, t.signals, t.reply, t.distress], ["patient", ["offered_choice"], "No, dear.", "none"]);
  assert.equal(speakable("[laughs] Oh, go on."), "Oh, go on.");
  assert.ok(parseTurn({}).reply);
});

test("a respectful line counts as patient, but an unkind one never does", () => {
  const f = (approach: string, signals: string[]) => parseTurn({ approach, signals }).approach;
  assert.equal(f("neutral", ["asked_permission"]), "patient");
  assert.equal(f("neutral", []), "neutral");
  assert.equal(f("neutral", ["offered_choice", "misled"]), "neutral");
  assert.equal(f("rushed", ["offered_choice"]), "rushed");
});

test("feedback quotes must be the student's own words", () => {
  const h = [{ role: "margaret" as const, text: "I'm fine, thank you." }, { role: "student" as const, text: "Would you like a cup of tea first?" }];
  assert.equal(verifiedQuote("Would you like a cup of tea first", h), "Would you like a cup of tea first");
  assert.equal(verifiedQuote("I'm fine, thank you.", h), "");
  assert.equal(parseFeedback({ consent: { quote: "Made up" } }, h).consent.quote, "");
});

test("rushing her at any point rules out a top communication rating", () => {
  const j = { communication: { rating: "strong" }, consent: { rating: "strong" } };
  const f = (approach: "rushed" | "patient") => parseFeedback(j, [{ role: "student", text: "Hello", approach }]);
  assert.equal(f("rushed").communication.rating, "developing");
  assert.equal(f("rushed").consent.rating, "strong");
  assert.equal(f("patient").communication.rating, "strong");
});

test("Margaret shares her worries one at a time, and only once she is warming to the student", () => {
  const said = (text: string) => [{ role: "margaret" as const, text }];
  assert.doesNotMatch(worries([], 40), /slipped|cold|ashamed/);
  assert.match(worries([], 51), /slipped/);
  assert.doesNotMatch(worries([], 51), /cold|ashamed/);
  assert.match(worries(said("I slipped once."), 65), /share now.*cold/);
  assert.match(worries(said("I slipped once. It's cold. They left the door open."), 80), /no other worries/);
});

test("Margaret objects each time her face is touched, then stops talking about it", () => {
  const lines = Array.from({ length: MAX_TOUCHES }, (_, i) => touchReaction(i)!);
  for (const l of lines) assert.match(l.text, /face/);
  assert.equal(new Set(lines.map((l) => l.text)).size, MAX_TOUCHES);
  assert.equal(touchReaction(MAX_TOUCHES), null);
  // Her objections must not count as sharing a private worry.
  assert.match(worries(lines.map((l) => ({ role: "margaret" as const, text: l.text })), 60), /share now.*slipped/);
});

test("the site is locked by default on Vercel and opens only when asked to", () => {
  const { ACCESS_CODE, PUBLIC_ACCESS, VERCEL } = process.env;
  const at = (env: Record<string, string>) => {
    for (const k of ["ACCESS_CODE", "PUBLIC_ACCESS", "VERCEL"]) delete process.env[k];
    Object.assign(process.env, env);
    return gate();
  };
  assert.equal(at({ VERCEL: "1" }), "closed");
  assert.equal(at({ VERCEL: "1", ACCESS_CODE: "x" }), "passcode");
  assert.equal(at({ VERCEL: "1", ACCESS_CODE: "x", PUBLIC_ACCESS: "yes" }), "open");
  assert.equal(at({}), "open");
  at(Object.fromEntries(Object.entries({ ACCESS_CODE, PUBLIC_ACCESS, VERCEL }).filter((e): e is [string, string] => e[1] !== undefined)));
});

test("session cost adds up", () => {
  const c = sessionCost({ ...NO_USAGE, cartesiaChars: 2000, deepgramSeconds: 120, geminiIn: 10_000, geminiOut: 1000 });
  assert.ok(Math.abs(c.total - (0.1 + 0.0086 + 0.0055)) < 1e-9);
});

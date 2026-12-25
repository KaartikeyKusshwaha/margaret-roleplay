import { applyTurn, MAX_STUDENT_TURNS, START_TRUST } from "../../../lib/engine.ts";
import { askJson, hasLlm, parseTurn } from "../../../lib/llm.ts";
import { MARGARET_SYSTEM, TURN_SCHEMA, turnInput } from "../../../lib/prompts.ts";
import { fail, readHistory, readText } from "../../../lib/request.ts";
import { CHECK_IN_TEXT, checkDistress, stepOutText } from "../../../lib/safety.ts";
import { scriptedTurn } from "../../../lib/scripted.ts";
import type { LlmUsage, ModelTurn, TurnResponse } from "../../../lib/types.ts";

const reply = (r: TurnResponse) => Response.json(r);

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const history = readHistory(body?.history);
  const text = readText(body?.text);
  if (!history || !text) return fail(400, "Nothing was said.");

  // Safety comes before everything else, including the turn limit and the model.
  const flagged = checkDistress(text);
  if (flagged === "clear") return reply({ kind: "step_out", reply: stepOutText(process.env.TRAINER_CONTACT), usage: null });
  if (flagged === "possible") return reply({ kind: "check_in", reply: CHECK_IN_TEXT, usage: null });

  const said = history.filter((t) => t.role === "student").length;
  if (said >= MAX_STUDENT_TURNS) return fail(409, "This practice has reached its limit. Please finish to see your feedback.");

  const trust = Number.isFinite(body.trust) ? Math.min(100, Math.max(0, body.trust)) : START_TRUST;
  const notes: string[] = Array.isArray(body.notes) ? body.notes.map(readText).filter(Boolean).slice(-30) : [];

  let turn: ModelTurn;
  let usage: LlmUsage;
  if (hasLlm()) {
    try {
      const r = await askJson({ system: MARGARET_SYSTEM, input: turnInput(history, text, trust, notes), schema: TURN_SCHEMA, name: "margaret_turn" });
      turn = parseTurn(r.json);
      usage = r.usage;
    } catch {
      return fail(502, "Margaret couldn't answer just then. Please say that again.");
    }
  } else {
    turn = scriptedTurn(text, history, trust);
    usage = { provider: "scripted", inputTokens: 0, outputTokens: 0 };
  }

  if (turn.distress === "clear") return reply({ kind: "step_out", reply: stepOutText(process.env.TRAINER_CONTACT), usage });
  if (turn.distress === "possible") return reply({ kind: "check_in", reply: CHECK_IN_TEXT, usage });

  const next = applyTurn(trust, turn, said);
  return reply({ kind: "margaret", ...next, approach: turn.approach, signals: turn.signals, memoryNote: turn.memory_note, usage });
}

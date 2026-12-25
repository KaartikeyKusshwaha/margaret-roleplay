import { askJson, hasLlm, parseFeedback } from "../../../lib/llm.ts";
import { FEEDBACK_SCHEMA, FEEDBACK_SYSTEM, feedbackInput } from "../../../lib/prompts.ts";
import { fail, readHistory, readOutcome } from "../../../lib/request.ts";
import { scriptedFeedback } from "../../../lib/scripted.ts";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const history = readHistory(body?.history);
  if (!history?.some((t) => t.role === "student")) return fail(400, "There is no conversation to give feedback on.");
  if (!hasLlm()) return Response.json({ feedback: scriptedFeedback(history), usage: { provider: "scripted", inputTokens: 0, outputTokens: 0 } });
  try {
    const r = await askJson({ system: FEEDBACK_SYSTEM, input: feedbackInput(history, readOutcome(body.outcome)), schema: FEEDBACK_SCHEMA, name: "feedback" }, "careful");
    return Response.json({ feedback: parseFeedback(r.json, history), usage: r.usage });
  } catch {
    return fail(502, "Feedback couldn't be prepared. Please try again.");
  }
}

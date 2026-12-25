import { deepgramKey } from "../../../lib/keys.ts";
import { hasLlm } from "../../../lib/llm.ts";

export const dynamic = "force-dynamic";

/** Says which services are set up, never the keys themselves. */
export function GET() {
  const e = process.env;
  return Response.json({
    conversation: hasLlm(),
    listening: Boolean(deepgramKey() || e.GROQ_API_KEY),
    voice: Boolean((e.CARTESIA_API_KEY && e.CARTESIA_VOICE_ID) || deepgramKey()),
  });
}

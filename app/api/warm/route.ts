import { deepgramKey } from "../../../lib/keys.ts";

/**
 * Opens connections to the services while the student is still talking. Idle
 * ones close after a few seconds, and reopening them costs about a second a
 * turn. Sends no keys and no conversation.
 */
export async function POST() {
  const e = process.env;
  const hosts = [deepgramKey() && "https://api.deepgram.com", e.GROQ_API_KEY && "https://api.groq.com", e.CARTESIA_API_KEY && "https://api.cartesia.ai"];
  await Promise.allSettled(hosts.filter((h) => typeof h === "string").map(async (h) => (await fetch(h, { signal: AbortSignal.timeout(3000) })).text()));
  return new Response(null, { status: 204 });
}

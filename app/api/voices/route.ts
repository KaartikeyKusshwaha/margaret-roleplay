import { fail } from "../../../lib/request.ts";

const SEARCHES = ["elderly", "older", "senior", "grandmother", "grandma", "mature", "wise"];

/** Older-sounding female English voices from Cartesia's library, for choosing Margaret. */
export async function GET() {
  if (!process.env.CARTESIA_API_KEY) return fail(503, "Add CARTESIA_API_KEY to .env.local, then restart the app.");
  const pages = await Promise.all(
    SEARCHES.map(async (q) => {
      const res = await fetch(`https://api.cartesia.ai/voices?${new URLSearchParams({ q, gender: "feminine", language: "en", limit: "30" })}`, {
        headers: { Authorization: `Bearer ${process.env.CARTESIA_API_KEY}`, "Cartesia-Version": "2026-08-14" },
        signal: AbortSignal.timeout(15_000),
      }).catch(() => null);
      if (!res?.ok) {
        console.error("[voices]", q, res?.status, res && (await res.text()).slice(0, 200));
        return null;
      }
      return (await res.json()).data as { id: string; name: string; tagline?: string; description?: string }[];
    }),
  );
  if (pages.every((p) => p === null)) return fail(502, "Cartesia didn't return any voices. Check that the key is right.");
  const voices = new Map(pages.flatMap((p) => p ?? []).map((v) => [v.id, { id: v.id, name: v.name, about: v.description || v.tagline || "" }]));
  return Response.json({ voices: [...voices.values()], current: process.env.CARTESIA_VOICE_ID || null });
}

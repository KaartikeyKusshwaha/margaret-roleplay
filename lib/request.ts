import type { Outcome, Turn } from "./types.ts";
import { MAX_STUDENT_TURNS } from "./engine.ts";
import { MAX_TOUCHES } from "./touch.ts";

const MAX_TEXT = 1000;

/** The browser holds the conversation, so check everything it sends. */
export function readHistory(value: unknown): Turn[] | null {
  if (!Array.isArray(value) || value.length > MAX_STUDENT_TURNS * 2 + 2 + MAX_TOUCHES) return null;
  const turns: Turn[] = [];
  for (const t of value) {
    if ((t?.role !== "student" && t?.role !== "margaret") || typeof t.text !== "string") return null;
    const approach = ["patient", "neutral", "rushed", "forceful"].includes(t.approach) ? t.approach : undefined;
    turns.push({ role: t.role, text: t.text.slice(0, MAX_TEXT), approach });
  }
  return turns;
}

export const readText = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "");

export const readOutcome = (v: unknown): Outcome =>
  v === "agreed_shower" || v === "agreed_alternative" || v === "refusal_respected" ? v : "ongoing";

export const fail = (status: number, error: string) => Response.json({ error }, { status });

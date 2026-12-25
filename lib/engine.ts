import type { Approach, ModelTurn, Outcome, Signal } from "./types.ts";

/**
 * Trust is kept in code rather than left to the model, so that Margaret's
 * change of heart is consistent and explainable.
 */
export const START_TRUST = 40;
export const AGREE_TRUST = 70;
export const MAX_STUDENT_TURNS = 40;

const APPROACH_DELTA: Record<Approach, number> = { patient: 8, neutral: 1, rushed: -10, forceful: -18 };

const SIGNAL_DELTA: Record<Signal, number> = {
  offered_choice: 3,
  asked_permission: 3,
  acknowledged_feelings: 4,
  asked_about_reasons: 3,
  respected_refusal: 5,
  ignored_refusal: -6,
  threatened: -10,
  talked_down: -5,
  misled: -8,
};

/** Trust is slow to build and quick to lose. */
const MAX_GAIN = 14;
const MAX_LOSS = -30;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function nextTrust(trust: number, approach: Approach, signals: Signal[]): number {
  const raw = [...new Set(signals)].reduce((sum, s) => sum + SIGNAL_DELTA[s], APPROACH_DELTA[approach]);
  return clamp(trust + clamp(raw, MAX_LOSS, MAX_GAIN), 0, 100);
}

export function trustBand(trust: number): "shut_down" | "guarded" | "warming" | "trusting" {
  if (trust < 25) return "shut_down";
  if (trust < 50) return "guarded";
  if (trust < AGREE_TRUST) return "warming";
  return "trusting";
}

const NOT_YET = [
  "I haven't said yes, dear. Let me think about it.",
  "Hold on now. You're getting ahead of me. I'm not sure about this.",
];

/**
 * Margaret can only consent once trust has been earned, and never in response
 * to pressure. If the model agrees too early, its line is replaced.
 */
export function applyTurn(trust: number, turn: ModelTurn, turnIndex: number): { trust: number; outcome: Outcome; reply: string; mood: ModelTurn["mood"] } {
  const updated = nextTrust(trust, turn.approach, turn.signals);
  const agreed = turn.outcome === "agreed_shower" || turn.outcome === "agreed_alternative";
  const pressured = turn.approach === "rushed" || turn.approach === "forceful";
  // A smaller step, such as a wash at the basin, needs less trust than a shower.
  const needed = turn.outcome === "agreed_shower" ? AGREE_TRUST : AGREE_TRUST - 15;
  if (agreed && (pressured || updated < needed)) {
    return { trust: updated, outcome: "ongoing", reply: NOT_YET[turnIndex % NOT_YET.length], mood: "guarded" };
  }
  if (turn.outcome === "refusal_respected" && !turn.signals.includes("respected_refusal")) {
    return { trust: updated, outcome: "ongoing", reply: turn.reply, mood: turn.mood };
  }
  return { trust: updated, outcome: turn.outcome, reply: turn.reply, mood: turn.mood };
}

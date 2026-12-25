export type Approach = "patient" | "neutral" | "rushed" | "forceful";
export type Mood = "calm" | "content" | "guarded" | "anxious" | "annoyed" | "sad";
export type Outcome = "ongoing" | "agreed_shower" | "agreed_alternative" | "refusal_respected";
export type DistressLevel = "none" | "possible" | "clear";

export const SIGNALS = [
  "offered_choice",
  "asked_permission",
  "acknowledged_feelings",
  "asked_about_reasons",
  "respected_refusal",
  "ignored_refusal",
  "threatened",
  "talked_down",
  "misled",
] as const;
export type Signal = (typeof SIGNALS)[number];

export interface Turn {
  role: "student" | "margaret";
  text: string;
  /** Only on student turns: how the approach was judged. */
  approach?: Approach;
  signals?: Signal[];
}

/** What the model returns for one turn, after validation. */
export interface ModelTurn {
  distress: DistressLevel;
  approach: Approach;
  signals: Signal[];
  outcome: Outcome;
  mood: Mood;
  memory_note: string;
  reply: string;
}

export interface LlmUsage {
  provider: "gemini" | "groq" | "scripted";
  inputTokens: number;
  outputTokens: number;
}

export type TurnResponse =
  | { kind: "margaret"; reply: string; mood: Mood; approach: Approach; signals: Signal[]; trust: number; outcome: Outcome; memoryNote: string; usage: LlmUsage }
  | { kind: "check_in" | "step_out"; reply: string; usage: LlmUsage | null };

export interface FeedbackArea {
  rating: "strong" | "developing" | "needs_work";
  strength: string;
  quote: string;
  next_time: string;
}

export interface Feedback {
  summary: string;
  communication: FeedbackArea;
  consent: FeedbackArea;
  dignity: FeedbackArea;
}

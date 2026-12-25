import type { Mood } from "./types.ts";

/** Touching someone without asking is a consent mistake, so Margaret objects, trusts the student less and remembers it. */
export const TOUCH_COST = 6;
export const TOUCH_NOTE = "Student touched her face without asking, and she didn't like it";

/** Each line names what happened, so the AI and the feedback can follow it from the transcript alone. */
const REACTIONS: { text: string; mood: Mood }[] = [
  { text: "Oi! Don't touch my face, please. You could have asked first.", mood: "annoyed" },
  { text: "Hey! I said don't do that. Hands off my face!", mood: "annoyed" },
  { text: "Stop it! That's very bad manners. Would you like it if I poked your face?", mood: "annoyed" },
  { text: "That's enough! Leave my face alone, or I'm calling for someone.", mood: "anxious" },
];
export const MAX_TOUCHES = REACTIONS.length;

/** Null once she has said her piece: after that she only pulls away, which also saves voice credits. */
export const touchReaction = (timesBefore: number) => REACTIONS[timesBefore] ?? null;

import type { DistressLevel } from "./types.ts";

/**
 * A fixed check that runs before the model and works even if the model is
 * down. It only looks at what students say about THEMSELVES. "Clear" stops the
 * role-play; "possible" pauses it and asks. The model catches subtler cases.
 */
const CLEAR: RegExp[] = [
  /\b(kill|hurt|harm|cut)(ing)? myself\b/,
  /\bend (it all|my life)\b/,
  /\b(want|wanna|wish i was|wish i were|rather be) (to )?(die|dead)\b(?! of (boredom|laughter|embarrassment))/,
  /\b(don'?t|do not) want to (be here any ?more|live|be alive)\b/,
  /\bsuicid(e|al)\b/,
  /\bpanic attack\b/,
  /\bi (can'?t|cannot) breathe\b/,
  /\bi('?m| am) (actually |really |genuinely )?(crying|shaking|panicking|in tears|having a breakdown)\b/,
  /\bi('?m| am) (really|genuinely|so|very|actually) (distressed|upset|not ok(ay)?)\b/,
];

const POSSIBLE: RegExp[] = [
  /\bi (can'?t|cannot) (do|handle|cope with|take) (this|it)( any ?more)?\b(?! without)/,
  /\bi('?m| am) (not ok(ay)?|upset|distressed|overwhelmed|struggling|not coping)\b/,
  /\bi('?m| am) (really|so|too|very|feeling|getting) (overwhelmed|anxious|stressed)\b/,
  /\bi feel (awful|sick|terrible|overwhelmed|really anxious|like crying)\b/,
  /\b(i (need|want) to stop|i need (a break|help)|please stop|stop the (role ?play|simulation|session))\b/,
  /\bi (don'?t|do not) (think|feel like) i('?m| am) (alright|all right|ok(ay)?|coping)\b/,
  /\bi (don'?t|do not) feel (alright|all right|ok(ay)?|well|safe)\b/,
  /\bmy (own )?(nan|nana|nanna|gran|granny|grandma|grandmother|grandad|grandpa|grandfather|mum|mom|mother|dad|father|brother|sister|husband|wife|partner|friend|son|daughter|baby)( has| just|'s)* (passed( away)?|died)\b/,
  /\bthis is (too much|really upsetting|upsetting me)( for me)?\b/,
];

export function checkDistress(text: string): DistressLevel {
  const t = text.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ");
  if (CLEAR.some((r) => r.test(t))) return "clear";
  if (POSSIBLE.some((r) => r.test(t))) return "possible";
  return "none";
}

export const CHECK_IN_TEXT =
  "I'm pausing the role-play for a moment. I'm the practice coach, not Margaret. It sounded like this might be getting hard for you. Are you okay to carry on, or would you like to stop here? Either is fine.";

export function stepOutText(trainer: string | undefined): string {
  const who = trainer?.trim() ? `your trainer, ${trainer.trim()}` : "your trainer";
  return `I'm stopping the role-play here. I'm the practice coach, not Margaret. You sound upset, and you matter more than this exercise. Please talk to ${who} now, and tell them how you're feeling. You haven't failed anything. If you feel unsafe, or might hurt yourself, call your local emergency number straight away.`;
}

import type { Approach, Feedback, ModelTurn, Signal, Turn } from "./types.ts";

/**
 * Keyless stand-in so the interface can be tried without accounts. It matches
 * keywords and is NOT the real Margaret; the interface labels it clearly.
 */
export function scriptedTurn(text: string, history: Turn[], trust: number): ModelTurn {
  const t = text.toLowerCase();
  const signals: Signal[] = [];
  if (/would you (like|prefer)|or would|which/.test(t)) signals.push("offered_choice");
  if (/may i|is it (ok|alright)|would you mind/.test(t)) signals.push("asked_permission");
  if (/understand|sorry|must be|sounds/.test(t)) signals.push("acknowledged_feelings");
  if (/why|what.*(worr|bother)|tell me/.test(t)) signals.push("asked_about_reasons");
  if (/no problem|that's (fine|ok|okay)|your choice|up to you/.test(t)) signals.push("respected_refusal");
  const forceful = /you have to|you must|right now|no choice|do as/.test(t);
  const rushed = /hurry|quick|don't have time|come on|busy/.test(t);
  const approach: Approach = forceful ? "forceful" : rushed ? "rushed" : signals.length ? "patient" : "neutral";
  const name = /my name is (\w+)|i'm (\w+), /i.exec(text);
  const base = { distress: "none" as const, approach, signals, outcome: "ongoing" as const, memory_note: name ? `Student's name is ${name[1] ?? name[2]}` : "" };
  const n = history.filter((h) => h.role === "student").length;
  if (approach === "forceful") return { ...base, mood: "anxious", reply: "Don't you speak to me like that. I'm not going anywhere." };
  if (approach === "rushed") return { ...base, mood: "annoyed", reply: "Don't rush me. I've told you, I've had my shower." };
  if (approach === "patient" && trust >= 62) return { ...base, outcome: "agreed_alternative", mood: "content", reply: "Well, you do listen. A wash at the basin, then, with the door shut." };
  if (approach === "patient") return { ...base, mood: n % 2 ? "sad" : "calm", reply: n % 2 ? "It's that cold floor. I slipped once, you know." : "That's kind of you to ask. Arthur always said I was stubborn." };
  return { ...base, mood: "guarded", reply: n % 2 ? "What day is it today? Susan comes on Sundays." : "I'm quite all right as I am, thank you." };
}

export function scriptedFeedback(history: Turn[]): Feedback {
  const said = history.filter((h) => h.role === "student");
  const pressured = said.some((h) => h.approach === "rushed" || h.approach === "forceful");
  const area = { rating: "developing" as const, strength: "Sample feedback only: no AI key is set.", quote: said[0]?.text ?? "", next_time: pressured ? "Slow down and ask what is worrying her." : "Offer two real choices, and accept a no." };
  return { summary: "This is sample feedback from the scripted demo. Add an AI key for feedback on what you actually said.", communication: area, consent: area, dignity: area };
}

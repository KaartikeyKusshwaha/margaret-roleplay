/** Published pay-as-you-go prices in US dollars, checked 25 December 2026. */
export const PRICES = {
  cartesiaPer1kChars: 0.05, // Pro plan: $5 for 100K credits, 1 credit per character
  deepgramTtsPer1kChars: 0.03, // Aura-2
  deepgramSttPerMinute: 0.0043, // Nova-3, pre-recorded, one language
  groqSttPerMinute: 0.04 / 60, // Whisper large v3 turbo
  gemini: { input: 0.3, output: 2.5 }, // 3.5 Flash-Lite, per 1M tokens
  groq: { input: 0.33, output: 0.71 }, // gpt-oss-120b, per 1M tokens
} as const;

export interface Usage {
  cartesiaChars: number;
  deepgramChars: number;
  deepgramSeconds: number;
  groqSeconds: number;
  geminiIn: number;
  geminiOut: number;
  groqIn: number;
  groqOut: number;
}

export const NO_USAGE: Usage = { cartesiaChars: 0, deepgramChars: 0, deepgramSeconds: 0, groqSeconds: 0, geminiIn: 0, geminiOut: 0, groqIn: 0, groqOut: 0 };

export function sessionCost(u: Usage) {
  const voice = (u.cartesiaChars * PRICES.cartesiaPer1kChars + u.deepgramChars * PRICES.deepgramTtsPer1kChars) / 1000;
  const listening = (u.deepgramSeconds * PRICES.deepgramSttPerMinute + u.groqSeconds * PRICES.groqSttPerMinute) / 60;
  const thinking =
    (u.geminiIn * PRICES.gemini.input + u.geminiOut * PRICES.gemini.output + u.groqIn * PRICES.groq.input + u.groqOut * PRICES.groq.output) / 1e6;
  return { voice, listening, thinking, total: voice + listening + thinking };
}

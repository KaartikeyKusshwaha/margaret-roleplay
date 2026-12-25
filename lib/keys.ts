/** Ignores a Cartesia key pasted on the Deepgram line, so it is never sent to the wrong company. */
export function deepgramKey(): string | undefined {
  const key = process.env.DEEPGRAM_API_KEY?.trim();
  return key && !key.startsWith("sk_car_") ? key : undefined;
}

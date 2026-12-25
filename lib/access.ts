import { createHash, timingSafeEqual } from "node:crypto";

export const ACCESS_COOKIE = "margaret_access";

const digest = (s: string) => createHash("sha256").update(`margaret:${s}`).digest("hex");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * "open" when no passcode is set on your own computer. On Vercel a missing
 * passcode means closed, so a forgotten setting can't expose the paid services.
 */
export function gate(): "open" | "closed" | "passcode" {
  if (process.env.ACCESS_CODE?.trim()) return "passcode";
  return process.env.VERCEL ? "closed" : "open";
}

/** The cookie to set if the passcode is right, otherwise null. */
export function checkPasscode(entered: string): string | null {
  const code = process.env.ACCESS_CODE?.trim();
  return code && same(digest(entered.trim()), digest(code)) ? digest(code) : null;
}

export function cookieIsValid(value: string | undefined): boolean {
  const code = process.env.ACCESS_CODE?.trim();
  return Boolean(code && value && same(value, digest(code)));
}

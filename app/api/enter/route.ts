import { cookies } from "next/headers";
import { ACCESS_COOKIE, checkPasscode } from "../../../lib/access.ts";
import { fail, readText } from "../../../lib/request.ts";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const value = checkPasscode(readText(body?.code));
  if (!value) {
    await new Promise((r) => setTimeout(r, 700)); // slows down guessing
    return fail(401, "That passcode isn't right.");
  }
  (await cookies()).set(ACCESS_COOKIE, value, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 60 * 60 * 24 * 14, path: "/" });
  return Response.json({ ok: true });
}

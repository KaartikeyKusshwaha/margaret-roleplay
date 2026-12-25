import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, cookieIsValid, gate } from "./lib/access.ts";

/** Unless access is public, every API route needs the passcode, because each one can spend credits. */
export function proxy(req: NextRequest) {
  const state = gate();
  if (state === "open" || req.nextUrl.pathname === "/api/enter") return NextResponse.next();
  if (state === "closed") return NextResponse.json({ error: "This site isn't set up yet." }, { status: 503 });
  if (cookieIsValid(req.cookies.get(ACCESS_COOKIE)?.value)) return NextResponse.next();
  return NextResponse.json({ error: "Enter the passcode on the start page first." }, { status: 401 });
}

export const config = { matcher: "/api/:path*" };

import { NextRequest, NextResponse } from "next/server";
import { createSession, sessionCookieName } from "@/lib/auth";
export async function POST(req: NextRequest) {
  const { password } = await req.json();
  if (!process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD)
    return NextResponse.json({ error: "รหัสผ่านไม่ถูกต้อง" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookieName, createSession(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60*60*24*7 });
  return res;
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "vp_session";

function sign(value: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not configured");
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function createSession() {
  const payload = `${Date.now() + 1000 * 60 * 60 * 24 * 7}`;
  return `${payload}.${sign(payload)}`;
}

export function verifySession(value?: string | null) {
  if (!value) return false;
  const [payload, signature] = value.split(".");
  if (!payload || !signature || Number(payload) < Date.now()) return false;
  const expected = sign(payload);
  try {
    return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export async function isAuthenticated() {
  const jar = await cookies();
  return verifySession(jar.get(COOKIE)?.value);
}

export const sessionCookieName = COOKIE;

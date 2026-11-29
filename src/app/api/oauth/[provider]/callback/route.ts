import { NextRequest, NextResponse } from "next/server";
import { encryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
export const runtime = "nodejs";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type J = Record<string, any>;
type Saved = {
  platform: string;
  accountId: string;
  name: string;
  access: string;
  refresh?: string | null;
  expiresIn?: number | null;
  scopes?: string;
};

async function getJson(url: string, init?: RequestInit): Promise<J> {
  const r = await fetch(url, init);
  const text = await r.text();
  let d: J = {};
  try { d = JSON.parse(text); } catch { /* non-JSON body */ }
  const err =
    typeof d.error === "string"
      ? d.error
      : d.error && d.error.code && d.error.code !== "ok"
        ? d.error.message || String(d.error.code)
        : "";
  if (!r.ok || err) throw new Error(d.error_description || err || `HTTP ${r.status}`);
  return d;
}

const form = { "Content-Type": "application/x-www-form-urlencoded" };

async function save(s: Saved) {
  const sql = db();
  const expires = s.expiresIn ? new Date(Date.now() + s.expiresIn * 1000).toISOString() : null;
  const access = encryptSecret(s.access);
  const refresh = s.refresh ? encryptSecret(s.refresh) : null;
  await sql`
    INSERT INTO social_accounts
      (platform, provider_account_id, display_name, access_token_enc, refresh_token_enc, expires_at, scopes, connected, updated_at)
    VALUES
      (${s.platform}, ${s.accountId}, ${s.name}, ${access}, ${refresh}, ${expires}, ${s.scopes || ""}, TRUE, NOW())
    ON CONFLICT (platform, provider_account_id) DO UPDATE SET
      display_name = EXCLUDED.display_name,
      access_token_enc = EXCLUDED.access_token_enc,
      refresh_token_enc = COALESCE(EXCLUDED.refresh_token_enc, social_accounts.refresh_token_enc),
      expires_at = EXCLUDED.expires_at,
      scopes = EXCLUDED.scopes,
      connected = TRUE,
      updated_at = NOW()
  `;
}

function need(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`ยังไม่ได้ตั้งค่า ${name} ใน Environment Variables`);
  return v;
}

async function youtube(code: string, base: string): Promise<Saved[]> {
  const redirect = process.env.GOOGLE_REDIRECT_URI || `${base}/api/oauth/youtube/callback`;
  const t = await getJson("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: form,
    body: new URLSearchParams({
      code,
      client_id: need("GOOGLE_CLIENT_ID"),
      client_secret: need("GOOGLE_CLIENT_SECRET"),
      redirect_uri: redirect,
      grant_type: "authorization_code"
    })
  });
  let id = "default";
  let name = "YouTube";
  try {
    const ch = await getJson("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", {
      headers: { Authorization: `Bearer ${t.access_token}` }
    });
    const item = ch.items?.[0];
    if (item) { id = item.id; name = item.snippet?.title || name; }
  } catch { /* channel lookup is best-effort */ }
  return [{
    platform: "youtube", accountId: id, name,
    access: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in, scopes: t.scope
  }];
}

async function tiktok(code: string, base: string): Promise<Saved[]> {
  const redirect = process.env.TIKTOK_REDIRECT_URI || `${base}/api/oauth/tiktok/callback`;
  const t = await getJson("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: form,
    body: new URLSearchParams({
      client_key: need("TIKTOK_CLIENT_KEY"),
      client_secret: need("TIKTOK_CLIENT_SECRET"),
      code,
      grant_type: "authorization_code",
      redirect_uri: redirect
    })
  });
  let name = "TikTok";
  try {
    const u = await getJson("https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name", {
      headers: { Authorization: `Bearer ${t.access_token}` }
    });
    name = u.data?.user?.display_name || name;
  } catch { /* profile lookup is best-effort */ }
  return [{
    platform: "tiktok", accountId: t.open_id, name,
    access: t.access_token, refresh: t.refresh_token, expiresIn: t.expires_in, scopes: t.scope
  }];
}

async function meta(code: string, base: string): Promise<Saved[]> {
  const redirect = process.env.META_REDIRECT_URI || `${base}/api/oauth/meta/callback`;
  const g = "https://graph.facebook.com/v23.0";
  const short = await getJson(`${g}/oauth/access_token?` + new URLSearchParams({
    client_id: need("META_APP_ID"),
    client_secret: need("META_APP_SECRET"),
    redirect_uri: redirect,
    code
  }));
  const long = await getJson(`${g}/oauth/access_token?` + new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: need("META_APP_ID"),
    client_secret: need("META_APP_SECRET"),
    fb_exchange_token: short.access_token
  }));
  const pages = await getJson(`${g}/me/accounts?` + new URLSearchParams({
    fields: "id,name,access_token,instagram_business_account{id,username}",
    access_token: long.access_token
  }));
  const list: J[] = pages.data || [];
  if (!list.length) {
    throw new Error("ไม่พบ Facebook Page ที่เชื่อมกับบัญชีนี้ (ต้องเป็นแอดมินของเพจ และอนุญาตสิทธิ์เพจตอนล็อกอิน)");
  }
  const out: Saved[] = [];
  for (const p of list) {
    // Page tokens obtained from a long-lived user token do not expire.
    out.push({ platform: "facebook", accountId: String(p.id), name: p.name || "Facebook Page", access: p.access_token, scopes: "pages_manage_posts" });
    const ig = p.instagram_business_account;
    if (ig?.id) {
      out.push({ platform: "instagram", accountId: String(ig.id), name: ig.username || p.name || "Instagram", access: p.access_token, scopes: "instagram_content_publish" });
    }
  }
  return out;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const sp = req.nextUrl.searchParams;
  const code = sp.get("code");
  const state = sp.get("state");
  const expected = req.cookies.get(`oauth_state_${provider}`)?.value;
  const res = NextResponse.redirect(new URL("/?oauth=callback", req.url));
  res.cookies.set(`oauth_state_${provider}`, "", { path: "/", maxAge: 0 });
  const result = (v: string) => res.cookies.set("oauth_result", v, { path: "/", maxAge: 60 });

  const denied = sp.get("error");
  if (denied) { result(`err:${sp.get("error_description") || denied}`); return res; }
  if (!code || !state || !expected || state !== expected) {
    result("err:state ไม่ตรงหรือหมดอายุ (เกิน 10 นาที) กรุณากดเชื่อมบัญชีใหม่อีกครั้ง");
    return res;
  }

  const base = process.env.APP_URL || new URL(req.url).origin;
  try {
    let accounts: Saved[];
    if (provider === "youtube") accounts = await youtube(code, base);
    else if (provider === "tiktok") accounts = await tiktok(code, base);
    else if (provider === "meta") accounts = await meta(code, base);
    else { result("err:ไม่รู้จัก provider"); return res; }
    for (const a of accounts) await save(a);
    result(`ok:${provider}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown error";
    console.error(`[oauth:${provider}] callback failed:`, msg);
    result(`err:${msg.slice(0, 180)}`);
  }
  return res;
}

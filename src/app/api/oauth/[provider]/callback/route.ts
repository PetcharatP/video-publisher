import { NextRequest,NextResponse } from "next/server";
export const runtime="nodejs";
/**
 * Provider callback landing point.
 * Complete code exchange, validate state, fetch account/page IDs,
 * encrypt tokens and upsert social_accounts before production use.
 * Meta uses one OAuth connection that may grant both Facebook Page and
 * Instagram Professional account access; discover linked IG accounts via Graph API.
 */
export async function GET(req:NextRequest,{params}:{params:Promise<{provider:string}>}){
  const {provider}=await params;
  const code=req.nextUrl.searchParams.get("code");
  const state=req.nextUrl.searchParams.get("state");
  const expected=req.cookies.get(`oauth_state_${provider}`)?.value;
  const res=NextResponse.redirect(new URL("/?oauth=callback",req.url));
  res.cookies.set(`oauth_state_${provider}`,"",{path:"/",maxAge:0});
  if(!code||!state||!expected||state!==expected){
    res.cookies.set("oauth_result","invalid_state",{path:"/",maxAge:60});
    return res;
  }
  // Intentionally do not store an unexchanged authorization code as a connected account.
  res.cookies.set("oauth_result",`${provider}_exchange_required`,{path:"/",maxAge:60});
  return res;
}

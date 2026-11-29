import { NextRequest,NextResponse } from "next/server";
import { verifySession,sessionCookieName } from "@/lib/auth";
import { randomBytes,createHash } from "node:crypto";
export const runtime="nodejs";
export async function GET(req:NextRequest,{params}:{params:Promise<{provider:string}>}){
  if(!verifySession(req.cookies.get(sessionCookieName)?.value))return NextResponse.json({error:"กรุณาเข้าสู่ระบบก่อน"},{status:401});
  const {provider}=await params;
  const state=randomBytes(24).toString("hex");
  const base=process.env.APP_URL||new URL(req.url).origin;
  let url="";
  if(provider==="youtube"){
    const q=new URLSearchParams({client_id:process.env.GOOGLE_CLIENT_ID||"",redirect_uri:process.env.GOOGLE_REDIRECT_URI||`${base}/api/oauth/youtube/callback`,response_type:"code",scope:"https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly",access_type:"offline",prompt:"consent",state});
    url=`https://accounts.google.com/o/oauth2/v2/auth?${q}`;
  }else if(provider==="tiktok"){
    const q=new URLSearchParams({client_key:process.env.TIKTOK_CLIENT_KEY||"",redirect_uri:process.env.TIKTOK_REDIRECT_URI||`${base}/api/oauth/tiktok/callback`,response_type:"code",scope:"user.info.basic,video.publish",state});
    url=`https://www.tiktok.com/v2/auth/authorize/?${q}`;
  }else if(provider==="meta"){
    const q=new URLSearchParams({client_id:process.env.META_APP_ID||"",redirect_uri:process.env.META_REDIRECT_URI||`${base}/api/oauth/meta/callback`,response_type:"code",scope:"pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish",state});
    url=`https://www.facebook.com/v23.0/dialog/oauth?${q}`;
  }else return NextResponse.json({error:"ไม่รู้จัก provider"},{status:404});
  if(url.includes("client_id=&")||url.includes("client_key=&"))return NextResponse.json({error:`ยังไม่ได้ตั้งค่า OAuth credentials สำหรับ ${provider}`},{status:503});
  const response=NextResponse.json({url});
  response.cookies.set(`oauth_state_${provider}`,state,{httpOnly:true,secure:process.env.NODE_ENV==="production",sameSite:"lax",path:"/",maxAge:600});
  return response;
}

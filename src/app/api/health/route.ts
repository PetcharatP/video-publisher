import { NextRequest, NextResponse } from "next/server";
import { verifySession, sessionCookieName } from "@/lib/auth";
import { db } from "@/lib/db";
export const runtime = "nodejs";
export async function GET(req: NextRequest) {
  const authenticated=verifySession(req.cookies.get(sessionCookieName)?.value);
  if(!authenticated) return NextResponse.json({authenticated:false,accounts:{}});
  let accounts:Record<string,boolean>={tiktok:false,youtube:false,facebook:false,instagram:false};
  try {
    const sql=db();
    const rows=await sql`SELECT platform FROM social_accounts WHERE connected=true`;
    for(const row of rows){const p=String(row.platform);if(p==="meta"){accounts.facebook=true;accounts.instagram=true;}else if(p in accounts)accounts[p]=true;}
  } catch {}
  return NextResponse.json({authenticated:true,accounts});
}

import { NextRequest,NextResponse } from "next/server";
import { verifySession,sessionCookieName } from "@/lib/auth";
import { db } from "@/lib/db";
export const runtime="nodejs";
export async function GET(req:NextRequest){
  if(!verifySession(req.cookies.get(sessionCookieName)?.value))return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    const sql=db();
    const rows=await sql`SELECT id, platform, status, error_message FROM publish_jobs ORDER BY created_at DESC LIMIT 50`;
    return NextResponse.json({jobs:rows.map(r=>({id:String(r.id),platform:r.platform,status:r.status,message:r.error_message||""}))});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"DB error"},{status:500});}
}

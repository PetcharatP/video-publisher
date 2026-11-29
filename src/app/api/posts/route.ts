import { NextRequest, NextResponse } from "next/server";
import { verifySession, sessionCookieName } from "@/lib/auth";
import { db } from "@/lib/db";
import { isPlatform, platformNames } from "@/lib/platforms";
export const runtime="nodejs";
export async function POST(req:NextRequest){
  if(!verifySession(req.cookies.get(sessionCookieName)?.value))return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    const body=await req.json();
    const videoUrl=String(body.videoUrl||"");
    const videoPath=String(body.videoPath||"");
    const title=String(body.title||"");
    const caption=String(body.caption||"");
    const raw=Array.isArray(body.platforms)?body.platforms:[];
    const scheduledAt=body.scheduledAt?new Date(String(body.scheduledAt)):null;
    if(!videoUrl.startsWith("https://")||!videoPath.startsWith("uploads/"))
      return NextResponse.json({error:"ข้อมูลไฟล์จาก Blob ไม่ถูกต้อง"},{status:400});
    const normalized: string[] = raw.map((value: unknown) => String(value));
    const selected = Array.from(new Set<string>(normalized)).filter(isPlatform);
    if(!selected.length)return NextResponse.json({error:"เลือกแพลตฟอร์มอย่างน้อย 1 ช่องทาง"},{status:400});
    if(scheduledAt&&Number.isNaN(scheduledAt.getTime()))return NextResponse.json({error:"วันเวลาไม่ถูกต้อง"},{status:400});
    const sql=db();
    const postRows=await sql`
      INSERT INTO posts (title, caption, video_url, video_path, scheduled_at, created_at)
      VALUES (${title},${caption},${videoUrl},${videoPath},${scheduledAt},NOW())
      RETURNING id
    `;
    const postId=String(postRows[0].id);
    const jobs=[];
    for(const platform of selected){
      const status=scheduledAt&&scheduledAt.getTime()>Date.now()?"scheduled":"queued";
      const rows=await sql`
        INSERT INTO publish_jobs (post_id, platform, status, created_at, updated_at)
        VALUES (${postId},${platform},${status},NOW(),NOW())
        RETURNING id, status
      `;
      jobs.push({id:String(rows[0].id),platform:platformNames[platform],status:rows[0].status,message:"บันทึกงานแล้ว — ต้องตั้งค่า publishing adapter ก่อนโพสต์จริง"});
    }
    return NextResponse.json({postId,videoUrl,jobs});
  }catch(e){
    return NextResponse.json({error:e instanceof Error?e.message:"เกิดข้อผิดพลาดบนเซิร์ฟเวอร์"},{status:500});
  }
}

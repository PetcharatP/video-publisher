import { NextRequest,NextResponse } from "next/server";
import { db } from "@/lib/db";
export const runtime="nodejs";
export async function GET(req:NextRequest){
  const auth=req.headers.get("authorization");
  if(!process.env.CRON_SECRET||auth!==`Bearer ${process.env.CRON_SECRET}`)return NextResponse.json({error:"Unauthorized"},{status:401});
  try{
    const sql=db();
    // Claim due jobs safely. The publisher worker/adapter must process these jobs.
    const due=await sql`
      UPDATE publish_jobs SET status='ready_for_worker', updated_at=NOW()
      WHERE id IN (
        SELECT id FROM publish_jobs
        WHERE status='scheduled' AND EXISTS (
          SELECT 1 FROM posts WHERE posts.id=publish_jobs.post_id AND posts.scheduled_at<=NOW()
        )
        ORDER BY created_at ASC LIMIT 25
      )
      RETURNING id, platform, post_id
    `;
    return NextResponse.json({claimed:due.length, message:"Due jobs marked ready_for_worker. Configure a worker and platform adapters to publish."});
  }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"Cron error"},{status:500});}
}

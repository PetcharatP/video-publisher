import { NextRequest, NextResponse } from "next/server";
import { handleUpload } from "@vercel/blob/client";
import { verifySession, sessionCookieName } from "@/lib/auth";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  if(!verifySession(request.cookies.get(sessionCookieName)?.value)) return NextResponse.json({error:"Unauthorized"},{status:401});
  const body=await request.json();
  try {
    const jsonResponse=await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => ({
        allowedContentTypes:["video/mp4","video/quicktime","video/webm"],
        maximumSizeInBytes: 1024*1024*1024,
        addRandomSuffix:true,
        tokenPayload:JSON.stringify({purpose:"publisher-upload"})
      }),
      onUploadCompleted: async () => { /* Upload completion is recorded when /api/posts creates the post jobs. */ }
    });
    return NextResponse.json(jsonResponse);
  } catch(e) {
    return NextResponse.json({error:e instanceof Error?e.message:"Upload token error"},{status:400});
  }
}

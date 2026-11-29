# Vercel Video Publisher — Full-stack starter

โปรเจกต์นี้เป็น Next.js App Router ที่ Deploy บน Vercel ได้ มีหน้า Dashboard, API routes, Admin password session, Vercel Blob upload, Neon Postgres schema, OAuth start endpoints และ cron endpoint สำหรับเลื่อนคิวโพสต์ตามเวลา

## สถานะความสามารถ (อ่านก่อน Deploy)
**พร้อมใช้หลังตั้งค่า:** หน้า Dashboard, ล็อกอินผู้ดูแล, อัปโหลดวิดีโอแบบ direct/multipart จากเบราว์เซอร์ไป Vercel Blob (ไม่ส่งไฟล์ขนาดใหญ่ผ่าน Function body), บันทึกโพสต์/คิวงานใน Neon, ตั้งเวลาและ cron เปลี่ยนงานที่ถึงกำหนดเป็น `ready_for_worker`.

**ยังไม่ใช่การโพสต์จริง:** การแลก OAuth authorization code เป็น token, บันทึก token เข้ารหัส, การค้นหา Page/Instagram Professional account และการเรียก publishing APIs ของ TikTok/YouTube/Meta ยังต้องพัฒนาและทดสอบตามแอปนักพัฒนา/สิทธิ์ของแต่ละบัญชี ฟังก์ชัน `publishToPlatform` ตั้งใจ throw error ไว้เพื่อป้องกันการรายงานว่าสำเร็จทั้งที่ยังไม่ได้โพสต์ ห้ามนำไปอ้างว่าโพสต์จริงได้แล้ว

## 1. เตรียมบริการ
1. สร้าง GitHub repository และอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้
2. สร้าง Vercel project แล้ว Import GitHub repository
3. สร้าง Vercel Blob Store ใน Storage tab แล้วผูกกับโปรเจกต์ (จะสร้าง `BLOB_READ_WRITE_TOKEN`)
4. สร้าง Neon Postgres database แล้วคัดลอก connection string ใส่ `DATABASE_URL`
5. รัน `db/schema.sql` ใน Neon SQL Editor
6. เพิ่ม Environment Variables ตาม `.env.example` ใน Vercel Project Settings → Environment Variables
7. Deploy ใหม่หลังเพิ่ม env vars

## 2. สร้างค่าลับ
สร้าง secrets แยกกัน ห้ามใช้ค่าเดียวกัน:
- `SESSION_SECRET`: สตริงสุ่มอย่างน้อย 32 bytes
- `CRON_SECRET`: สตริงสุ่มอีกชุด
- `TOKEN_ENCRYPTION_KEY`: base64 ของ random 32 bytes เช่น `openssl rand -base64 32`
- `ADMIN_PASSWORD`: รหัสผ่านยาวและไม่ซ้ำ

## 3. ตั้ง OAuth Redirect URLs
ใช้ URL จริงของ Vercel deployment (หรือ custom domain) แล้วตั้งให้ตรงกันทุกตัว:
- `https://YOUR_DOMAIN/api/oauth/youtube/callback`
- `https://YOUR_DOMAIN/api/oauth/tiktok/callback`
- `https://YOUR_DOMAIN/api/oauth/meta/callback`

ใส่ URL เหล่านี้ทั้งใน Environment Variables และหน้า Developer Console ของผู้ให้บริการ

## 4. Environment Variables
คัดลอกจาก `.env.example` ไปตั้งใน Vercel:
- Core: `APP_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET`
- Storage: `BLOB_READ_WRITE_TOKEN` (ผูก Vercel Blob)
- Database: `DATABASE_URL`
- Encryption: `TOKEN_ENCRYPTION_KEY`
- Google: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- TikTok: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `TIKTOK_REDIRECT_URI`
- Meta: `META_APP_ID`, `META_APP_SECRET`, `META_REDIRECT_URI`

## 5. API routes ที่มี
- `POST /api/login` — Admin login
- `POST /api/logout` — logout
- `GET /api/health` — health + connection status
- `POST /api/posts` — upload Blob + create post + create jobs
- `GET /api/jobs` — list jobs
- `GET /api/oauth/:provider/start` — create provider authorization URL (provider values: `youtube`, `tiktok`, `meta`)
- `GET /api/oauth/:provider/callback` — callback landing placeholder; **ยังไม่แลก token**
- `GET /api/cron/process` — Vercel Cron moves due jobs to `ready_for_worker`

## 6. ขั้นตอนเพื่อเปิดใช้งานการโพสต์จริง
ทำทีละแพลตฟอร์ม โดยแนะนำเริ่ม YouTube:
1. ทำ callback token exchange พร้อมตรวจ state/PKCE ตามเอกสารผู้ให้บริการ
2. ดึง channel/page/account identifiers และขอ scopes เท่าที่จำเป็น
3. เก็บ access/refresh tokens ด้วย AES-256-GCM (`src/lib/crypto.ts`) และเก็บใน `social_accounts`
4. ทำ worker ที่ claim jobs แบบ atomic/idempotent, refresh token, อัปโหลดไฟล์ตามขั้นตอน resumable/chunked ของ provider
5. บันทึก provider post ID และสถานะจริง (`published`/`failed`); ทำ retry/backoff และ webhook/polling
6. ทดสอบกับบัญชีและแอปที่ผ่านการอนุมัติ ก่อนเปิดใช้ production

### เอกสารทางการ
- Vercel Functions: https://vercel.com/docs/functions
- Vercel Blob: https://vercel.com/docs/vercel-blob
- Vercel Cron Jobs: https://vercel.com/docs/cron-jobs
- Neon: https://neon.tech/docs
- TikTok Content Posting API: https://developers.tiktok.com/doc/content-posting-api-get-started
- YouTube Data API upload: https://developers.google.com/youtube/v3/guides/uploading_a_video
- Facebook Reels API: https://developers.facebook.com/docs/video-api/guides/reels-publishing/
- Instagram Content Publishing: https://developers.facebook.com/docs/instagram-platform/content-publishing/

## Local development
```bash
npm install
cp .env.example .env.local
npm run dev
```
ต้องตั้งค่า DB, Blob และ secrets ก่อนทดสอบ API ที่เกี่ยวข้อง เปิด `http://localhost:3000`.

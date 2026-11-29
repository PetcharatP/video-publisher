# Video Publisher — Vercel Deployment

โปรเจกต์ Next.js สำหรับ Deploy บน Vercel โดยใช้ Neon PostgreSQL และ Vercel Blob

## Deploy

1. Push โฟลเดอร์นี้ขึ้น GitHub repository
2. Import repository ใน Vercel
3. ตั้งค่า Environment Variables ตาม `.env.example` ใน Vercel Project Settings → Environment Variables
4. สร้าง Neon database และรัน SQL ใน `db/schema.sql`
5. สร้าง Vercel Blob Store แล้วใส่ `BLOB_READ_WRITE_TOKEN`
6. Deploy ใหม่หลังเพิ่ม Environment Variables

## Environment Variables

- `DATABASE_URL` — Neon PostgreSQL connection string
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob read/write token
- `ADMIN_PASSWORD` — รหัสผ่านเข้า dashboard
- `SESSION_SECRET` — secret สำหรับ session
- `TOKEN_ENCRYPTION_KEY` — Base64 key สำหรับเข้ารหัส token (สร้างด้วย `openssl rand -base64 32`)
- `CRON_SECRET` — secret สำหรับป้องกัน cron endpoint
- `APP_URL` — URL ของเว็บไซต์บน Vercel เช่น `https://your-project.vercel.app`

## Vercel Hobby Cron

ไฟล์ `vercel.json` ตั้ง Cron เป็นวันละครั้ง เวลา 02:00 UTC (09:00 น. ประเทศไทย) เพื่อให้เข้ากับข้อจำกัดของ Vercel Hobby ที่รองรับ Cron วันละครั้งเท่านั้น หากใช้ Vercel Pro และต้องการประมวลผลคิวถี่ขึ้น สามารถเปลี่ยน schedule เป็น `*/5 * * * *` หรือช่วงเวลาที่ต้องการตามสิทธิ์แพ็กเกจ

## ข้อจำกัดปัจจุบัน

- API สำหรับบันทึกโพสต์และคิวงานพร้อมโครงสร้างฐานข้อมูลแล้ว
- OAuth callback และการเชื่อม API เพื่อเผยแพร่จริงไปยัง TikTok, YouTube, Facebook และ Instagram ยังเป็น placeholder/ต้องพัฒนา adapter และผ่านสิทธิ์ของแต่ละแพลตฟอร์มก่อน
- Cron บน Hobby ทำงานวันละครั้ง จึงไม่เหมาะกับการโพสต์ตามเวลาที่ต้องแม่นยำระดับนาที

## Local development

ใช้ `npm install` และ `npm run dev` ได้ แต่โปรเจกต์ชุดนี้จัดทำเพื่อ Deploy บน Vercel โดยใช้ Neon และ Vercel Blob เป็นบริการภายนอก

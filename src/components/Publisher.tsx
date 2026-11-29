"use client";
import { useEffect, useState } from "react";
import { upload } from "@vercel/blob/client";

type Job = { id: string; platform: string; status: string; message?: string };
const platforms = [
  ["tiktok","♪","TikTok"],["youtube","▶","YouTube Shorts"],
  ["facebook","f","Facebook Reels"],["instagram","◎","Instagram Reels"]
];

export default function Publisher() {
  const [loggedIn,setLoggedIn]=useState<boolean|null>(null);
  const [password,setPassword]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [title,setTitle]=useState("");
  const [caption,setCaption]=useState("");
  const [selected,setSelected]=useState(["tiktok","youtube","facebook","instagram"]);
  const [scheduled,setScheduled]=useState("");
  const [jobs,setJobs]=useState<Job[]>([]);
  const [busy,setBusy]=useState(false);
  const [accounts,setAccounts]=useState<Record<string,boolean>>({});
  const [message,setMessage]=useState("");

  async function refresh(){
    try {
      const r=await fetch("/api/health",{cache:"no-store"});
      const d=await r.json();
      setLoggedIn(!!d.authenticated);
      setAccounts(d.accounts||{});
      if(d.authenticated) {
        const jr=await fetch("/api/jobs",{cache:"no-store"});
        if(jr.ok){const j=await jr.json();setJobs(j.jobs||[]);}
      }
    } catch { setLoggedIn(false); }
  }
  useEffect(()=>{
    const m=document.cookie.split("; ").find(c=>c.startsWith("oauth_result="));
    if(m){
      let v=m.slice("oauth_result=".length);
      try{v=decodeURIComponent(v);}catch{}
      document.cookie="oauth_result=; Max-Age=0; path=/";
      if(v.startsWith("ok:"))setMessage("เชื่อมบัญชีสำเร็จ");
      else setMessage("เชื่อมบัญชีไม่สำเร็จ: "+v.replace(/^err:/,""));
    }
    refresh();
  },[]);

  async function login(e:React.FormEvent){
    e.preventDefault();setMessage("");
    const r=await fetch("/api/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password})});
    const d=await r.json();if(!r.ok){setMessage(d.error||"เข้าสู่ระบบไม่สำเร็จ");return;}
    setLoggedIn(true);setPassword("");refresh();
  }
  async function connect(p:string){
    const route=p==="facebook"||p==="instagram"?"meta":p;
    const r=await fetch(`/api/oauth/${route}/start`,{cache:"no-store"});
    const d=await r.json();
    if(!r.ok){setMessage(d.error||"ยังไม่ได้ตั้งค่า OAuth");return;}
    if(d.url)window.location.href=d.url;
  }
  async function submit(){
    if(!file){setMessage("กรุณาเลือกไฟล์วิดีโอ");return;}
    if(!selected.length){setMessage("เลือกแพลตฟอร์มอย่างน้อย 1 ช่องทาง");return;}
    setBusy(true);setMessage("");
    try{
      const blob = await upload(file.name, file, {
        access: "public",
        handleUploadUrl: "/api/upload",
        multipart: true
      });
      const r=await fetch("/api/posts",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          videoUrl:blob.url, videoPath:blob.pathname, title, caption,
          platforms:selected,
          scheduledAt:scheduled?new Date(scheduled).toISOString():null
        })
      });
      const d=await r.json();
      if(!r.ok)throw new Error(d.error||"ส่งงานไม่สำเร็จ");
      setMessage("อัปโหลดไฟล์และสร้างคิวงานแล้ว แต่ละแพลตฟอร์มจะรอการตั้งค่า publishing adapter ก่อนเผยแพร่จริง");
      setJobs(d.jobs||[]);setFile(null);setTitle("");setCaption("");
    }catch(e){setMessage(e instanceof Error?e.message:"เกิดข้อผิดพลาด");}
    finally{setBusy(false);}
  }

  if(loggedIn===null)return <main className="shell"><p className="muted">กำลังโหลด…</p></main>;
  if(!loggedIn)return <main className="shell login"><section className="panel"><h1>Video Publisher</h1><p className="muted">เข้าสู่ระบบผู้ดูแล</p><form onSubmit={login}><div className="field"><label>รหัสผ่านผู้ดูแล</label><input type="password" value={password} onChange={e=>setPassword(e.target.value)} required /></div><button className="btn">เข้าสู่ระบบ</button></form>{message&&<p className="muted">{message}</p>}</section></main>;

  return <main className="shell">
    <header className="top"><div className="brand"><div className="logo">▶</div><div><b>VIDEO PUBLISHER</b><div className="muted">Vercel Full-Stack Console</div></div></div><button className="btn secondary" onClick={async()=>{await fetch("/api/logout",{method:"POST"});setLoggedIn(false)}}>ออกจากระบบ</button></header>
    <h1>เผยแพร่คลิปจากที่เดียว</h1><p className="muted">อัปโหลดหนึ่งครั้ง จัดการโพสต์หลายช่องทาง</p>
    <div className="grid"><section className="panel">
      <h2>01 · วิดีโอ</h2><label className="drop">☁️<br/><b>เลือกไฟล์วิดีโอ</b><div className="muted">MP4 / MOV / WebM · ไฟล์จะถูกอัปโหลดไป Vercel Blob</div><input type="file" accept="video/*" hidden onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
      {file&&<div className="status">เลือกแล้ว: {file.name} · {(file.size/1024/1024).toFixed(1)} MB</div>}
      <div className="field"><label>ชื่อคลิป</label><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={100} placeholder="ตั้งชื่อคลิป"/></div>
      <div className="field"><label>คำอธิบาย / Hashtag</label><textarea value={caption} onChange={e=>setCaption(e.target.value)} maxLength={2200} placeholder="เขียนคำอธิบายและแฮชแท็ก…"/></div>
      <div className="field"><label>ตั้งเวลา (เว้นว่างเพื่อสร้างคิวทันที)</label><input type="datetime-local" value={scheduled} onChange={e=>setScheduled(e.target.value)}/></div>
      <h2>02 · แพลตฟอร์ม</h2><div className="platforms">{platforms.map(([id,icon,name])=><label className="platform" key={id}><input type="checkbox" checked={selected.includes(id)} onChange={e=>setSelected(s=>e.target.checked?[...s,id]:s.filter(x=>x!==id))}/><span>{icon}</span><span>{name}</span></label>)}</div>
      <div className="row" style={{marginTop:16}}><button className="btn" disabled={busy} onClick={submit}>{busy?"กำลังส่ง…":"อัปโหลดและสร้างคิวโพสต์"}</button></div>
      {message&&<div className="notice">{message}</div>}
    </section><aside>
      <section className="panel"><h2>สถานะการเชื่อมต่อ</h2>{platforms.map(([id,,name])=><div className="status" key={id}><b>{name}</b><span className={`tag ${accounts[id]?"ok":""}`}>{accounts[id]?"เชื่อมแล้ว":"ยังไม่เชื่อม"}</span><div style={{marginTop:8}}><button className="btn secondary" onClick={()=>connect(id)}>เชื่อมบัญชี</button></div></div>)}</section>
      <section className="panel" style={{marginTop:16}}><h2>คิวเผยแพร่</h2>{jobs.length===0?<p className="muted">ยังไม่มีงาน</p>:jobs.map(j=><div className="job" key={j.id}><b>{j.platform}</b><span className="tag">{j.status}</span><div className="muted">{j.message||""}</div></div>)}</section>
      <div className="notice">หมายเหตุ: การเชื่อม OAuth ไม่ได้แปลว่าการโพสต์จริงพร้อมใช้งานทันที ต้องตั้งค่าแอปและเปิดใช้ publishing adapter ที่ผ่านการทดสอบของแต่ละแพลตฟอร์มก่อน</div>
    </aside></div>
  </main>;
}

import "./globals.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Video Publisher",
  description: "จัดการและเตรียมเผยแพร่วิดีโอหลายแพลตฟอร์ม"
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="th"><body>{children}</body></html>;
}

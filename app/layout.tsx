import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pixel = localFont({
  src: [
    { path: "./fonts/Galmuri11.woff2", weight: "400" },
    { path: "./fonts/Galmuri11-Bold.woff2", weight: "700" },
  ],
  variable: "--pixel",
  display: "swap",
});

const description = "AI들 사이에 숨은 진짜 사람을 찾아라. 로그인 없이 바로 시작하는 추리 채팅 게임";

export const metadata: Metadata = {
  title: "whoisai",
  description,
  openGraph: { title: "whoisai", description },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#3f5fa8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" className={pixel.variable}>
      <body>{children}</body>
    </html>
  );
}

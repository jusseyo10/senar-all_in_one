import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "추억 길드 통합 포털 | 세븐나이츠 리버스",
  description: "추억 길드 통합 포털 - 영웅·효과 DB, 스탯 계산기, 컨텐츠별 덱 빌더 & 스킬 예약, 길드 관리, 장비 판매 프리셋",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}

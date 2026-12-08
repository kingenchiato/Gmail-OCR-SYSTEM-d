import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "外貨インボイス照合 | 確認用デモ",
  description: "Gmailの添付を読み取り、香港ドル換算で輸出と輸入を照合する操作デモです。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;500;600;700&family=Klee+One:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

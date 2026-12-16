import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "KreasiWarga",
  description: "Platform kreativitas warga untuk perlombaan, karya digital, dan penilaian tingkat RT/RW.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
        <link rel="stylesheet" href="/css/kreasiwarga.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}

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
        <link rel="stylesheet" href="/css/kreasiwarga.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}

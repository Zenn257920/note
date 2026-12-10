import type { Metadata } from "next";
import { Manrope, Noto_Sans_Myanmar } from "next/font/google";

import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-manrope",
  display: "swap",
});

const notoSansMyanmar = Noto_Sans_Myanmar({
  subsets: ["myanmar"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-myanmar",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Notebook — notes.kaunghtetzanthar.com",
  description: "စာ + Checklist မှတ်စု — Tag နဲ့ရှာ၊ ဘယ်နေရာကနေမဆို ဝင်ကြည့်၊ ဝင်မှတ်။",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="my">
      <body
        className={`${manrope.variable} ${notoSansMyanmar.variable}`}
        style={{
          // Manrope for Latin, Noto Sans Myanmar for Burmese.
          ["--font-notebook" as string]:
            "var(--font-manrope), var(--font-noto-myanmar), system-ui, sans-serif",
        }}
      >
        {children}
      </body>
    </html>
  );
}

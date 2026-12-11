import type { Metadata } from "next";
import {
  Bricolage_Grotesque,
  Caveat,
  Noto_Sans_Myanmar,
} from "next/font/google";

import { LanguageProvider } from "@/lib/i18n";
import "./globals.css";

// Barhtwin-style display font (English) + handwritten accent font.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-caveat",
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
  description:
    "Text + checklist notes — search by tag, view and write from anywhere.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${bricolage.variable} ${caveat.variable} ${notoSansMyanmar.variable}`}
        style={{
          // Bricolage Grotesque for Latin, Noto Sans Myanmar for Burmese.
          ["--font-notebook" as string]:
            "var(--font-bricolage), var(--font-noto-myanmar), system-ui, sans-serif",
          ["--font-display" as string]:
            "var(--font-bricolage), var(--font-noto-myanmar), system-ui, sans-serif",
          ["--font-hand" as string]:
            "var(--font-caveat), var(--font-noto-myanmar), cursive",
        }}
      >
        {/* Apply a saved Myanmar choice before hydration so the
            first paint is already in the right language. Default
            is English when nothing is saved. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var l=localStorage.getItem('notebook-lang');if(l==='my'){document.documentElement.lang='my';}}catch(e){}`,
          }}
        />
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}

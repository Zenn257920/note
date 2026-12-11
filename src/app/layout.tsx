import type { Metadata } from "next";
// Self-hosted fonts via Fontsource (npm packages, no Google Fonts fetch
// at build time): Vercel's build failed fetching these from Google Fonts
// ("Cannot read properties of null" in next/font/google), so the fonts
// now come from node_modules instead.
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/caveat";
import "@fontsource-variable/noto-sans-myanmar";

import { LanguageProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import "./globals.css";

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
        style={{
          // Bricolage Grotesque for Latin, Noto Sans Myanmar for Burmese.
          ["--font-notebook" as string]:
            '"Bricolage Grotesque Variable", "Noto Sans Myanmar Variable", system-ui, sans-serif',
          ["--font-display" as string]:
            '"Bricolage Grotesque Variable", "Noto Sans Myanmar Variable", system-ui, sans-serif',
          ["--font-hand" as string]:
            '"Caveat Variable", "Noto Sans Myanmar Variable", cursive',
        }}
      >
        {/* Apply saved language + theme before hydration so the
            first paint is already in the right language and theme.
            Theme default is the system preference on first visit. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var l=localStorage.getItem('notebook-lang');if(l==='my'){document.documentElement.lang='my';}var th=localStorage.getItem('notebook-theme');if(th!=='light'&&th!=='dark'){th=(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light';}document.documentElement.dataset.theme=th;}catch(e){}`,
          }}
        />
        <LanguageProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}

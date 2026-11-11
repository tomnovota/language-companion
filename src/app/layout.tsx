import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { isThemePreference, locales, themeCookie } from "./i18n";
import { requestLocale } from "./i18n/server";
import { PreferencesProvider } from "./preferences";

export const metadata: Metadata = {
  title: "Language Companion",
  description: "A learning companion for navigating real-world conversations.",
  // Added to the home screen, the app opens full screen like an installed app.
  appleWebApp: { capable: true, title: "Companion", statusBarStyle: "default" }
};

export const viewport: Viewport = {
  // The browser bar takes the app background; app/preferences.tsx updates it when the theme changes.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#121815" }
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

// Runs before the first paint: resolves the "system" theme from the phone's setting, so the dark
// theme never flashes light first. The server already knows an explicit light or dark choice.
const themeScript = `(function(){try{var r=document.documentElement,p=r.getAttribute("data-theme-preference");var d=p==="dark"||(p!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);r.setAttribute("data-theme",d?"dark":"light");}catch(e){}})();`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = requestLocale();
  const savedTheme = cookies().get(themeCookie)?.value;
  const theme = isThemePreference(savedTheme) ? savedTheme : "system";
  return (
    // suppressHydrationWarning: the script above may change data-theme before React hydrates.
    <html lang={locales[locale].tag} data-theme={theme === "dark" ? "dark" : "light"} data-theme-preference={theme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <PreferencesProvider initialLocale={locale} initialTheme={theme}>{children}</PreferencesProvider>
      </body>
    </html>
  );
}

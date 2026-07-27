import type { Metadata } from "next";
import { DM_Mono, DM_Sans, Inter, Manrope, Outfit, Playfair_Display, Syne } from "next/font/google";
import Script from "next/script";
import "./globals.css";

const dashboardThemeScript = `
(() => {
  try {
    const pathname = window.location.pathname;
    const isDashboardRoute = pathname === "/" || pathname === "/organizations" || pathname.startsWith("/organizations/");
    if (!isDashboardRoute) return;

    const storedTheme = window.localStorage.getItem("marketing-sites-dashboard-theme");
    if (storedTheme === "light" || storedTheme === "dark") {
      document.documentElement.dataset.dashboardTheme = storedTheme;
    }
  } catch {}
})();
`;

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  display: "swap",
});

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  display: "swap",
});

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Marketing Site Builder",
  description: "A workspace for managing Strapi-backed marketing sites.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning lang="en" className={`${playfair.variable} ${dmSans.variable} ${outfit.variable} ${inter.variable} ${syne.variable} ${manrope.variable} ${dmMono.variable}`}>
      <head>
        <Script id="dashboard-theme-init" strategy="beforeInteractive">{dashboardThemeScript}</Script>
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}

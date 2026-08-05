import { DM_Mono, Manrope } from "next/font/google";

const dashboardSans = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

const dashboardMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const dashboardFontVariables = `${dashboardSans.variable} ${dashboardMono.variable}`;
export const dashboardFontClassName = dashboardSans.className;

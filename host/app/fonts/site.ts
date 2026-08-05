import {
  DM_Mono,
  DM_Sans,
  Inter,
  Manrope,
  Outfit,
  Playfair_Display,
  Syne,
} from "next/font/google";

// CMS font selection happens at request time. The approved font faces must be
// statically declared for next/font, while preload stays disabled so browsers
// fetch only the families selected by the resolved Site CSS variables.
const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin"], display: "swap", preload: false });
const dmSans = DM_Sans({ variable: "--font-dm-sans", subsets: ["latin"], display: "swap", preload: false });
const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"], display: "swap", preload: false });
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap", preload: false });
const syne = Syne({ variable: "--font-syne", subsets: ["latin"], display: "swap", preload: false });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], display: "swap", preload: false });
const dmMono = DM_Mono({ variable: "--font-dm-mono", subsets: ["latin"], weight: "400", display: "swap", preload: false });

export const siteFontVariables = [
  playfair.variable,
  dmSans.variable,
  outfit.variable,
  inter.variable,
  syne.variable,
  manrope.variable,
  dmMono.variable,
].join(" ");

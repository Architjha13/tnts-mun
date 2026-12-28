import type { Metadata } from "next";
import { headers } from "next/headers";
import { account } from "@/lib/db";
import { clearance } from "@/lib/desk";
import { siteURL } from "@/lib/site";
import { SiteHeader } from "./landing/header";
import { Footer } from "./landing/community";
import localFont from "next/font/local";
import { Intro } from "./landing/intro";
import { WheelScroll } from "./landing/effects";
import "lenis/dist/lenis.css";
import "./site.css";
import { Announcement } from "./landing/announcement";
import { Gavel } from "./landing/gavel";
import "./launch.css";
import { settings, accepting } from "@/lib/launch";
import { Motion } from "./landing/motion";

const display = localFont({
  src: "./fonts/unbounded.woff2",
  weight: "200 900",
  display: "swap",
  variable: "--unbounded",
});
const mono = localFont({
  src: "./fonts/jetbrains-mono.woff2",
  weight: "100 800",
  display: "swap",
  variable: "--jetbrains",
});
const title = "The Near Touch Summit | TNTS MUN";
const description =
  "Chapter II brings MUN, Debates, Moot Court and Youth Parliament to The Near Touch Summit. Check registration dates, follow announcements and explore Chapter I (2026).";
export const metadata: Metadata = {
  metadataBase: siteURL,
  title: { default: title, template: "%s | TNTS MUN" },
  description,
  icons: {
    icon: { url: "/favicon.svg?v=2", type: "image/svg+xml" },
    apple: "/images/tnts-logo.webp",
  },
  openGraph: {
    type: "website",
    url: siteURL,
    siteName: "TNTS MUN",
    title,
    description,
    images: [
      {
        url: "/share.png?v=2",
        width: 1200,
        height: 630,
        alt: "The Near Touch Summit, Model United Nations",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/share.png?v=2"],
  },
};
const prepaint = `try{if(localStorage.getItem("tnts-theme")==="light")document.documentElement.dataset.theme="light"}catch{}
try{
 const seen="tnts-curtain-v2";
 if(!sessionStorage.getItem(seen)){
   sessionStorage.setItem(seen,"1");
   if(!matchMedia("(prefers-reduced-motion: reduce)").matches)document.documentElement.dataset.curtain="on";
 }
}catch{}`;
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const [session,flags] = await Promise.all([account().catch(() => null),settings()]);
  const hq=session?.profile.role==="admin" || (session?.profile.role==="secretariat" && !!(await clearance())?.member);
  const delegatesOpen=accepting(flags);
  const teamOpen=flags.secretariat_apps_open;
  return (
    <html
      className={display.variable + " " + mono.variable}
      lang="en"
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: prepaint }} />
      </head>
      <body>
        <Intro />
        <div className="film" aria-hidden="true" />
        <WheelScroll />
        <Motion />
        <Gavel />
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Announcement open={delegatesOpen} team={teamOpen} live={flags.chapter2_edition_live}/>
        <SiteHeader hq={hq} delegatesOpen={delegatesOpen} team={teamOpen} role={session?.profile.role} />
        <main id="main" tabIndex={-1}>
          {children}
        </main>
        <Footer delegatesOpen={delegatesOpen} team={teamOpen}/>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import { AuthBoundarySync } from "@/components/auth/AuthBoundarySync";
import { ThemeProvider } from "@/components/theme-provider";
import { InstantPage } from "@/components/InstantPage";
import { WaitlistProvider } from "@/components/waitlist/WaitlistProvider";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { rootMetadata } from "@/lib/seo/metadata";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  display: "swap",
  variable: "--pp-font-body",
});

const satoshi = localFont({
  src: [
    { path: "../../public/fonts/Satoshi-Light.woff2", weight: "300", style: "normal" },
    { path: "../../public/fonts/Satoshi-Regular.woff2", weight: "400", style: "normal" },
    { path: "../../public/fonts/Satoshi-Medium.woff2", weight: "500", style: "normal" },
    { path: "../../public/fonts/Satoshi-Bold.woff2", weight: "700", style: "normal" },
    { path: "../../public/fonts/Satoshi-Black.woff2", weight: "900", style: "normal" },
  ],
  display: "swap",
  variable: "--pp-font-display",
});

export const metadata: Metadata = rootMetadata;

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${satoshi.variable}`}>
      <body>
        <ThemeProvider>
          <WaitlistProvider>{children}</WaitlistProvider>
        </ThemeProvider>
        <AuthBoundarySync />
        <InstantPage />
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}

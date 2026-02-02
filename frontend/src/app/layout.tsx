import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { InstantPage } from "@/components/InstantPage";
import "./globals.css";

export const metadata: Metadata = {
  title: "PresentPro",
  description: "Privacy-first practice for confident presentations."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://api.fontshare.com/v2/css?f[]=satoshi@300,400,500,700,900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
          <ThemeProvider>{children}</ThemeProvider>
          <InstantPage />
        </body>
    </html>
  );
}

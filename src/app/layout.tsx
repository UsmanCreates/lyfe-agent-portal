import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

import { MswProvider } from "@/components/providers/msw-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { QueryProvider } from "@/lib/api/query-client";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

// `title.template` lets each route's own metadata supply just its segment
// ("Sign in") and we automatically render "Sign in · Lyfe". The `default`
// is what we render when a route doesn't set its own title.
export const metadata: Metadata = {
  title: {
    default: "Lyfe Agent Portal",
    template: "%s · Lyfe",
  },
  description: "Agent portal for Lyfe digital wallet top-ups in The Gambia.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning is required by next-themes: the provider adds a
    // class to <html> on the client before React hydrates, which would otherwise
    // mismatch the server-rendered markup.
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <MswProvider>
            <QueryProvider>{children}</QueryProvider>
          </MswProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}

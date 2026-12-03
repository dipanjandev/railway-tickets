import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import type { ReactNode } from "react";

import "./globals.css";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "RailSheba — Express Railway E-Ticketing",
  description:
    "Bangladesh Railway segment-aware ticket booking, live seat locking, and QR e-tickets.",
};

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: Readonly<RootLayoutProps>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(fontMono.variable, "font-sans", geist.variable)}
    >
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 antialiased">
        <ThemeProvider>
          <Toaster>
            <Navbar />
            <div className="flex-1">{children}</div>
            <Footer />
          </Toaster>
        </ThemeProvider>
      </body>
    </html>
  );
}

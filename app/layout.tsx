import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LeadFlow: capture leads and follow up on time", template: "%s | LeadFlow" },
  description: "Capture leads. Track progress. Automate follow-ups. A demo app with made-up data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable} data-scroll-behavior="smooth">
      <body className="min-h-dvh">
        {children}
        <Toaster position="top-right" closeButton />
      </body>
    </html>
  );
}

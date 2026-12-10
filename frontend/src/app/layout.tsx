"use client";

import "./globals.css";
import { useState } from "react";
import { MarketplaceProvider } from "@/lib/store-context";
import Navbar from "@/components/Navbar";
import AiAssistantDrawer from "@/components/AiAssistantDrawer";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const [assistantOpen, setAssistantOpen] = useState(false);

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-slate-900">
        <MarketplaceProvider>
          <Navbar onOpenAssistant={() => setAssistantOpen(true)} />
          <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          <AiAssistantDrawer isOpen={assistantOpen} onClose={() => setAssistantOpen(false)} />
        </MarketplaceProvider>
      </body>
    </html>
  );
}
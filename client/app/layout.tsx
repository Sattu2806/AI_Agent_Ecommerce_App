import type { Metadata } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/contexts/cart-context";
import { ChatSidebarProvider } from "@/contexts/chat-sidebar-context";
import { ChatSidebar } from "@/components/chat/chat-sidebar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Commerce Store",
  description: "AI-powered e-commerce store with AI search and a shopping assistant",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} antialiased`}
      >
        <CartProvider>
          <ChatSidebarProvider>
            {children}
            <ChatSidebar />
          </ChatSidebarProvider>
        </CartProvider>
      </body>
    </html>
  );
}

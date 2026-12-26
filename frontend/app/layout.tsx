import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { SessionBootstrap } from "@/components/auth/SessionBootstrap";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { GlobalModals } from "@/components/ui/GlobalModals";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ServerPing } from "@/components/ui/ServerPing";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CodeCollab — AI-Powered Developer Collaboration",
  description:
    "Real-time collaborative coding with AI assistance, CRDT-based sync, and secure execution sandboxes.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('unhandledrejection', function(event) {
                if (event.reason && typeof event.reason === 'object' && !(event.reason instanceof Error)) {
                  event.preventDefault();
                }
              }, true);
            `
          }}
        />
      </head>
      <body className={inter.className} suppressHydrationWarning>
        <ThemeProvider>
          <ServerPing />
          <SessionBootstrap />
          {children}
          <GlobalModals />
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}

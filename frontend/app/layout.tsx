import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./home.css";
import { SessionBootstrap } from "@/components/auth/SessionBootstrap";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { GlobalModals } from "@/components/ui/GlobalModals";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { GlobalTooltip } from "@/components/ui/GlobalTooltip";
import { ServerPing } from "@/components/ui/ServerPing";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "CollabCode — Real-time Collaborative IDE",
  description:
    "Write, execute, and review code together in real time with CRDT sync, local 7-language execution, AI assistance, and WebRTC video calls.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`dark ${inter.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.addEventListener('unhandledrejection', function(event) {
                if (event.reason && typeof event.reason === 'object' && !(event.reason instanceof Error)) {
                  event.preventDefault();
                }
              }, true);
            `,
          }}
        />
      </head>
      <body className="font-sans antialiased bg-background text-foreground" suppressHydrationWarning>
        <ThemeProvider>
          <ServerPing />
          <SessionBootstrap />
          {children}
          <GlobalModals />
          <ToastProvider />
          <GlobalTooltip />
        </ThemeProvider>
      </body>
    </html>
  );
}

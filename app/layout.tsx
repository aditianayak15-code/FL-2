import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";
import { ProjectProvider } from "@/components/ProjectProvider";

export const metadata: Metadata = {
  title: "Alignify — Settle it before you build it",
  description:
    "Turn an unclear client message into a checked, agreed project brief. Voice or text in, labels, quotes, open questions and a build plan out.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f6f1e7",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <ProjectProvider>
          <AppShell>{children}</AppShell>
        </ProjectProvider>
      </body>
    </html>
  );
}

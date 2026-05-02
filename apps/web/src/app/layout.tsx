import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth-context";
import AnalyticsBootstrap from "@/components/AnalyticsBootstrap";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Skill Assessment",
  description: "Evaluate candidates based on their ability to use LLM tools",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <AnalyticsBootstrap />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

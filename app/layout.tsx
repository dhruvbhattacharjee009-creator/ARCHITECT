import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ARCHITECT — AI Engineering Workspace",
  description: "Plan, build, test, and understand software with a coordinated AI engineering team."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
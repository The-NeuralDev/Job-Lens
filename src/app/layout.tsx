import type { Metadata } from "next";
import "@/styles/globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: "JobLens — AI Job Search & Resume Analytics",
  description:
    "Analyze LinkedIn job postings against your resume with LangGraph & Gemini, and generate tailored 2-page resumes.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f] antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { HeroShowcase } from "@/components/landing/hero-showcase";

export default async function LandingPage() {
  const session = await auth();
  const isSignedIn = !!session?.user?.id;

  if (isSignedIn) {
    redirect("/dashboard/analyze");
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Minimal Header */}
      <header className="sticky top-0 z-30 bg-[#f5f5f7]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-base font-bold tracking-[0.22em] text-[#1d1d1f] uppercase"
          >
            JobLens
          </Link>
        </div>
      </header>

      <HeroShowcase isSignedIn={isSignedIn} />
    </div>
  );
}

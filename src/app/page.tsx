import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { HeroShowcase } from "@/components/landing/hero-showcase";
import { UserGreeting } from "@/components/landing/user-greeting";

export default async function LandingPage() {
  const session = await auth();
  const isSignedIn = !!session?.user?.id;

  if (session?.user?.id) {
    const existingResume = await prisma.resume.findFirst({
      where: { userId: session.user.id },
      select: { id: true },
    });
    if (existingResume) {
      redirect("/dashboard/analyze");
    }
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

          <div className="flex items-center gap-3">
            {isSignedIn ? (
              <UserGreeting
                name={session.user?.name}
                email={session.user?.email}
              />
            ) : (
              <>
                <Link
                  href="/auth/signin"
                  className="rounded-full px-4 py-2 text-sm font-medium text-[#1d1d1f] transition hover:bg-black/5"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/register"
                  className="rounded-full bg-[#1d1d1f] px-4 py-2 text-sm font-medium text-white transition hover:bg-black/80"
                >
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <HeroShowcase isSignedIn={isSignedIn} />
    </div>
  );
}

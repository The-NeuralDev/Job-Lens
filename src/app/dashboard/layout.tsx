import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/layout/navbar";
import { ForceSignOut } from "@/components/auth/force-sign-out";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/?auth=1");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true },
  });

  if (!dbUser) {
    return <ForceSignOut />;
  }

  return (
    <div className="min-h-screen bg-[#f5f5f7]">
      <Navbar user={session.user} />
      <main className="mx-auto max-w-7xl px-4 pt-5 pb-0 sm:px-6 sm:pt-8">{children}</main>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

interface UserGreetingProps {
  name?: string | null;
  email?: string | null;
}

function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function UserGreeting({ name, email }: UserGreetingProps) {
  const [greeting, setGreeting] = useState("Welcome");

  useEffect(() => {
    setGreeting(getGreeting(new Date().getHours()));
  }, []);

  const displayName = name?.trim() || email?.split("@")[0] || "there";

  return (
    <div className="flex items-center gap-2.5">
      <span className="hidden text-sm font-medium text-[#1d1d1f] sm:inline">
        {greeting}, <span className="font-semibold">{displayName}</span>
      </span>

      <button
        type="button"
        onClick={() => signOut({ callbackUrl: "/" })}
        title="Sign out"
        aria-label="Sign out"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#6e6e73] transition-colors duration-200 hover:bg-rose-50 hover:text-rose-600"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}

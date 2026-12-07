"use client";

import { useEffect, useState } from "react";
import { User } from "lucide-react";
import { AccountDialog } from "@/components/account/account-dialog";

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
  const [accountOpen, setAccountOpen] = useState(false);
  const [customName, setCustomName] = useState<string | null>(null);

  useEffect(() => {
    setGreeting(getGreeting(new Date().getHours()));
  }, []);

  const displayName =
    customName?.trim() || name?.trim() || email?.split("@")[0] || "there";

  return (
    <>
      <button
        type="button"
        onClick={() => setAccountOpen(true)}
        title="Open Account & Resumes"
        aria-label="Open Account & Resumes"
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white text-[#1d1d1f] shadow-2xs transition hover:bg-black/5 sm:h-auto sm:w-auto sm:border-0 sm:bg-transparent sm:px-3 sm:py-1.5 sm:text-sm sm:font-medium sm:shadow-none"
      >
        <User className="h-4 w-4 sm:hidden" />
        <span className="hidden sm:inline">
          {greeting}, <span className="font-semibold">{displayName}</span>
        </span>
      </button>

      <AccountDialog
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        onSaved={(updatedName) => {
          if (updatedName) setCustomName(updatedName);
        }}
      />
    </>
  );
}

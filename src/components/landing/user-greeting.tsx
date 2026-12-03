"use client";

import { useEffect, useState } from "react";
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
        title="Open Account & Job Preferences"
        className="hidden cursor-pointer rounded-full px-3 py-1.5 text-sm font-medium text-[#1d1d1f] transition hover:bg-black/5 sm:inline-flex sm:items-center sm:gap-1"
      >
        {greeting}, <span className="font-semibold">{displayName}</span>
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

"use client";

import { useEffect } from "react";
import { signOut } from "next-auth/react";
import { Loader2 } from "lucide-react";

export function ForceSignOut() {
  useEffect(() => {
    signOut({ callbackUrl: "/auth/signin" });
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-sm text-[#6e6e73]">
      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
      Session expired. Redirecting to sign in...
    </div>
  );
}

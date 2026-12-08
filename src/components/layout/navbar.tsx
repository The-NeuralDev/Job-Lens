"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useAppStore } from "@/stores/app-store";
import { UserGreeting } from "@/components/landing/user-greeting";

interface NavbarProps {
  user: {
    name?: string | null;
    email?: string | null;
  };
}

export function Navbar({ user }: NavbarProps) {
  const { activeResume, resumes, setActiveResume, setResumes } = useAppStore();

  useEffect(() => {
    if (resumes.length === 0) {
      fetch("/api/resume/upload")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.resumes?.length) {
            setResumes(data.resumes);
            if (!activeResume) {
              setActiveResume(data.resumes[0]);
            }
          }
        })
        .catch(() => null);
    }
  }, [resumes.length, activeResume, setActiveResume, setResumes]);

  return (
    <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-[#f5f5f7]/55 backdrop-blur-2xl backdrop-saturate-150 supports-[backdrop-filter]:bg-[#f5f5f7]/45">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="text-base font-bold tracking-[0.22em] text-[#1d1d1f] uppercase"
        >
          JobLens
        </Link>

        <div className="flex items-center gap-3">
          <UserGreeting name={user.name} email={user.email} />
        </div>
      </div>
    </header>
  );
}

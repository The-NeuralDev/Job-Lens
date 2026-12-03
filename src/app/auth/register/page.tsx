import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f5f5f7] px-4 py-12">
      <Link
        href="/"
        className="mb-8 text-lg font-bold tracking-[0.22em] text-[#1d1d1f] uppercase"
      >
        JobLens
      </Link>

      <div className="w-full max-w-md rounded-3xl border border-black/5 bg-white p-8 shadow-[0_12px_40px_rgba(0,0,0,0.06)]">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-[#1d1d1f]">
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-[#6e6e73]">
            Start matching your resume to your dream roles
          </p>
        </div>

        <RegisterForm />
      </div>
    </div>
  );
}

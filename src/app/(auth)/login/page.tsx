"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { loginSchema, type LoginInput } from "@/lib/validation/auth";

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginInput) {
    setServerError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password,
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setServerError("Authentication is not configured yet. Add your Supabase keys to .env.local.");
    }
  }

  return (
    <AuthShell
      eyebrow="WELCOME BACK"
      title="Sign in to 2027 OS"
      subtitle="Continue planning with intention and measuring your growth."
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-[#b4a7ff] hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[12px] text-red-200">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="email" className="block text-[11px] font-medium text-[#b5b3bc] mb-1.5">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            className="w-full rounded-lg border border-[#2d2e32] bg-[#101113] px-3 py-2.5 text-[13px] text-[#eeedf0] placeholder:text-[#5d5c63] focus:border-[#8976da] focus:outline-none"
            {...register("email")}
          />
          {errors.email && (
            <p className="mt-1 text-[11px] text-red-300">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="password" className="text-[11px] font-medium text-[#b5b3bc]">
              Password
            </label>
            <Link href="/forgot-password" className="text-[11px] text-[#b4a7ff] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            className="w-full rounded-lg border border-[#2d2e32] bg-[#101113] px-3 py-2.5 text-[13px] text-[#eeedf0] placeholder:text-[#5d5c63] focus:border-[#8976da] focus:outline-none"
            {...register("password")}
          />
          {errors.password && (
            <p className="mt-1 text-[11px] text-red-300">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Sign in
        </button>
      </form>
    </AuthShell>
  );
}

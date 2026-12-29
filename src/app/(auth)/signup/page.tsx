"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { signupSchema, type SignupInput } from "@/lib/validation/auth";

export default function SignupPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
  });

  async function onSubmit(values: SignupInput) {
    setServerError(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: values.email,
        password: values.password,
        options: {
          data: {
            full_name: values.fullName,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        },
      });

      if (error) {
        setServerError(error.message);
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      setConfirmationSent(true);
    } catch {
      setServerError("Authentication is not configured yet. Add your Supabase keys to .env.local.");
    }
  }

  return (
    <AuthShell
      eyebrow="GET STARTED"
      title="Create your workspace"
      subtitle="Set up your private 2027 OS account to start mapping your year."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-[#b4a7ff] hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      {confirmationSent ? (
        <div className="space-y-4 text-[12px] text-[#c7c5ce] leading-relaxed">
          <div className="rounded-lg border border-[#3d3650] bg-[#211e29] p-4">
            Check your email to confirm your account. Once verified, you&apos;ll be guided through onboarding.
          </div>
          <Link
            href="/login"
            className="block w-full text-center rounded-lg border border-[#2d2e32] bg-[#1a1b1e] px-4 py-2.5 text-[12px] font-medium text-[#eeedf0] hover:bg-[#222327]"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[12px] text-red-200">
              {serverError}
            </div>
          )}

          <div>
            <label htmlFor="fullName" className="block text-[11px] font-medium text-[#b5b3bc] mb-1.5">
              Full name
            </label>
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="Your name"
              className="w-full rounded-lg border border-[#2d2e32] bg-[#101113] px-3 py-2.5 text-[13px] text-[#eeedf0] placeholder:text-[#5d5c63] focus:border-[#8976da] focus:outline-none"
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="mt-1 text-[11px] text-red-300">{errors.fullName.message}</p>
            )}
          </div>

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
            <label htmlFor="password" className="block text-[11px] font-medium text-[#b5b3bc] mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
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
            Create account
          </button>
        </form>
      )}
    </AuthShell>
  );
}

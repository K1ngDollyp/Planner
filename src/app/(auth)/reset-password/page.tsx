"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { createClient } from "@/lib/supabase/client";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/validation/auth";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
  });

  async function onSubmit(values: ResetPasswordInput) {
    setServerError(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({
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
      eyebrow="NEW PASSWORD"
      title="Set a new password"
      subtitle="Choose a strong password for your 2027 OS account."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-[12px] text-red-200">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="password" className="block text-[11px] font-medium text-[#b5b3bc] mb-1.5">
            New password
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

        <div>
          <label htmlFor="confirmPassword" className="block text-[11px] font-medium text-[#b5b3bc] mb-1.5">
            Confirm password
          </label>
          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat your new password"
            className="w-full rounded-lg border border-[#2d2e32] bg-[#101113] px-3 py-2.5 text-[13px] text-[#eeedf0] placeholder:text-[#5d5c63] focus:border-[#8976da] focus:outline-none"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-[11px] text-red-300">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#8976da] bg-[#8170d4] px-4 py-2.5 text-[13px] font-medium text-white transition hover:bg-[#9685eb] disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          Update password
        </button>
      </form>
    </AuthShell>
  );
}

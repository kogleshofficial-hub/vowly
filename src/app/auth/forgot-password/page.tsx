"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setSuccess(false);
      setMessage("Enter a valid email address.");
      return;
    }
    if (!hasSupabaseConfig()) {
      setSuccess(false);
      setMessage("Password recovery is not configured in this deployment.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const redirectTo = window.location.origin +
        "/auth/callback?next=" + encodeURIComponent("/auth/reset-password");
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo,
      });
      if (error) throw error;

      setSuccess(true);
      setMessage("If an account exists for that email, a secure password reset link will be sent.");
    } catch (cause) {
      setSuccess(false);
      setMessage(cause instanceof Error ? cause.message : "The reset email could not be sent. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-canvas px-5 text-ink">
      <div className="mx-auto flex min-h-screen w-full max-w-[460px] flex-col justify-center py-10">
        <Link href="/auth" className="inline-flex items-center gap-2 text-sm font-semibold text-[#525866] transition hover:text-[#D95D39]">
          <ArrowLeft size={16} /> Back to sign in
        </Link>
        <section className="mt-7 rounded-[26px] border border-[#111315]/[0.08] bg-white p-5 sm:p-8">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D95D39]/[0.10] text-[#A84123]">
            <ShieldCheck size={22} />
          </span>
          <p className="mt-6 text-[10px] font-bold tracking-[0.15em] text-[#D95D39]">ACCOUNT RECOVERY</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.045em]">Reset your password.</h1>
          <p className="mt-2 text-sm leading-6 text-[#525866]">
            Enter the email address associated with your VOWLY account. We will send a secure reset link when an account matches.
          </p>

          <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-4">
            <label className="block text-xs font-semibold text-[#525866]">
              Email address
              <span className="relative mt-2 block">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#868C98]" />
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] pl-10 pr-3.5 text-sm text-[#111315] outline-none transition focus:border-[#D95D39]/60 focus:bg-white"
                />
              </span>
            </label>
            <button type="submit" disabled={busy} className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-55">
              {busy && <Loader2 size={16} className="animate-spin" />}
              Send reset link
            </button>
          </form>

          {message && (
            <p role={success ? "status" : "alert"} aria-live="polite" className={"mt-4 rounded-xl border px-3 py-3 text-xs leading-5 " + (success ? "border-[#15803D]/20 bg-[#DCFCE7] text-[#166534]" : "border-red-600/20 bg-red-50 text-red-800")}>
              {message}
            </p>
          )}
        </section>
        <footer className="architectural-footer mt-5">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</footer>
      </div>
    </main>
  );
}

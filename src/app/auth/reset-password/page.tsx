"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, LockKeyhole, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checking, setChecking] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkRecoverySession() {
      try {
        const { data: { user }, error } = await createClient().auth.getUser();
        if (!active) return;
        if (error || !user) {
          setMessage("This reset link is invalid or has expired. Request a new link to continue.");
          setSessionReady(false);
        } else {
          setSessionReady(true);
        }
      } catch {
        if (active) {
          setMessage("The reset link could not be verified. Request a new link to continue.");
          setSessionReady(false);
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    void checkRecoverySession();
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !sessionReady) return;

    if (password.length < 8) {
      setSuccess(false);
      setMessage("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirmPassword) {
      setSuccess(false);
      setMessage("The passwords do not match.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) throw error;
      setSuccess(true);
      setMessage("Your password has been updated. You can now continue to VOWLY.");
      setPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setSuccess(false);
      setMessage(cause instanceof Error ? cause.message : "Your password could not be updated. Request a new reset link if this continues.");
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
          <p className="mt-6 text-[10px] font-bold tracking-[0.15em] text-[#D95D39]">SECURE ACCOUNT ACCESS</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.045em]">Choose a new password.</h1>
          <p className="mt-2 text-sm leading-6 text-[#525866]">
            Use a password you have not used elsewhere.
          </p>

          {checking ? (
            <div className="mt-7 flex min-h-24 items-center justify-center gap-2 text-sm text-[#626A75]">
              <Loader2 size={17} className="animate-spin" /> Checking your secure reset link
            </div>
          ) : sessionReady ? (
            <form onSubmit={(event) => void submit(event)} className="mt-7 space-y-4">
              <label className="block text-xs font-semibold text-[#525866]">
                New password
                <span className="relative mt-2 block">
                  <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#868C98]" />
                  <input
                    required
                    minLength={8}
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] pl-10 pr-3.5 text-sm text-[#111315] outline-none transition focus:border-[#D95D39]/60 focus:bg-white"
                  />
                </span>
              </label>
              <label className="block text-xs font-semibold text-[#525866]">
                Confirm new password
                <input
                  required
                  minLength={8}
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  placeholder="Enter the same password again"
                  className="mt-2 min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 text-sm text-[#111315] outline-none transition focus:border-[#D95D39]/60 focus:bg-white"
                />
              </label>
              <button type="submit" disabled={busy || success} className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-55">
                {busy && <Loader2 size={16} className="animate-spin" />}
                Update password
              </button>
            </form>
          ) : null}

          {message && (
            <p role={success ? "status" : "alert"} aria-live="polite" className={"mt-4 rounded-xl border px-3 py-3 text-xs leading-5 " + (success ? "border-[#15803D]/20 bg-[#DCFCE7] text-[#166534]" : "border-red-600/20 bg-red-50 text-red-800")}>
              {message}
            </p>
          )}

          {success && <Link href="/dashboard" className="btn-primary mt-4 flex min-h-12 items-center justify-center rounded-xl text-sm font-bold">Continue to VOWLY</Link>}
          {!checking && !sessionReady && <Link href="/auth/forgot-password" className="btn-primary mt-4 flex min-h-12 items-center justify-center rounded-xl text-sm font-bold">Request a new reset link</Link>}
        </section>
        <footer className="architectural-footer mt-5">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</footer>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { beginInstantDemoSession, endInstantDemoSession } from "@/lib/demoSession";

function inviteDestination() {
  const params = new URLSearchParams(window.location.search);
  const resilienceCode = params.get("resilience_invite");
  if (resilienceCode && /^[a-z0-9]{6}$/i.test(resilienceCode)) {
    return "/invite/" + encodeURIComponent(resilienceCode.toUpperCase()) + "/accept";
  }
  const duelCode = params.get("duel");
  if (duelCode && /^[a-z0-9]{6}$/i.test(duelCode)) {
    return "/duel/" + encodeURIComponent(duelCode.toUpperCase()) + "/accept";
  }
  const code = params.get("invite");
  return code && /^[a-z0-9]{6}$/i.test(code)
    ? "/dashboard?invite=" + encodeURIComponent(code.toUpperCase())
    : "/dashboard";
}

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "The request could not be completed. Please try again.";
}

function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "success">("error");
  const [mode, setMode] = useState<"signup" | "signin">("signin");
  const [mounted, setMounted] = useState(false);
  const [confirmationPendingEmail, setConfirmationPendingEmail] = useState("");
  const [resendingConfirmation, setResendingConfirmation] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setMounted(true);
      const params = new URLSearchParams(window.location.search);
      const providerError = params.get("description");
      const code = params.get("error");
      if (providerError) {
        setMessage("Google sign-in could not complete: " + providerError.slice(0, 360));
        setMessageKind("error");
      } else if (code) {
        const messages: Record<string, string> = {
          oauth: "Google sign-in was cancelled or declined by the provider.",
          missing_code: "The sign-in provider did not return an authorization code. Try again.",
          configuration: "VOWLY could not connect to its authentication service. Try again later.",
          confirmation: "VOWLY could not finish the sign-in confirmation. Start again.",
          profile: "Your account was verified, but your profile could not be prepared. Contact support if this continues.",
        };
        setMessage(messages[code] || "Sign-in could not be completed. Please try again.");
        setMessageKind("error");
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  function openDemo(reason?: string) {
    try {
      beginInstantDemoSession();
      setMessageKind("success");
      setMessage(reason || "You are viewing a local preview. Changes remain in this browser.");
      router.push("/dashboard");
    } catch {
      setMessageKind("error");
      setMessage("Instant Demo Mode could not start. Check browser storage permissions.");
    }
  }

  async function completeInviteAfterAuth(supabase: ReturnType<typeof createClient>, destination: string): Promise<boolean> {
    const match = destination.match(/^\/invite\/([a-z0-9]{6})\/accept$/i);
    if (!match) return false;
    const { error } = await supabase.rpc("accept_squad_resilience_invite", {
      p_code: match[1].toUpperCase(),
    });
    if (error) throw error;
    router.push("/dashboard");
    return true;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setMessageKind("error");
      setMessage("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setMessageKind("error");
      setMessage("Your password must contain at least 8 characters.");
      return;
    }
    if (!hasSupabaseConfig()) {
      setMessageKind("error");
      setMessage("Authentication is not configured in this deployment. You can still open the local preview.");
      return;
    }

    setBusy(true);
    setMessage("");
    endInstantDemoSession();

    try {
      const supabase = createClient();
      const next = inviteDestination();
      const emailRedirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);

      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo },
        });
        if (error) throw error;

        if (!data.session) {
          setConfirmationPendingEmail(cleanEmail);
          setMessageKind("success");
          setMessage("Account created. Check your email for the confirmation link before signing in.");
          return;
        }
        if (await completeInviteAfterAuth(supabase, next)) return;
        router.push(next);
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw error;
      if (!data.user?.id) throw new Error("The authentication service did not return a valid account.");
      if (await completeInviteAfterAuth(supabase, next)) return;
      router.push(next);
    } catch (error) {
      setMessageKind("error");
      setMessage(messageFrom(error));
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!confirmationPendingEmail || resendingConfirmation) return;

    setResendingConfirmation(true);
    setMessage("");
    try {
      const supabase = createClient();
      const next = inviteDestination();
      const emailRedirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: confirmationPendingEmail,
        options: { emailRedirectTo },
      });
      if (error) throw error;

      setMessageKind("success");
      setMessage("A new confirmation link has been requested. Check your inbox and spam folder.");
    } catch (error) {
      setMessageKind("error");
      setMessage(messageFrom(error));
    } finally {
      setResendingConfirmation(false);
    }
  }

  async function google() {
    if (busy) return;
    if (!hasSupabaseConfig()) {
      setMessageKind("error");
      setMessage("Google sign-in is not configured in this deployment. Try email sign-in or the local preview.");
      return;
    }

    setBusy(true);
    setMessage("");
    endInstantDemoSession();
    try {
      const supabase = createClient();
      const next = inviteDestination();
      const redirectTo = window.location.origin + "/auth/callback?next=" + encodeURIComponent(next);
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) {
        setMessageKind("error");
        setMessage("Google sign-in failed: " + error.message);
        setBusy(false);
      }
    } catch (error) {
      setMessageKind("error");
      setMessage("Google sign-in failed: " + messageFrom(error));
      setBusy(false);
    }
  }

  function continueAsGuest() {
    if (busy) return;
    openDemo("You are viewing a local preview. Your changes are saved only in this browser.");
  }

  return (
    <main className="min-h-screen bg-canvas px-5 text-ink">
      <div className="mx-auto grid min-h-screen w-full max-w-[1080px] items-center gap-12 py-8 lg:grid-cols-[1fr_430px] lg:gap-20">
        <section className="hidden max-w-[520px] lg:block">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white"><ShieldCheck size={21} /></span>
            VOWLY
          </Link>
          <p className="mt-16 text-[10px] font-bold tracking-[0.14em] text-[#D95D39]">SMALL SQUAD · REAL FOLLOW-THROUGH</p>
          <h2 className="mt-4 font-display text-6xl font-extrabold leading-[0.98] tracking-[-0.06em]">A promise feels different when someone sees you keep it.</h2>
          <p className="mt-6 max-w-[440px] text-base leading-7 text-[#525866]">Make a daily vow, check in with visual proof, and build a steady record with people you trust.</p>
          <div className="mt-10 flex items-center gap-3 border-t border-[#111315]/[0.08] pt-5 text-xs text-[#525866]">
            <ShieldCheck size={16} className="text-[#15803D]" />
            Your personal progress stays yours.
          </div>
        </section>

        <section className="mx-auto w-full max-w-[430px]">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#525866] transition hover:text-[#D95D39]">
            <ArrowLeft size={16} /> Back to VOWLY
          </Link>

          <div className="mt-9 rounded-[26px] border border-[#111315]/[0.08] bg-white p-5 sm:p-8">
            <div className="flex items-center gap-2 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95D39] text-white"><ShieldCheck size={21} /></span>
              <span className="text-lg font-extrabold tracking-tight">VOWLY</span>
            </div>
            <p className="mt-5 text-[10px] font-bold tracking-[0.15em] text-[#D95D39]">YOUR NEXT PROMISE STARTS HERE</p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-[-0.045em]">{mode === "signup" ? "Create your account." : "Welcome back."}</h1>
            <p className="mt-2 text-sm leading-6 text-[#525866]">A little consistency gets stronger when you share it.</p>

            <div className="mt-7 grid grid-cols-2 rounded-xl bg-[#F3F2EE] p-1">
              <button type="button" aria-pressed={mode === "signin"} onClick={() => { setMode("signin"); setMessage(""); }} className={"min-h-10 rounded-lg text-xs font-semibold transition " + (mode === "signin" ? "bg-white text-[#111315] shadow-sm" : "text-[#525866]")}>Sign In</button>
              <button type="button" aria-pressed={mode === "signup"} onClick={() => { setMode("signup"); setMessage(""); }} className={"min-h-10 rounded-lg text-xs font-semibold transition " + (mode === "signup" ? "bg-white text-[#111315] shadow-sm" : "text-[#525866]")}>Create Account</button>
            </div>

            <button
              type="button"
              onClick={() => void google()}
              disabled={busy}
              className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#111315]/[0.12] bg-white text-sm font-semibold transition hover:border-[#D95D39]/35 disabled:opacity-55"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full border border-[#111315]/[0.12] text-[11px] font-bold">G</span>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-[9px] font-bold tracking-[0.14em] text-[#868C98]">
              <span className="h-px flex-1 bg-[#111315]/[0.08]" /> OR EMAIL <span className="h-px flex-1 bg-[#111315]/[0.08]" />
            </div>

            <form onSubmit={(event) => void submit(event)} className="space-y-4">
              <label className="block text-xs font-semibold text-[#525866]">
                Email address
                <input
                  required
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@example.com"
                  className="mt-2 min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 text-sm text-[#111315] outline-none transition focus:border-[#D95D39]/60 focus:bg-white"
                />
              </label>

              <label className="block text-xs font-semibold text-[#525866]">
                Password
                <span className="relative mt-2 block">
                  <input
                    required
                    minLength={8}
                    type={showPassword ? "text" : "password"}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    className="min-h-12 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 pr-12 text-sm text-[#111315] outline-none transition focus:border-[#D95D39]/60 focus:bg-white"
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#868C98] hover:text-[#D95D39]">
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </span>
                <span className="mt-1.5 block text-[10px] font-normal text-[#868C98]">Use at least 8 characters.</span>
                {mode === "signin" && (
                  <span className="mt-2 flex justify-end">
                    <Link href="/auth/forgot-password" className="text-[11px] font-semibold text-[#A84123] hover:underline">
                      Forgot password?
                    </Link>
                  </span>
                )}
              </label>

              <button type="submit" disabled={busy} className="btn-primary flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold disabled:opacity-55">
                {busy && <Loader2 size={16} className="animate-spin" />}
                {mode === "signup" ? "Create Account" : "Sign In"}
              </button>
            </form>

            {message && (
              <p role={messageKind === "error" ? "alert" : "status"} aria-live="polite" className={"mt-4 rounded-xl border px-3 py-3 text-xs leading-5 " + (messageKind === "error" ? "border-red-600/20 bg-red-50 text-red-800" : "border-[#15803D]/20 bg-[#DCFCE7] text-[#166534]")}>
                {message}
              </p>
            )}
            {confirmationPendingEmail && (
              <div className="mt-3 rounded-xl border border-[#111315]/[0.08] bg-[#FAF9F6] p-3">
                <p className="text-[11px] leading-5 text-[#525866]">
                  Waiting for the confirmation email sent to <strong className="break-all text-[#111315]">{confirmationPendingEmail}</strong>?
                </p>
                <button
                  type="button"
                  onClick={() => void resendConfirmation()}
                  disabled={resendingConfirmation || busy}
                  className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#D95D39]/25 bg-white px-3 text-xs font-bold text-[#A84123] transition hover:bg-[#D95D39]/[0.05] disabled:opacity-50"
                >
                  {resendingConfirmation ? <Loader2 size={14} className="animate-spin" /> : null}
                  {resendingConfirmation ? "Requesting a new link…" : "Resend confirmation email"}
                </button>
              </div>
            )}

            <div className="mt-5 border-t border-[#111315]/[0.08] pt-4">
              <button type="button" onClick={continueAsGuest} disabled={busy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] text-xs font-semibold text-[#525866] transition hover:border-[#D95D39]/35 hover:text-[#D95D39] disabled:opacity-50">
                <UserRound size={15} /> Continue as Guest / Instant Demo
              </button>
              <p className="mt-3 flex items-start gap-2 text-[10px] leading-5 text-[#868C98]">
                <ShieldCheck size={13} className="mt-0.5 shrink-0" />
                Guest preview is stored locally. It does not create an account or access private account data.
              </p>
            </div>
          </div>

          <p className="mt-5 text-center text-[10px] text-[#868C98]">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</p>
          <span className="sr-only">{mounted ? "Authentication form ready" : "Preparing authentication form"}</span>
        </section>
      </div>
    </main>
  );
}

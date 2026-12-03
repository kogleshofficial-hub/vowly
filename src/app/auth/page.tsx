"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { beginInstantDemoSession, endInstantDemoSession } from "@/lib/demoSession";
import { ArrowLeft, Loader2, ShieldCheck, UserRound } from "lucide-react";

function inviteDestination() {
  const params = new URLSearchParams(window.location.search);
  const duelCode = params.get("duel");
  if (duelCode && /^[a-z0-9]{6}$/i.test(duelCode)) {
    return `/duel/${encodeURIComponent(duelCode.toUpperCase())}/accept`;
  }
  const code = params.get("invite");
  return code && /^[a-z0-9]{6}$/i.test(code)
    ? `/dashboard?invite=${encodeURIComponent(code.toUpperCase())}`
    : "/dashboard";
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "object" && error !== null && "message" in error) {
    const value = (error as { message?: unknown }).message;
    if (typeof value === "string" && value.trim()) return value;
  }
  return "The sign-in request could not be completed. Please try again.";
}

function hasSupabaseConfig(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

function isSupabaseUnavailable(error: unknown): boolean {
  const message = errorMessage(error).toLowerCase();
  return /failed to fetch|fetch failed|network|timeout|not configured|service unavailable|temporarily unavailable|gateway|502|503|504/.test(message);
}

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "info">("error");
  const [mode, setMode] = useState<"signup" | "signin">("signin");

  function openDemo(reason?: string) {
    try {
      beginInstantDemoSession();
      setMessageKind("info");
      setMessage(reason || "Supabase is unavailable. Opening a local demo. No account has been signed in.");
      router.push("/dashboard");
    } catch {
      setMessageKind("error");
      setMessage("Instant Demo Mode could not be started. Check that browser storage is available.");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setMessage("");
    endInstantDemoSession();

    if (!hasSupabaseConfig()) {
      openDemo("Supabase configuration is missing. Opening Instant Demo Mode instead.");
      setBusy(false);
      return;
    }

    try {
      const supabase = createClient();
      const next = inviteDestination();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

      if (mode === "signup") {
        try {
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo },
          });

          if (error) {
            if (isSupabaseUnavailable(error)) {
              openDemo("Supabase is temporarily unreachable. Opening Instant Demo Mode instead.");
            } else {
              setMessageKind("error");
              setMessage(error.message || "Account creation failed. Check your details and try again.");
            }
            return;
          }

          if (!data.session) {
            setMessageKind("info");
            setMessage("Your account request was received. Check your email to confirm it. You can use Instant Demo Mode below while confirmation is pending.");
            return;
          }

          endInstantDemoSession();
          router.push(next);
        } catch (err) {
          openDemo("Account creation could not reach Supabase. Opening a local demo instead. " + errorMessage(err));
        }
        return;
      }

      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          if (isSupabaseUnavailable(error)) {
            openDemo("Supabase is temporarily unreachable. Opening Instant Demo Mode instead.");
          } else {
            setMessageKind("error");
            setMessage(error.message || "Sign-in failed. Check your email and password.");
          }
          return;
        }

        if (!data.user?.id) {
          setMessageKind("error");
          setMessage("Supabase did not return a valid user. Try again or continue in demo mode.");
          return;
        }

        endInstantDemoSession();
        router.push(next);
      } catch (err) {
        openDemo("Supabase sign-in could not complete. Opening a local demo instead. " + errorMessage(err));
      }
    } catch (err) {
      openDemo("Supabase could not be initialized. Opening a local demo instead. " + errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    endInstantDemoSession();

    if (!hasSupabaseConfig()) {
      openDemo("Supabase configuration is missing. Opening Instant Demo Mode instead.");
      setBusy(false);
      return;
    }

    try {
      const supabase = createClient();
      const next = inviteDestination();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

      try {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo },
        });

        if (error) {
          if (isSupabaseUnavailable(error)) {
            openDemo("Google sign-in could not reach Supabase. Opening Instant Demo Mode instead.");
          } else {
            setMessageKind("error");
            setMessage(error.message || "Google sign-in is unavailable. You can continue in demo mode.");
          }
        }
      } catch (err) {
        openDemo("Google sign-in could not reach Supabase. Opening a local demo instead. " + errorMessage(err));
      }
    } catch (err) {
      openDemo("Supabase could not be initialized. Opening a local demo instead. " + errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function continueAsGuest() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    openDemo("You are viewing a local demo. Changes are saved only in this browser.");
    setBusy(false);
  }

  return (
    <main className="mx-auto min-h-screen max-w-md border-x border-white/[0.06] bg-[radial-gradient(ellipse_at_top,rgba(163,230,53,.08),transparent_48%),#09090B] px-5">
      <Link href="/" className="mt-7 inline-flex items-center gap-2 text-sm text-zinc-500">
        <ArrowLeft size={16} /> Back
      </Link>

      <div className="mt-16 pb-12 sm:mt-20">
        <p className="text-xs font-bold tracking-[.2em] text-lime">VOWLY</p>
        <h1 className="mt-3 text-4xl font-black">{mode === "signup" ? "Make your vow." : "Welcome back."}</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-500">A little consistency gets stronger when you share it.</p>

        <button
          type="button"
          onClick={() => void google()}
          disabled={busy}
          className="mt-8 w-full rounded-xl border border-white/10 bg-white/[0.035] py-3.5 text-sm font-semibold transition hover:border-lime/40 hover:bg-white/[0.06] disabled:opacity-50"
        >
          Continue with Google
        </button>

        <div className="my-6 flex items-center gap-3 text-center text-[10px] font-bold tracking-[.18em] text-zinc-600">
          <span className="h-px flex-1 bg-zinc-800" /> OR EMAIL <span className="h-px flex-1 bg-zinc-800" />
        </div>

        <form onSubmit={submit} className="space-y-3">
          <label className="block text-xs font-semibold text-zinc-400">
            Email
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-[#111114] px-4 py-3.5 text-sm text-white outline-none transition focus:border-lime/60 focus:bg-[#18181C]"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-400">
            Password
            <input
              required
              minLength={8}
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-white/10 bg-[#111114] px-4 py-3.5 text-sm text-white outline-none transition focus:border-lime/60 focus:bg-[#18181C]"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-4 transition disabled:opacity-50"
          >
            {busy && <Loader2 className="animate-spin" size={17} />}
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>

          <button
            type="button"
            onClick={continueAsGuest}
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-lime/30 bg-lime/[0.06] py-3.5 text-sm font-semibold text-lime transition hover:bg-lime/10 disabled:opacity-50"
          >
            <UserRound size={16} /> Continue as Guest / Instant Demo
          </button>
        </form>

        {message && (
          <p
            role="alert"
            aria-live="polite"
            className={"mt-4 rounded-xl border p-3 text-sm leading-5 " + (
              messageKind === "error"
                ? "border-red-500/30 bg-red-500/[0.06] text-red-300"
                : "border-lime/20 bg-lime/[0.05] text-lime"
            )}
          >
            {message}
          </p>
        )}

        <p className="mt-6 text-center text-sm text-zinc-500">
          {mode === "signup" ? "Already have an account?" : "New to VOWLY?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "signup" ? "signin" : "signup");
              setMessage("");
            }}
            className="font-semibold text-lime"
          >
            {mode === "signup" ? "Sign in" : "Create account"}
          </button>
        </p>

        <p className="mt-8 flex items-start gap-2 text-[10px] leading-5 text-zinc-600">
          <ShieldCheck size={13} className="mt-0.5 shrink-0" />
          Instant Demo Mode is a local preview. It does not create a Supabase account or access private account data.
        </p>
      </div>
    </main>
  );
}

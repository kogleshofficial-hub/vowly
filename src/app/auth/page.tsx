"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Loader2 } from "lucide-react";

function inviteDestination() {
  const code = new URLSearchParams(window.location.search).get("invite");
  return code && /^[a-z0-9]{6}$/i.test(code)
    ? `/dashboard?invite=${encodeURIComponent(code.toUpperCase())}`
    : "/dashboard";
}

export default function AuthPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"signup" | "signin">("signup");

  useEffect(() => {
    const requestedMode = new URLSearchParams(window.location.search).get("mode");
    if (requestedMode === "signin" || requestedMode === "signup") {
      setMode(requestedMode);
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const next = inviteDestination();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const response = mode === "signup"
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (response.error) throw response.error;

      if (mode === "signup" && !response.data.session) {
        setMessage("Check your email to confirm your account. Your squad invite code will be carried through the confirmation link.");
      } else {
        router.replace(next);
      }
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    setBusy(true);
    setMessage("");
    try {
      const next = inviteDestination();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo }
      });
      if (error) throw error;
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Google sign-in unavailable.");
      setBusy(false);
    }
  }

  return <main className="mx-auto min-h-screen max-w-md border-x border-zinc-800/80 px-5">
    <Link href="/" className="mt-7 inline-flex items-center gap-2 text-sm text-zinc-500"><ArrowLeft size={16} />Back</Link>
    <div className="mt-20">
      <p className="text-xs font-bold tracking-[.2em] text-lime">VOWLY</p>
      <h1 className="mt-3 text-4xl font-black">{mode === "signup" ? "Make your vow." : "Welcome back."}</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-500">A little consistency gets stronger when you share it.</p>
      <button onClick={google} disabled={busy} className="mt-8 w-full rounded-xl border border-zinc-700 py-3.5 text-sm font-semibold disabled:opacity-50">Continue with Google</button>
      <div className="my-6 text-center text-xs text-zinc-600">OR EMAIL</div>
      <form onSubmit={submit} className="space-y-3">
        <label className="block text-xs font-semibold text-zinc-400">Email
          <input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-panel px-4 py-3.5 text-sm outline-none focus:border-lime" />
        </label>
        <label className="block text-xs font-semibold text-zinc-400">Password
          <input required minLength={8} type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-zinc-800 bg-panel px-4 py-3.5 text-sm outline-none focus:border-lime" />
        </label>
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-4 font-bold text-ink disabled:opacity-50">
          {busy && <Loader2 className="animate-spin" size={17} />}
          {mode === "signup" ? "Create account" : "Sign in"}
        </button>
      </form>
      {message && <p role="status" className="mt-4 rounded-xl border border-zinc-700 p-3 text-sm text-zinc-300">{message}</p>}
      <p className="mt-6 text-center text-sm text-zinc-500">{mode === "signup" ? "Already have an account?" : "New to VOWLY?"} <button onClick={() => setMode(mode === "signup" ? "signin" : "signup")} className="font-semibold text-lime">{mode === "signup" ? "Sign in" : "Create account"}</button></p>
    </div>
  </main>;
}

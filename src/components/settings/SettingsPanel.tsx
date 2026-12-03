"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, LockKeyhole, Save, ShieldCheck } from "lucide-react";
import { ACCENT_OPTIONS } from "@/data/seedData";
import { createClient } from "@/lib/supabase/client";
import type { AccentColor, VowlyPreferences } from "@/types/vowly";

interface Props {
  initialUsername: string;
  initialPreferences: VowlyPreferences;
}

interface FormState extends VowlyPreferences {
  username: string;
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-zinc-200">{label}</p>
        <p className="mt-1 text-xs leading-5 text-zinc-500">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={"relative h-7 w-12 shrink-0 rounded-full border transition " + (checked ? "border-lime/40 bg-lime/20" : "border-zinc-700 bg-zinc-800")}
      >
        <span
          className={"absolute top-0.5 h-5 w-5 rounded-full transition " + (checked ? "left-[23px] bg-lime" : "left-0.5 bg-zinc-400")}
        />
      </button>
    </div>
  );
}

export function SettingsPanel({ initialUsername, initialPreferences }: Props) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>({
    ...initialPreferences,
    username: initialUsername,
  });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    const username = form.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{2,24}$/.test(username)) {
      setError("Use 2 to 24 lowercase letters, numbers or underscores for your username.");
      setBusy(false);
      return;
    }

    try {
      const { error: saveError } = await createClient().rpc("save_profile_preferences", {
        p_username: username,
        p_display_name: form.display_name.trim(),
        p_bio: form.bio.trim(),
        p_avatar_accent: form.avatar_accent,
        p_profile_visibility: form.profile_visibility,
        p_auto_blur_squad_proofs: form.auto_blur_squad_proofs,
        p_show_deadline_countdown: form.show_deadline_countdown,
        p_daily_deadline_hour: form.daily_deadline_hour,
        p_reminders_enabled: form.reminders_enabled,
      });

      if (saveError) throw saveError;
      setForm((current) => ({ ...current, username }));
      setMessage("Your settings have been saved.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  const visibilityMessage = form.profile_visibility
    ? "Your display name, avatar, XP and streak can appear in public discovery. Your email and proof photos remain private."
    : "Your profile is hidden from public discovery and the global leaderboard. Squad access and private check-ins continue to work.";

  return (
    <form onSubmit={save} className="space-y-5">
      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-lime/[0.08] p-2 text-lime"><Eye size={17} /></div>
          <div>
            <h2 className="text-sm font-bold">Profile details</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">The information shown on your VOWLY profile.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-4">
          <label className="block text-xs font-semibold text-zinc-400">
            Display name
            <input
              value={form.display_name}
              onChange={(event) => update("display_name", event.target.value)}
              maxLength={48}
              placeholder="Your name"
              className="mt-2 w-full rounded-xl border border-zinc-800 bg-[#09090B] px-3.5 py-3 text-sm text-white outline-none focus:border-lime/50"
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-400">
            Username
            <div className="mt-2 flex items-center rounded-xl border border-zinc-800 bg-[#09090B] px-3.5 focus-within:border-lime/50">
              <span className="text-sm text-zinc-600">@</span>
              <input
                value={form.username}
                onChange={(event) => update("username", event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
                maxLength={24}
                minLength={2}
                className="w-full bg-transparent py-3 pl-1 text-sm text-white outline-none"
              />
            </div>
          </label>
          <label className="block text-xs font-semibold text-zinc-400">
            Bio
            <textarea
              value={form.bio}
              onChange={(event) => update("bio", event.target.value)}
              maxLength={160}
              rows={3}
              placeholder="A short note about what you are working on."
              className="mt-2 w-full resize-none rounded-xl border border-zinc-800 bg-[#09090B] px-3.5 py-3 text-sm text-white outline-none focus:border-lime/50"
            />
            <span className="mt-1 block text-right text-[10px] font-normal text-zinc-600">{form.bio.length}/160</span>
          </label>
        </div>
        <div className="mt-5 border-t border-white/[0.06] pt-4">
          <p className="text-xs font-semibold text-zinc-400">Avatar accent</p>
          <div className="mt-3 flex flex-wrap gap-3">
            {ACCENT_OPTIONS.map((accent) => (
              <button
                key={accent.value}
                type="button"
                title={accent.label}
                aria-label={accent.label + " accent"}
                aria-pressed={form.avatar_accent === accent.value}
                onClick={() => update("avatar_accent", accent.value as AccentColor)}
                className={"flex h-9 w-9 items-center justify-center rounded-full border " + (form.avatar_accent === accent.value ? "border-white" : "border-transparent")}
                style={{ backgroundColor: accent.value }}
              >
                {form.avatar_accent === accent.value && <Check size={16} className="text-ink" />}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-lime/[0.08] p-2 text-lime"><LockKeyhole size={17} /></div>
          <div>
            <h2 className="text-sm font-bold">Privacy and visibility</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">You control what appears outside your squad.</p>
          </div>
        </div>
        <div className="mt-3 divide-y divide-white/[0.06]">
          <Toggle
            checked={form.profile_visibility}
            onChange={(value) => update("profile_visibility", value)}
            label="Public profile"
            description="Allow your display name, avatar, XP and streak to appear in public discovery and the leaderboard."
          />
          <div className={"rounded-xl border p-3 " + (form.profile_visibility ? "border-lime/20 bg-lime/[0.04]" : "border-white/[0.06] bg-black/10")}>
            <div className="flex items-center gap-2">
              {form.profile_visibility ? <Eye size={14} className="text-lime" /> : <EyeOff size={14} className="text-zinc-500" />}
              <p className="text-xs leading-5 text-zinc-300">{visibilityMessage}</p>
            </div>
          </div>
          <Toggle
            checked={form.auto_blur_squad_proofs}
            onChange={(value) => update("auto_blur_squad_proofs", value)}
            label="Blur squad previews until I check in"
            description="Controls the preview treatment in the interface. Private image access is still enforced by the server."
          />
          <Toggle
            checked={form.show_deadline_countdown}
            onChange={(value) => update("show_deadline_countdown", value)}
            label="Show daily deadline countdown"
            description="Show the live countdown in the desktop context panel."
          />
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-amber/[0.08] p-2 text-amber"><ShieldCheck size={17} /></div>
          <div>
            <h2 className="text-sm font-bold">Daily schedule and reminders</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">Set the time that works for your day.</p>
          </div>
        </div>
        <label className="mt-5 block text-xs font-semibold text-zinc-400">
          Daily check-in deadline
          <select
            value={String(form.daily_deadline_hour)}
            onChange={(event) => update("daily_deadline_hour", Number(event.target.value))}
            className="mt-2 w-full rounded-xl border border-zinc-800 bg-[#09090B] px-3.5 py-3 text-sm text-white outline-none focus:border-lime/50"
          >
            {[21, 22, 23].map((hour) => (
              <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>
            ))}
          </select>
        </label>
        <div className="mt-3 border-t border-white/[0.06]">
          <Toggle
            checked={form.reminders_enabled}
            onChange={(value) => update("reminders_enabled", value)}
            label="Browser reminder"
            description="A reminder can appear while this page is open and browser notifications are permitted. It is not a background push notification."
          />
        </div>
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#111114] p-5">
        <p className="text-[10px] font-bold tracking-[.18em] text-zinc-500">ABOUT VOWLY</p>
        <h2 className="mt-2 text-base font-bold">Keep the promise. Together.</h2>
        <p className="mt-2 text-xs leading-5 text-zinc-500">
          VOWLY is built around private check-ins, small squads and steady personal progress.
        </p>
        <p className="mt-4 text-xs text-zinc-500">VOWLY · Prove Your Word · Built by Koglesh R. Murugan</p>
      </section>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={"rounded-xl border px-4 py-3 text-xs " + (error ? "border-red-500/30 bg-red-500/5 text-red-300" : "border-lime/20 bg-lime/[0.05] text-lime")}>
          {error || message}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime py-3.5 text-sm font-extrabold text-ink transition hover:bg-lime/90 active:scale-[.98] disabled:opacity-50"
      >
        <Save size={16} />{busy ? "Saving settings…" : "Save settings"}
      </button>
    </form>
  );
}

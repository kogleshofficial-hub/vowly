"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Download,
  Eye,
  EyeOff,
  LockKeyhole,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { UserAvatar } from "@/components/ui/UserAvatar";
import { useVowlyStore } from "@/context/VowlyStoreContext";
import { ACCENT_OPTIONS } from "@/data/seedData";
import { createClient } from "@/lib/supabase/client";
import type { AccentColor, VowlyPreferences } from "@/types/vowly";

interface Props {
  initialUsername: string;
  initialPreferences: VowlyPreferences;
}

interface FormState extends VowlyPreferences {
  username: string;
  avatar_url: string | null;
  buddy_notifications_enabled: boolean;
  buddy_quiet_hours_start: string;
  buddy_quiet_hours_end: string;
}

async function compressAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose an image file.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 10 MB.");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new window.Image();
    image.src = objectUrl;
    await image.decode();

    const scale = Math.min(1, 320 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.82, 0.74, 0.66, 0.58, 0.5]) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= 80000) return dataUrl;
    }

    throw new Error("This image could not be compressed enough. Try a smaller photo.");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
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
  const { profile, updateProfile, userId } = useVowlyStore();
  const [form, setForm] = useState<FormState>(() => ({
    ...initialPreferences,
    username: initialUsername,
    avatar_url: profile.avatarUrl,
    primary_habit: profile.primaryHabit || initialPreferences.primary_habit || "",
    bio: profile.bio || initialPreferences.bio || "",
    display_name: profile.displayName || initialPreferences.display_name || initialUsername,
    profile_visibility: profile.isPublic,
    auto_blur_squad_proofs: profile.blurProofs,
    daily_deadline_hour: profile.deadlineHour,
    avatar_accent: profile.avatarAccent,
    show_deadline_countdown: profile.showDeadlineCountdown,
    reminders_enabled: profile.remindersEnabled,
    reminder_time: initialPreferences.reminder_time || "20:00",
    buddy_notifications_enabled: initialPreferences.buddy_notifications_enabled ?? true,
    buddy_quiet_hours_start: initialPreferences.buddy_quiet_hours_start || "22:00",
    buddy_quiet_hours_end: initialPreferences.buddy_quiet_hours_end || "07:00",
  }));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [exportError, setExportError] = useState("");
  const [mounted, setMounted] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (dirty) return;
    const timer = window.setTimeout(() => {
      setForm({
        ...initialPreferences,
        username: profile.username || initialUsername,
        avatar_url: profile.avatarUrl,
        primary_habit: profile.primaryHabit,
        bio: profile.bio,
        display_name: profile.displayName || profile.username,
        profile_visibility: profile.isPublic,
        auto_blur_squad_proofs: profile.blurProofs,
        daily_deadline_hour: profile.deadlineHour,
        avatar_accent: profile.avatarAccent,
        show_deadline_countdown: profile.showDeadlineCountdown,
        reminders_enabled: profile.remindersEnabled,
        reminder_time: initialPreferences.reminder_time || "20:00",
        buddy_notifications_enabled: initialPreferences.buddy_notifications_enabled ?? true,
        buddy_quiet_hours_start: initialPreferences.buddy_quiet_hours_start || "22:00",
        buddy_quiet_hours_end: initialPreferences.buddy_quiet_hours_end || "07:00",
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [dirty, initialPreferences, initialUsername, profile]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setDirty(true);
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function choosePhoto(file?: File) {
    if (!file) return;
    setError("");
    setMessage("");
    try {
      const avatarUrl = await compressAvatar(file);
      update("avatar_url", avatarUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "This image could not be processed.");
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");

    const username = form.username
      .trim()
      .replace(/^@/, "")
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "");
    if (!/^[a-z0-9_]{2,24}$/.test(username)) {
      setError("Use 2 to 24 lowercase letters, numbers or underscores for your username.");
      setBusy(false);
      return;
    }

    try {
      await updateProfile({
        displayName: form.display_name.trim() || username,
        username,
        bio: form.bio.slice(0, 120),
        avatarUrl: form.avatar_url,
        primaryHabit: form.primary_habit.trim(),
        isPublic: form.profile_visibility,
        blurProofs: form.auto_blur_squad_proofs,
        deadlineHour: form.daily_deadline_hour,
        avatarAccent: form.avatar_accent,
        showDeadlineCountdown: form.show_deadline_countdown,
        remindersEnabled: form.reminders_enabled,
      });

      const db = createClient();
      const { error: reminderSaveError } = await db.from("profile_preferences")
        .update({
          reminder_time: form.reminder_time || "20:00",
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
          buddy_notifications_enabled: form.buddy_notifications_enabled,
          buddy_quiet_hours_start: form.buddy_quiet_hours_start || "22:00",
          buddy_quiet_hours_end: form.buddy_quiet_hours_end || "07:00",
        })
        .eq("user_id", userId);
      if (reminderSaveError) throw reminderSaveError;

      setForm((current) => ({ ...current, username }));
      setDirty(false);
      setMessage("Profile updated");
      window.setTimeout(() => setMessage(""), 2600);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your profile could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function exportMyData() {
    if (exporting) return;
    if (!userId) {
      setExportError("Your session could not be verified. Sign in again and retry.");
      setExportMessage("");
      return;
    }

    setExporting(true);
    setExportError("");
    setExportMessage("");
    try {
      const db = createClient();
      const { data, error: exportFailure } = await db.rpc("export_my_vowly_data");
      if (exportFailure) throw exportFailure;
      if (!data || typeof data !== "object") {
        throw new Error("The data export returned an unexpected response. Please retry.");
      }

      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const date = new Date().toISOString().slice(0, 10);
      anchor.href = objectUrl;
      anchor.download = "vowly-personal-data-" + date + ".json";
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      setExportMessage("Your personal data export has been prepared on this device.");
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "Your data export could not be prepared. Please retry.");
    } finally {
      setExporting(false);
    }
  }

  async function requestBrowserPermission() {
    if (!mounted) return;
    if (!("Notification" in window)) {
      setMessage("Browser notifications are not supported here. The in-app reminder will still appear when you visit VOWLY.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === "granted") {
        setMessage("Browser reminders are enabled for this browser.");
      } else {
        setMessage("Browser notifications are blocked. The in-app reminder will still appear when you visit VOWLY.");
      }
    } catch {
      setMessage("Browser notifications could not be enabled. The in-app reminder remains available.");
    }
  }

  const visibilityMessage = form.profile_visibility
    ? "Your display name, avatar, XP and streak can appear in public discovery. Your email and proof photos remain private."
    : "Your profile is hidden from public discovery and the global leaderboard. Squad access and private check-ins continue to work.";

  return (
    <form onSubmit={save} className="space-y-5">
      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-lime/[0.08] p-2 text-lime"><Eye size={17} /></div>
          <div>
            <h2 className="text-sm font-bold">Edit profile</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">The information shown on your VOWLY profile.</p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-b border-white/[0.06] pb-5">
          <div className="relative">
            <UserAvatar
              name={form.display_name}
              username={form.username}
              avatarUrl={form.avatar_url}
              size={80}
              accent={form.avatar_accent}
            />
            <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#111114] bg-lime text-ink">
              <Camera size={13} />
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void choosePhoto(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="rounded-xl bg-lime px-4 py-2.5 text-xs font-bold text-ink"
            >
              Change Photo
            </button>
            <button
              type="button"
              onClick={() => update("avatar_url", null)}
              disabled={!form.avatar_url}
              className="rounded-xl border border-zinc-700 px-4 py-2.5 text-xs font-semibold text-zinc-300 disabled:opacity-40"
            >
              Remove Photo
            </button>
          </div>
        </div>

        <div className="mt-5 grid gap-4">
          <label className="block text-xs font-semibold text-zinc-400">
            Display name
            <input
              value={form.display_name}
              onChange={(event) => update("display_name", event.target.value.slice(0, 48))}
              maxLength={48}
              placeholder="Your name"
              className="mt-2 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 py-3 text-sm text-[#111315] outline-none focus:border-lime/50"
            />
          </label>

          <label className="block text-xs font-semibold text-zinc-400">
            Username
            <div className="mt-2 flex items-center rounded-xl border border-white/[0.10] bg-[#09090B] px-3.5 focus-within:border-lime/50">
              <span className="text-sm text-zinc-600">@</span>
              <input
                value={form.username}
                onChange={(event) => update("username", event.target.value.replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24))}
                maxLength={24}
                minLength={2}
                required
                className="w-full bg-transparent py-3 pl-1 text-sm text-white outline-none"
              />
            </div>
            <span className="mt-1 block text-[10px] font-normal text-zinc-600">2 to 24 lowercase letters, numbers or underscores.</span>
          </label>

          <label className="block text-xs font-semibold text-zinc-400">
            Bio
            <textarea
              value={form.bio}
              onChange={(event) => update("bio", event.target.value.slice(0, 120))}
              maxLength={120}
              rows={3}
              placeholder="A short note about you."
              className="mt-2 w-full resize-none rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 py-3 text-sm text-[#111315] outline-none focus:border-lime/50"
            />
            <span className="mt-1 block text-right text-[10px] font-normal tabular-nums text-zinc-600">{form.bio.length}/120</span>
          </label>

          <label className="block text-xs font-semibold text-zinc-400">
            Primary Habit Tag
            <input
              value={form.primary_habit}
              onChange={(event) => update("primary_habit", event.target.value.slice(0, 120))}
              maxLength={120}
              placeholder="Reading, running, daily practice..."
              className="mt-2 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 py-3 text-sm text-[#111315] outline-none focus:border-lime/50"
            />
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

      <section className="surface-card rounded-2xl p-5 sm:p-6">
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
            label="Blur squad proofs until verified"
            description="Hide squad proof images until a capture quality check or a peer vouch is recorded."
          />
          <Toggle
            checked={form.show_deadline_countdown}
            onChange={(value) => update("show_deadline_countdown", value)}
            label="Show daily deadline countdown"
            description="Show the live countdown in the desktop context panel."
          />
        </div>
      </section>

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-[#15803D]/[0.09] p-2 text-[#15803D]"><Download size={17} /></div>
          <div>
            <h2 className="text-sm font-bold">Download your data</h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">Keep a personal copy of your VOWLY records.</p>
          </div>
        </div>
        <p className="mt-3 text-xs leading-6 text-[#525866]">
          Export your profile, preferences, squad memberships, daily vows, proof records, milestones, messages you sent or received, and account activity as a JSON file. Other members&apos; private profiles and records are not included.
        </p>
        <button
          type="button"
          onClick={() => void exportMyData()}
          disabled={exporting}
          className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#15803D]/25 bg-[#15803D]/[0.08] px-4 py-3 text-xs font-bold text-[#166534] transition hover:bg-[#15803D]/[0.13] disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
        >
          {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          {exporting ? "Preparing your export…" : "Download my data"}
        </button>
        {exportMessage && <p role="status" aria-live="polite" className="mt-3 rounded-xl border border-[#15803D]/20 bg-[#15803D]/[0.06] px-3 py-2.5 text-xs text-[#166534]">{exportMessage}</p>}
        {exportError && <p role="alert" className="mt-3 rounded-xl border border-red-500/20 bg-red-500/[0.05] px-3 py-2.5 text-xs text-red-700">{exportError}</p>}
        <p className="mt-3 text-[10px] leading-5 text-[#626A75]">Proof image files are not embedded in the JSON. The export includes the image references stored with your own proofs.</p>
      </section>

      <section id="daily-reminders" className="surface-card rounded-2xl p-5">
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
            className="mt-2 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 py-3 text-sm text-[#111315] outline-none focus:border-lime/50"
          >
            {Array.from({ length: 24 }, (_, hour) => (
              <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>
            ))}
          </select>
        </label>
        <label className="mt-4 block text-xs font-semibold text-zinc-400">
          Preferred reminder time
          <select
            value={form.reminder_time || "20:00"}
            onChange={(event) => update("reminder_time", event.target.value)}
            className="mt-2 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3.5 py-3 text-sm text-[#111315] outline-none focus:border-[#D95D39]/50"
          >
            <option value="07:00">07:00 AM</option>
            <option value="12:00">12:00 PM</option>
            <option value="20:00">08:00 PM</option>
            <option value="22:00">10:00 PM</option>
          </select>
        </label>
        <div className="mt-3 border-t border-white/[0.06]">
          <Toggle
            checked={form.reminders_enabled}
            onChange={(value) => update("reminders_enabled", value)}
            label="Daily Check-In Reminder"
            description="Show an in-app reminder after this time when you visit VOWLY. Browser reminders work while the app is open."
          />
          <div className="border-t border-white/[0.06]">
            <Toggle
              checked={form.buddy_notifications_enabled}
              onChange={(value) => update("buddy_notifications_enabled", value)}
              label="Private Buddy Check-Ins"
              description="Allow your assigned weekly buddy to send a private You good? check-in when an eligible commitment is missed."
            />
            <div className="grid grid-cols-2 gap-3 pb-4">
              <label className="block text-[10px] font-semibold text-zinc-400">
                Quiet hours start
                <input
                  type="time"
                  value={form.buddy_quiet_hours_start}
                  onChange={(event) => update("buddy_quiet_hours_start", event.target.value)}
                  className="mt-2 min-h-10 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-xs text-[#111315]"
                />
              </label>
              <label className="block text-[10px] font-semibold text-zinc-400">
                Quiet hours end
                <input
                  type="time"
                  value={form.buddy_quiet_hours_end}
                  onChange={(event) => update("buddy_quiet_hours_end", event.target.value)}
                  className="mt-2 min-h-10 w-full rounded-xl border border-[#111315]/[0.10] bg-[#F3F2EE] px-3 text-xs text-[#111315]"
                />
              </label>
            </div>
            <p className="pb-3 text-[9px] leading-4 text-zinc-600">
              Quiet hours use your saved local timezone. Set the same start and end time to disable quiet hours.
            </p>
          </div>
          {mounted && (
            <button
              type="button"
              onClick={() => void requestBrowserPermission()}
              className="mb-3 inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#111315]/[0.10] bg-white px-3.5 py-2 text-[11px] font-bold text-[#33383F]"
            >
              <ShieldCheck size={14} strokeWidth={1.75} /> Enable Browser Notifications
            </button>
          )}
        </div>
      </section>

      <section className="surface-card rounded-2xl p-5">
        <p className="text-[10px] font-bold tracking-[.18em] text-zinc-500">ABOUT VOWLY</p>
        <h2 className="mt-2 text-base font-bold">Keep the promise. Never quit alone.</h2>
        <p className="mt-2 text-xs leading-5 text-zinc-500">
          VOWLY is built around private check-ins, small squads and steady personal progress.
        </p>
        <p className="mt-4 text-xs font-semibold text-zinc-700">Founded by Koglesh R. Murugan</p>
        <p className="mt-2 text-[10px] leading-5 text-zinc-500">© 2026 VOWLY · Prove Your Word · Zero ads. Zero paywalls. Just proof.</p>
      </section>

      {(message || error) && (
        <p role={error ? "alert" : "status"} className={"rounded-xl border px-4 py-3 text-xs " + (error ? "border-red-500/30 bg-red-500/5 text-red-300" : "border-lime/20 bg-lime/[0.05] text-lime")}>
          {error || message}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm transition disabled:opacity-50"
      >
        <Save size={16} />{busy ? "Saving settings..." : "Save changes"}
      </button>
    </form>
  );
}

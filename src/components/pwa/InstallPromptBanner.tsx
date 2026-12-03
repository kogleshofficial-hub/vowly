"use client";

import { useEffect, useState } from "react";
import { Download, Share2, X } from "lucide-react";

type InstallChoice = { outcome: "accepted" | "dismissed"; platform: string };
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<InstallChoice>;
};
type SafariNavigator = Navigator & { standalone?: boolean };

export function InstallPromptBanner() {
  const [mounted, setMounted] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let active = true;
    let dismissedFromStorage = false;
    try {
      dismissedFromStorage = window.localStorage.getItem("vowly:pwa-install-dismissed") === "1";
    } catch {
      // Keep the prompt available if browser storage is restricted.
    }
    const standaloneNavigator = navigator as SafariNavigator;
    const standalone = window.matchMedia("(display-mode: standalone)").matches || standaloneNavigator.standalone === true;
    const appleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const mobile = /android|iphone|ipad|ipod/i.test(navigator.userAgent) || appleMobile;
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const frame = window.requestAnimationFrame(() => {
      if (!active) return;
      setDismissed(dismissedFromStorage);
      if (!standalone && appleMobile) setIsIOS(true);
      setMounted(true);
    });

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      if (active && !standalone && mobile) setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setIsIOS(false);
      setHelpOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem("vowly:pwa-install-dismissed", "1");
    } catch {
      // Dismissal remains active for this page session.
    }
  }

  async function install() {
    if (!installEvent) {
      if (isIOS) setHelpOpen(true);
      return;
    }
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") setInstallEvent(null);
    } catch {
      setHelpOpen(true);
    }
  }

  if (!mounted || dismissed || (!installEvent && !isIOS)) return null;

  return (
    <section className="surface-card rounded-2xl border border-[#D95D39]/20 bg-white p-4" aria-label="Install VOWLY">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D95D39]/10 text-[#D95D39]"><Download size={19} /></div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-extrabold text-[#111315]">Keep VOWLY one tap away</p>
          <p className="mt-1 text-[11px] leading-5 text-[#525866]">Add your squad check-in to your phone home screen.</p>
          <button type="button" onClick={() => void install()} className="btn-primary mt-3 inline-flex min-h-10 items-center gap-2 rounded-xl px-4 text-xs font-bold">
            {isIOS && !installEvent ? <Share2 size={14} /> : <Download size={14} />}
            Add to Home Screen
          </button>
        </div>
        <button type="button" onClick={dismiss} aria-label="Dismiss install prompt" className="rounded-full p-1.5 text-[#868C98]"><X size={15} /></button>
      </div>
      {helpOpen && (
        <div className="mt-4 rounded-xl border border-[#111315]/[0.08] bg-[#F3F2EE] p-3">
          <p className="text-xs font-bold text-[#111315]">Install VOWLY from Safari</p>
          <ol className="mt-2 space-y-1.5 text-[11px] leading-5 text-[#525866]">
            <li>1. Open this page in Safari on your iPhone or iPad.</li>
            <li>2. Tap the Share icon in the browser toolbar.</li>
            <li>3. Choose Add to Home Screen, then tap Add.</li>
          </ol>
        </div>
      )}
    </section>
  );
}

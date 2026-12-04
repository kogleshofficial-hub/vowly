"use client";

import { useEffect, useRef } from "react";

export function InviteOpenTracker({ code }: { code: string }) {
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current || !/^[A-Z0-9]{6}$/i.test(code)) return;
    sent.current = true;
    void fetch("/api/invite/" + encodeURIComponent(code) + "/open", {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      keepalive: true,
    }).catch(() => undefined);
  }, [code]);

  return null;
}

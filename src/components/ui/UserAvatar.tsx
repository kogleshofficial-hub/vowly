"use client";

import Image from "next/image";
import { useVowlyStore } from "@/context/VowlyStoreContext";

type UserAvatarProps = {
  name?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
  accent?: string;
  currentUser?: boolean;
};

function makeInitials(name: string, username: string): string {
  const value = (name.trim() || username.trim() || "VOWLY").replace(/^@/, "");
  const parts = value.split(/[\s._-]+/).filter(Boolean);
  if (parts.length > 1) return (parts[0][0] + parts[1][0]).toUpperCase();
  return value.slice(0, 2).toUpperCase();
}

export function UserAvatar({
  name = "",
  username = "",
  avatarUrl = null,
  size = 40,
  className = "",
  accent,
  currentUser = false,
}: UserAvatarProps) {
  const { profile } = useVowlyStore();
  const displayName = currentUser ? profile.displayName : (name || username || "VOWLY");
  const handle = currentUser ? profile.username : (username || "");
  const image = currentUser ? profile.avatarUrl : avatarUrl;
  const background = currentUser ? profile.avatarAccent : (accent || "#27272A");
  const dimension = size + "px";

  return (
    <span
      className={"relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 font-bold text-lime shadow-[0_0_0_2px_rgba(163,230,53,.05)] " + className}
      style={{
        width: dimension,
        height: dimension,
        minWidth: dimension,
        minHeight: dimension,
        backgroundColor: background,
      }}
      role="img"
      aria-label={displayName || handle || "VOWLY member"}
    >
      {image ? (
        <Image
          src={image}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="select-none" style={{ fontSize: Math.max(11, size * 0.34) }}>
          {makeInitials(displayName, handle)}
        </span>
      )}
    </span>
  );
}

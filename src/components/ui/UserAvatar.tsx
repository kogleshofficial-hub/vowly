import Image from "next/image";

type UserAvatarProps = {
  name?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  size?: number;
  currentUser?: boolean;
};

export function UserAvatar({
  name,
  username,
  avatarUrl,
  size = 36,
  currentUser = false,
}: UserAvatarProps) {
  const displayName = name?.trim() || username?.trim() || "VOWLY member";
  const initial = displayName.slice(0, 1).toUpperCase();

  return (
    <span
      role="img"
      aria-label={displayName}
      title={displayName}
      className={
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-zinc-800 font-black text-lime " +
        (currentUser ? "border-lime/40 ring-2 ring-lime/10" : "border-white/10")
      }
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.38)) }}
    >
      {avatarUrl ? (
        <Image
          src={avatarUrl}
          alt=""
          width={size}
          height={size}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
    </span>
  );
}

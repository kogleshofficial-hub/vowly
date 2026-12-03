"use client";

import Image from "next/image";
import { LockKeyhole } from "lucide-react";
import { useVowlyStore } from "@/context/VowlyStoreContext";

export function ProofImage({
  src,
  isOwner,
  verified,
}: {
  src: string;
  isOwner: boolean;
  verified: boolean;
}) {
  const { profile } = useVowlyStore();
  const blurred = profile.blurProofs && !isOwner && !verified;

  return (
    <div className="relative aspect-square overflow-hidden bg-black">
      <Image
        src={src}
        alt={blurred ? "Unverified squad proof" : "Private squad check-in"}
        width={512}
        height={512}
        unoptimized
        className={"h-full w-full object-cover " + (blurred ? "scale-105 blur-xl" : "")}
      />
      {blurred && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/35 text-center text-white">
          <LockKeyhole size={20} />
          <span className="text-[10px] font-semibold tracking-wide">HIDDEN UNTIL VERIFIED</span>
        </div>
      )}
    </div>
  );
}

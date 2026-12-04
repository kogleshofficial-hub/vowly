"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type TactileButtonProps = ButtonHTMLAttributes<HTMLButtonElement>;

export function TactileButton({ className = "", type = "button", children, ...props }: TactileButtonProps) {
  return (
    <button type={type} className={"tactile-button min-h-11 rounded-xl px-5 py-3 text-sm font-extrabold " + className} {...props}>
      {children}
    </button>
  );
}

type TactileLinkProps = ComponentProps<typeof Link>;

export function TactileLink({ className = "", children, ...props }: TactileLinkProps) {
  return (
    <Link className={"tactile-button min-h-11 rounded-xl px-5 py-3 text-sm font-extrabold " + className} {...props}>
      {children}
    </Link>
  );
}

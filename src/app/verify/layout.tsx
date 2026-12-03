import type { ReactNode } from "react";
import { AuthenticatedApp } from "@/components/shell/AuthenticatedApp";

export default function VerifyLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedApp>{children}</AuthenticatedApp>;
}

import type { ReactNode } from "react";
import { AuthenticatedApp } from "@/components/shell/AuthenticatedApp";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedApp>{children}</AuthenticatedApp>;
}

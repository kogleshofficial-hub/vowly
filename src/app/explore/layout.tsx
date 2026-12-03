import type { ReactNode } from "react";
import { AuthenticatedApp } from "@/components/shell/AuthenticatedApp";

export default function ExploreLayout({ children }: { children: ReactNode }) {
  return <AuthenticatedApp>{children}</AuthenticatedApp>;
}

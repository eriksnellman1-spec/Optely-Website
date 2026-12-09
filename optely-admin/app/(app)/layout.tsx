import { redirect } from "next/navigation";

import { Flash } from "@/components/ui/flash";
import { AdminShell } from "@/components/shell/admin-shell";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // proxy.ts already protects, but double-check on the server.
  if (!data?.claims?.sub) redirect("/login");
  const email = typeof data.claims.email === "string" ? data.claims.email : null;

  return (
    <AdminShell email={email}>
      <Flash />
      {children}
    </AdminShell>
  );
}

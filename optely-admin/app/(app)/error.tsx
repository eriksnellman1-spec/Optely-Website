"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const missingTables = /admin_\w+/.test(error.message) && /does not exist|schema cache/.test(error.message);
  return (
    <EmptyState
      icon={AlertTriangle}
      title={missingTables ? "Tabellerna saknas i Supabase" : "Något gick fel"}
      description={
        missingTables
          ? "Kör migrationen supabase/migrations/0001_admin_init.sql i Supabase och ladda om sidan."
          : "Sidan kunde inte laddas. Försök igen om en stund."
      }
      action={<Button variant="outline" onClick={reset}>Försök igen</Button>}
    />
  );
}

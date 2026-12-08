"use server";

import { revalidatePath } from "next/cache";

import { logEvent } from "@/lib/data";
import { importPhpExport, looksLikePhpExport } from "@/lib/import";
import { createClient } from "@/lib/supabase/server";
import { UserError, attempt, back, str } from "./helpers";

const PATH = "/integrationer";

export async function importJson(fd: FormData) {
  const res = await attempt(async () => {
    const file = fd.get("file");
    let text = str(fd, "json", 5_000_000);
    if (file instanceof File && file.size > 0) {
      if (file.size > 5_000_000) throw new UserError("Filen är för stor (max 5 MB).");
      text = await file.text();
    }
    if (!text) throw new UserError("Välj JSON-filen från gamla panelen eller klistra in innehållet.");
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new UserError("Kunde inte läsa JSON. Kontrollera att det är hela filen.");
    }
    if (!looksLikePhpExport(data)) throw new UserError("Filen ser inte ut som en export från Optely Admin (PHP).");
    const db = await createClient();
    let counts;
    try {
      counts = await importPhpExport(db, data);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await logEvent(db, "import", "php", msg, false);
      throw new UserError(`Importen misslyckades: ${msg}`);
    }
    const summary = Object.entries(counts).map(([k, v]) => `${v} ${k}`).join(", ");
    await logEvent(db, "import", "php", summary);
    revalidatePath("/", "layout");
    return `Importerat: ${summary}.`;
  });
  back(PATH, res, "#import");
}

export async function clearEvents() {
  const res = await attempt(async () => {
    const db = await createClient();
    const { error } = await db.from("admin_events").delete().gte("id", 0);
    if (error) throw new Error(error.message);
    revalidatePath(PATH);
    return "Händelseloggen är tömd.";
  });
  back(PATH, res, "#logg");
}

export async function wipeAll(fd: FormData) {
  const res = await attempt(async () => {
    if (str(fd, "confirm", 20) !== "RADERA") throw new UserError("Skriv RADERA för att bekräfta.");
    const db = await createClient();
    for (const t of ["admin_invest_transactions", "admin_months", "admin_invoices", "admin_holdings", "admin_invest_months", "admin_events"] as const) {
      const { error } = await db.from(t).delete().gte("id", 0);
      if (error) throw new Error(error.message);
    }
    revalidatePath("/", "layout");
    return "All data i adminen är raderad.";
  });
  back(PATH, res);
}

import "server-only";

import type { Db } from "./provider";

/**
 * Pausar bolagets kontakter i den kalla e-postsekvensen (beslut 2026-12-04).
 * Anropar n8n-flödet "stoppa kall e-post", som letar upp leaden per e-postadress hos
 * utskicksleverantören och pausar den i alla kampanjer. Adressen läses från
 * N8N_COLDMAIL_STOP_URL, annars samma n8n som Gmail-synken med sökvägen /webhook/optely-coldmail-stop.
 *
 * Returnerar null när bolaget saknar e-post (inget att pausa), annars om anropet gick fram.
 */
export async function stopColdmailForCompany(db: Db, companyId: string, reason: string): Promise<boolean | null> {
  const { data } = await db.from("contacts").select("email").eq("company_id", companyId).not("email", "is", null);
  const emails = [...new Set((data ?? []).map((c) => c.email?.trim().toLowerCase()).filter((e): e is string => Boolean(e)))];
  if (emails.length === 0) return null;

  const secret = process.env.WEBHOOK_SECRET;
  let url = process.env.N8N_COLDMAIL_STOP_URL;
  if (!url && process.env.N8N_GMAIL_SYNC_URL) {
    try {
      url = new URL("/webhook/optely-coldmail-stop", process.env.N8N_GMAIL_SYNC_URL).toString();
    } catch {
      url = undefined;
    }
  }
  if (!url || !secret) return false;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-optely-secret": secret },
      body: JSON.stringify({ emails, company_id: companyId, reason }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

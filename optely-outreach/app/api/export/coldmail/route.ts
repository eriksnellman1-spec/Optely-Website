import { NextResponse, type NextRequest } from "next/server";

import { asRows, csvResponse, greetingFields, todayHelsinki } from "@/lib/coldmail-csv";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLUMNS = [
  "email", "first_name", "last_name", "company_name", "business_id", "offer", "city", "website", "phone",
  "halsning", "amne_namn",
] as const;

/**
 * POST /api/export/coldmail  (formulär: offer, limit)
 * CSV för uppladdning i kall e-post (Smartlead). Bolagen markeras "I sekvens" så att de inte
 * samtidigt släpps in som kalla samtal. Svar matchas tillbaka på e-post och FO-nummer.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const form = await request.formData();
  const offerRaw = String(form.get("offer") ?? "");
  const offer = offerRaw === "optely" || offerRaw === "sba" ? offerRaw : undefined;
  const limit = Math.round(Number(form.get("limit") ?? 100));
  if (!Number.isFinite(limit) || limit < 1 || limit > 1000) {
    return NextResponse.json({ ok: false, error: "Antal ska vara 1–1000." }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("coldmail_export", { p_offer: offer, p_limit: limit });
  if (error) return NextResponse.json({ ok: false, error: "Kunde inte exportera." }, { status: 500 });

  const rows = asRows(data).map((r) => ({ ...r, ...greetingFields(r) }));
  return csvResponse(COLUMNS, rows, `kall-epost-${offer ?? "alla"}-${todayHelsinki()}.csv`);
}

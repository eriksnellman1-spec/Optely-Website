import { NextResponse, type NextRequest } from "next/server";

import { asRows, csvResponse, greetingFields, monthName, todayHelsinki } from "@/lib/coldmail-csv";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLUMNS = [
  "email", "first_name", "last_name", "company_name", "business_id", "offer", "city", "website", "phone",
  "halsning", "amne_namn", "manad",
] as const;

/**
 * POST /api/export/dormant  (formulär: offer)
 * Vilande-mejlet: bolag som inte svarat på kall e-post och vars sista mejl gick för minst
 * 3 månader sedan. Bolagen markeras som exporterade och försvinner ur listan.
 * {{manad}} = månaden för första kontakten.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const form = await request.formData();
  const offerRaw = String(form.get("offer") ?? "");
  const offer = offerRaw === "optely" || offerRaw === "sba" ? offerRaw : undefined;

  const { data, error } = await supabase.rpc("dormant_export", { p_offer: offer });
  if (error) return NextResponse.json({ ok: false, error: "Kunde inte exportera." }, { status: 500 });

  const rows = asRows(data).map((r) => ({ ...r, ...greetingFields(r), manad: monthName(r.first_contact_at) }));
  return csvResponse(COLUMNS, rows, `vilande-${offer ?? "alla"}-${todayHelsinki()}.csv`);
}

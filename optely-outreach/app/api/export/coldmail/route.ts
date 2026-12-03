import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const COLUMNS = ["email", "first_name", "last_name", "company_name", "business_id", "offer", "city", "website", "phone"] as const;

const cell = (v: unknown) => {
  const s = typeof v === "string" ? v : v == null ? "" : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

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

  const rows = Array.isArray(data) ? data : [];
  const lines = [
    COLUMNS.join(","),
    ...rows.map((r) =>
      COLUMNS.map((c) => cell(r && typeof r === "object" && !Array.isArray(r) ? r[c] : "")).join(","),
    ),
  ];
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(new Date());
  return new NextResponse("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="kall-epost-${offer ?? "alla"}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

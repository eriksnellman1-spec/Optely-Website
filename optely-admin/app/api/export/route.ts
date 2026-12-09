import { NextResponse } from "next/server";

import { loadHoldings, loadInvestMonths, loadInvoices, loadMonths } from "@/lib/data";
import { today } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

/** Downloads all admin data as JSON (signed-in only – proxy.ts protects this route). */
export async function GET() {
  const db = await createClient();
  const { data } = await db.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const [months, invoices, holdings, investMonths, txs] = await Promise.all([
    loadMonths(db),
    loadInvoices(db),
    loadHoldings(db),
    loadInvestMonths(db),
    // All columns (incl. external_id) so a re-import matches existing rows.
    db.from("admin_invest_transactions").select("*").order("date").then((r) => r.data ?? []),
  ]);
  const body = JSON.stringify(
    { exported: new Date().toISOString(), months, invoices, holdings, invest_months: investMonths, invest_transactions: txs },
    null,
    2,
  );
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="optely-admin-${today()}.json"`,
    },
  });
}

import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { logEvent } from "@/lib/data";
import { today } from "@/lib/format";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Stripe webhook: keeps invoices in step with Stripe.
 * Events: invoice.finalized / invoice.sent → Skickad, invoice.paid → Betald, invoice.voided → Krediterad.
 * Switched off (503) until STRIPE_WEBHOOK_SECRET is set. With STRIPE_ADD_TO_MONTH=true a paid
 * invoice is also added to the month's revenue.
 */

const TOLERANCE_S = 300;

function verify(payload: string, header: string, secret: string): boolean {
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)];
    }),
  );
  const t = Number(parts.t);
  const signatures = header
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .map((p) => p.slice(3));
  if (!Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S || signatures.length === 0) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex"));
  return signatures.some((sig) => {
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

type StripeInvoice = {
  id: string;
  number?: string | null;
  customer_name?: string | null;
  customer_email?: string | null;
  description?: string | null;
  subtotal_excluding_tax?: number | null;
  subtotal?: number | null;
  total?: number | null;
  total_excluding_tax?: number | null;
  tax?: number | null;
  created?: number;
  due_date?: number | null;
  status_transitions?: { paid_at?: number | null };
};

const STATUS: Record<string, string> = {
  "invoice.finalized": "Skickad",
  "invoice.sent": "Skickad",
  "invoice.paid": "Betald",
  "invoice.voided": "Krediterad",
};

const isoDate = (unix?: number | null) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : null);

export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (!secret) return NextResponse.json({ error: "Stripe is not connected (STRIPE_WEBHOOK_SECRET missing)" }, { status: 503 });

  const payload = await req.text();
  if (!verify(payload, req.headers.get("stripe-signature") ?? "", secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const event = JSON.parse(payload) as { type: string; data: { object: StripeInvoice } };
  const status = STATUS[event.type];
  const db = createServiceClient();
  if (!status) {
    return NextResponse.json({ received: true, ignored: event.type });
  }

  try {
    const inv = event.data.object;
    const excl = (inv.total_excluding_tax ?? inv.subtotal_excluding_tax ?? inv.subtotal ?? inv.total ?? 0) / 100;
    const tax = (inv.tax ?? 0) / 100;
    const vat = excl > 0 ? Math.round((tax / excl) * 10000) / 100 : 0;
    const paidAt = status === "Betald" ? (isoDate(inv.status_transitions?.paid_at) ?? today()) : null;

    const { data: existing } = await db.from("admin_invoices").select("id, status").eq("external_id", inv.id).maybeSingle();
    const row = {
      external_id: inv.id,
      number: inv.number ?? null,
      customer: inv.customer_name || inv.customer_email || "Stripe-kund",
      description: inv.description ?? "",
      amount: excl,
      vat,
      issued: isoDate(inv.created),
      due: isoDate(inv.due_date),
      status,
      paid_at: paidAt,
      source: "stripe",
    };
    const { error } = existing
      ? await db.from("admin_invoices").update(row).eq("id", existing.id)
      : await db.from("admin_invoices").insert(row);
    if (error) throw new Error(error.message);

    // Optionally add a newly paid invoice to the month's revenue (only once).
    if (status === "Betald" && existing?.status !== "Betald" && process.env.STRIPE_ADD_TO_MONTH === "true" && paidAt) {
      const month = paidAt.slice(0, 7);
      const { data: m } = await db.from("admin_months").select("revenue, one_off").eq("month", month).maybeSingle();
      const { error: e } = await db
        .from("admin_months")
        .upsert({ month, revenue: (m?.revenue ?? 0) + excl, one_off: (m?.one_off ?? 0) + excl }, { onConflict: "month" });
      if (e) throw new Error(e.message);
    }

    await logEvent(db, "stripe", event.type, `${row.customer} ${excl} € → ${status}`);
    return NextResponse.json({ received: true });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await logEvent(db, "stripe", event.type, msg, false);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}

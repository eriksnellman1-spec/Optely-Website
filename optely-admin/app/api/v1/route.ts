import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { loadEconomy, loadHoldings, loadInvoices, loadMonths, loadPortfolio, logEvent, logPortfolioMonth, type Db } from "@/lib/data";
import { isValidDate, isValidMonth, thisMonth, today } from "@/lib/format";
import { HOLDING_TYPES, INVOICE_STATUSES, economyKpis, invoiceKpis } from "@/lib/metrics";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * API for n8n, Make and scripts – same actions as the PHP panel's api.php.
 * Auth: header `Authorization: Bearer <ADMIN_API_TOKEN>` (at least 32 characters).
 * Without ADMIN_API_TOKEN the API is switched off (503).
 */

class ApiError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function authorize(req: NextRequest) {
  const token = process.env.ADMIN_API_TOKEN ?? "";
  if (token.length < 32) throw new ApiError("API is switched off: set ADMIN_API_TOKEN (min 32 chars).", 503);
  const header = req.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(given);
  const b = Buffer.from(token);
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw new ApiError("Unauthorized", 401);
}

function fail(e: unknown) {
  if (e instanceof ApiError) return NextResponse.json({ ok: false, error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ ok: false, error: "Internal error" }, { status: 500 });
}

const MONTH_FIELDS = ["revenue", "mrr", "one_off", "costs", "customers", "leads", "hours"] as const;

function numField(body: Record<string, unknown>, key: string): number | undefined {
  if (!(key in body) || body[key] === null || body[key] === "") return undefined;
  const v = Number(body[key]);
  if (!Number.isFinite(v)) throw new ApiError(`${key} must be a number`);
  return v;
}

export async function GET(req: NextRequest) {
  try {
    authorize(req);
    const db: Db = createServiceClient();
    const action = req.nextUrl.searchParams.get("action") ?? "metrics";
    if (action === "months") return NextResponse.json({ ok: true, months: await loadMonths(db) });
    if (action === "invoices") return NextResponse.json({ ok: true, invoices: await loadInvoices(db) });
    if (action === "holdings") return NextResponse.json({ ok: true, holdings: await loadHoldings(db) });
    if (action === "metrics") {
      const month = req.nextUrl.searchParams.get("month");
      const [{ series, invoices }, { portfolio }] = await Promise.all([loadEconomy(db), loadPortfolio(db)]);
      const { holdings, months, ...investments } = portfolio;
      return NextResponse.json({
        ok: true,
        economy: economyKpis(series, month),
        invoices: invoiceKpis(invoices, today()),
        investments: { ...investments, holdings: holdings.length, logged_months: months.length },
      });
    }
    throw new ApiError(`Unknown action: ${action}`);
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req: NextRequest) {
  let action = "";
  let db: Db | null = null;
  try {
    authorize(req);
    db = createServiceClient();
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") throw new ApiError("Body must be JSON");
    action = String(body.action ?? "");
    const result = await handle(db, action, body);
    await logEvent(db, "api", action, result.summary);
    return NextResponse.json({ ok: true, ...result.data });
  } catch (e) {
    if (db && e instanceof ApiError && e.status < 500 && e.status !== 401) await logEvent(db, "api", action || "?", e.message, false);
    return fail(e);
  }
}

async function handle(db: Db, action: string, body: Record<string, unknown>): Promise<{ summary: string; data: Record<string, unknown> }> {
  switch (action) {
    case "month.set":
    case "month.add": {
      const month = String(body.month ?? thisMonth());
      if (!isValidMonth(month)) throw new ApiError("month must be YYYY-MM");
      const { data: existing } = await db.from("admin_months").select("*").eq("month", month).maybeSingle();
      const row: Record<string, unknown> = { month };
      for (const f of MONTH_FIELDS) {
        const v = numField(body, f);
        if (v === undefined) continue;
        row[f] = action === "month.add" ? Number(existing?.[f] ?? 0) + v : v;
      }
      if (typeof body.note === "string" && body.note.trim()) {
        row.note = action === "month.add" && existing?.note ? `${existing.note}\n${body.note.trim()}` : body.note.trim();
      }
      const { data, error } = await db.from("admin_months").upsert(row as never, { onConflict: "month" }).select().single();
      if (error) throw new ApiError(error.message, 500);
      return { summary: `${month}: ${Object.keys(row).filter((k) => k !== "month").join(", ") || "inga fält"}`, data: { month: data } };
    }
    case "invoice.upsert": {
      const customer = String(body.customer ?? "").trim();
      const amount = numField(body, "amount");
      if (!customer || amount === undefined) throw new ApiError("customer and amount are required");
      const status = String(body.status ?? "Skickad");
      if (!(INVOICE_STATUSES as readonly string[]).includes(status)) throw new ApiError(`status must be one of ${INVOICE_STATUSES.join(", ")}`);
      for (const k of ["issued", "due", "paid_at"]) {
        if (body[k] && !isValidDate(String(body[k]))) throw new ApiError(`${k} must be YYYY-MM-DD`);
      }
      const row = {
        customer,
        amount,
        vat: numField(body, "vat") ?? 0,
        number: body.number ? String(body.number) : null,
        external_id: body.external_id ? String(body.external_id) : null,
        issued: body.issued ? String(body.issued) : today(),
        due: body.due ? String(body.due) : null,
        status,
        paid_at: status === "Betald" ? String(body.paid_at ?? today()) : null,
        description: String(body.description ?? ""),
        source: "api",
      };
      let id: number | null = null;
      if (row.external_id) {
        const { data } = await db.from("admin_invoices").select("id").eq("external_id", row.external_id).maybeSingle();
        id = data?.id ?? null;
      }
      if (id === null && row.number) {
        const { data } = await db.from("admin_invoices").select("id").eq("number", row.number).limit(1).maybeSingle();
        id = data?.id ?? null;
      }
      const res = id !== null
        ? await db.from("admin_invoices").update(row).eq("id", id).select().single()
        : await db.from("admin_invoices").insert(row).select().single();
      if (res.error) throw new ApiError(res.error.message, 500);
      return { summary: `${id !== null ? "uppdaterad" : "ny"}: ${customer} ${amount} €`, data: { invoice: res.data } };
    }
    case "invoice.status": {
      const status = String(body.status ?? "");
      if (!(INVOICE_STATUSES as readonly string[]).includes(status)) throw new ApiError(`status must be one of ${INVOICE_STATUSES.join(", ")}`);
      let q = db.from("admin_invoices").update({ status, paid_at: status === "Betald" ? String(body.paid_at ?? today()) : null });
      if (body.id) q = q.eq("id", Number(body.id));
      else if (body.external_id) q = q.eq("external_id", String(body.external_id));
      else if (body.number) q = q.eq("number", String(body.number));
      else throw new ApiError("id, external_id or number is required");
      const { data, error } = await q.select();
      if (error) throw new ApiError(error.message, 500);
      if (!data?.length) throw new ApiError("Invoice not found", 404);
      return { summary: `${data.length} faktura → ${status}`, data: { invoices: data } };
    }
    case "holding.value": {
      const name = String(body.name ?? "").trim();
      const value = numField(body, "value");
      if (!name || value === undefined || value < 0) throw new ApiError("name and a non-negative value are required");
      const { data: existing } = await db.from("admin_holdings").select("id").eq("name", name).maybeSingle();
      if (!existing && !body.create) throw new ApiError(`Holding not found: ${name} (send create: true to add it)`, 404);
      const type = (HOLDING_TYPES as readonly string[]).includes(String(body.type)) ? String(body.type) : "Aktie";
      const res = existing
        ? await db.from("admin_holdings").update({ value, updated: today() }).eq("id", existing.id).select().single()
        : await db.from("admin_holdings").insert({ name, value, type, updated: today() }).select().single();
      if (res.error) throw new ApiError(res.error.message, 500);
      return { summary: `${name}: ${value} €`, data: { holding: res.data } };
    }
    case "portfolio.log": {
      const month = String(body.month ?? thisMonth());
      if (!isValidMonth(month)) throw new ApiError("month must be YYYY-MM");
      const total = await logPortfolioMonth(db, month, numField(body, "total") ?? null);
      return { summary: `${month}: ${total} €`, data: { month, total } };
    }
    default:
      throw new ApiError(`Unknown action: ${action}`);
  }
}

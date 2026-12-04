type Row = Record<string, unknown>;

const cell = (v: unknown) => {
  const s = typeof v === "string" ? v : v == null ? "" : String(v);
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const firstName = (r: Row) => (typeof r.first_name === "string" ? r.first_name.trim() : "");

/** Smartlead-variablerna i mallarna: {{halsning}} = "Hej Johan!" / "Hej!", {{amne_namn}} = ", Johan" / "". */
export function greetingFields(r: Row) {
  const name = firstName(r);
  return { halsning: name ? `Hej ${name}!` : "Hej!", amne_namn: name ? `, ${name}` : "" };
}

/** Månaden för första kontakten på svenska, t.ex. "augusti" (för [månad] i vilande-mejlet). */
export function monthName(d: unknown): string {
  if (typeof d !== "string" || !d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("sv-FI", { month: "long", timeZone: "Europe/Helsinki" }).format(date);
}

/** Bygger en CSV (BOM + CRLF, som Excel och Smartlead läser rätt) och svaret som laddar ner den. */
export function csvResponse(columns: readonly string[], rows: Row[], filename: string) {
  const lines = [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))];
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const asRows = (data: unknown): Row[] =>
  (Array.isArray(data) ? data : []).filter((r): r is Row => !!r && typeof r === "object" && !Array.isArray(r));

export const todayHelsinki = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Helsinki" }).format(new Date());

import { NextRequest, NextResponse } from "next/server";

const clip = (v: unknown, max: number) =>
  typeof v === "string" && v.length > 0 ? v.slice(0, max) : null;

/**
 * Stores one click/conversion event in Supabase (table site_events, insert-only for anon).
 * No cookies and no personal data: the visitor id is random per page load.
 */
export async function POST(request: NextRequest) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return new NextResponse(null, { status: 204 });

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }

  const event = clip(body.event, 60);
  if (!event || !/^[a-z0-9_]+$/.test(event)) {
    return NextResponse.json({ error: "Bad event" }, { status: 400 });
  }

  const props: Record<string, string | number | boolean> = {};
  if (body.props && typeof body.props === "object") {
    for (const [k, v] of Object.entries(body.props as Record<string, unknown>).slice(0, 10)) {
      if (["string", "number", "boolean"].includes(typeof v)) {
        props[k.slice(0, 40)] = typeof v === "string" ? v.slice(0, 200) : (v as number | boolean);
      }
    }
  }

  const row = {
    event,
    path: clip(body.path, 300),
    location: clip(body.location, 60),
    locale: clip(body.locale, 5),
    visitor: clip(body.visitor, 40),
    referrer: clip(body.referrer, 300),
    device: body.device === "mobile" ? "mobile" : "desktop",
    props,
  };

  try {
    await fetch(`${url}/rest/v1/site_events`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
    });
  } catch (error) {
    console.error("track insert failed", error);
  }
  return new NextResponse(null, { status: 204 });
}

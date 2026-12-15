import { NextRequest, NextResponse } from "next/server";
import { BookingError, availableSlots, bookMeeting, calendarConfigured } from "@/lib/chatbot/calendar";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const clip = (s: unknown, n: number) => (typeof s === "string" ? s.trim().slice(0, n) : "");

// Best-effort abuse limit on bookings. In-memory, resets with the serverless instance.
const bookingLog = new Map<string, number[]>();
function overLimit(ip: string) {
  const now = Date.now();
  const recent = (bookingLog.get(ip) ?? []).filter((t) => now - t < 60 * 60_000);
  if (recent.length >= 3) return true;
  recent.push(now);
  bookingLog.set(ip, recent);
  return false;
}

/** Free times straight from Erik's Google Calendar: GET /api/booking?start=YYYY-MM-DD&days=7 */
export async function GET(req: NextRequest) {
  if (!calendarConfigured()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const start = req.nextUrl.searchParams.get("start") ?? undefined;
  const days = Math.min(14, Math.max(1, Number(req.nextUrl.searchParams.get("days")) || 7));
  try {
    const slots = await availableSlots(start && /^\d{4}-\d{2}-\d{2}$/.test(start) ? start : undefined, days);
    return NextResponse.json({ slots }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("booking slots failed", error);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}

/** Books a 15 min Google Meet call. The slot is checked against the calendar again first. */
export async function POST(req: NextRequest) {
  if (!calendarConfigured()) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const name = clip(body.name, 100);
  const email = clip(body.email, 200);
  if (!name || !EMAIL_RE.test(email)) return NextResponse.json({ error: "invalid" }, { status: 400 });
  if (overLimit(ip)) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  try {
    const result = await bookMeeting({
      date: clip(body.date, 10),
      time: clip(body.time, 5),
      name,
      email,
      company: clip(body.company, 120),
      phone: clip(body.phone, 40),
      topic: clip(body.topic, 600),
      source: "site",
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof BookingError) {
      return NextResponse.json({ error: "slot", message: error.message }, { status: 409 });
    }
    console.error("booking failed", error);
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}

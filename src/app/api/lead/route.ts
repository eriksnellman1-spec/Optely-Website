import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Leads from the savings calculator: sent to Erik with the visitor's numbers. */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email ?? "").trim().slice(0, 200);
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Valid email required" }, { status: 400 });
    }
    const company = String(body.company ?? "").trim().slice(0, 200);
    const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
    const people = num(body.people);
    const hours = num(body.hours);
    const rate = num(body.rate);
    const yearlyHours = num(body.yearlyHours);
    const yearlyCost = num(body.yearlyCost);
    const locale = String(body.locale ?? "sv").slice(0, 5);

    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: "onboarding@resend.dev",
      to: "erik@optely.eu",
      replyTo: email,
      subject: `Ny lead från kalkylatorn: ${company || email}`,
      text: [
        `E-post: ${email}`,
        `Företag: ${company || "–"}`,
        `Språk: ${locale}`,
        "",
        `Personer: ${people}`,
        `Timmar per person och vecka: ${hours}`,
        `Kostnad per timme: ${rate} €`,
        `Timmar per år: ${yearlyHours}`,
        `Kostnad per år: ${yearlyCost} €`,
        "",
        "Lovat: 3 konkreta förslag inom 24 h.",
      ].join("\n"),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Lead form error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

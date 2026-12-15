import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Leads from the live analysis (source "analyzer") or the old savings calculator, sent to Erik. */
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

    // Lead from the live analysis in the hero: the visitor's own words plus the AI proposal
    if (body.source === "analyzer") {
      const task = String(body.task ?? "").trim().slice(0, 600);
      const p = (body.proposal ?? {}) as Record<string, unknown>;
      const str = (v: unknown) => String(v ?? "").slice(0, 400);
      const steps = Array.isArray(p.steps)
        ? (p.steps as { title?: unknown; detail?: unknown }[]).slice(0, 3).map((s, i) => `${i + 1}. ${str(s.title)}: ${str(s.detail)}`)
        : [];
      await resend.emails.send({
        from: "onboarding@resend.dev",
        to: "erik@optely.eu",
        replyTo: email,
        subject: `Ny lead från AI-analysen: ${email}`,
        text: [
          `E-post: ${email}`,
          `Språk: ${locale}`,
          "",
          "Besökaren skrev:",
          task,
          "",
          `AI-förslaget (bedömning: ${str(p.fit)}, storlek: ${str(p.size)}):`,
          `I dag: ${str(p.today)}`,
          ...steps,
          `Timmar/vecka: ${num(p.hours_now)} → ${num(p.hours_after)} (${str(p.assumption)})`,
          `Fråga att ställa: ${str(p.question)}`,
          p.note ? `Notering: ${str(p.note)}` : "",
          "",
          "Lovat på sidan: dina egna kommentarer per e-post inom 24 h.",
        ].join("\n"),
      });
      return NextResponse.json({ success: true });
    }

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

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { InlineWidget, useCalendlyEventListener } from "react-calendly";
import { Check, Phone, Mail } from "lucide-react";
import ScrollReveal from "@/components/shared/ScrollReveal";
import { CALENDLY_URL } from "@/components/shared/Section";
import { track } from "@/lib/track";

export default function FinalCTA() {
  const t = useTranslations("home.final");
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

  useCalendlyEventListener({
    onDateAndTimeSelected: () => track("booking_time_selected"),
    onEventScheduled: () => track("booking_completed"),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("loading");
    const isEmail = form.contact.includes("@");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          email: isEmail ? form.contact : "",
          phone: isEmail ? "" : form.contact,
          message: form.message,
        }),
      });
      if (!res.ok) throw new Error();
      setStatus("success");
      track("lead_contact_form", { location: "final" });
    } catch {
      setStatus("error");
    }
  };

  const input =
    "w-full rounded-2xl border border-border bg-surface px-4 py-3.5 font-dm text-ink placeholder-muted/70 outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15";

  return (
    <section id="boka" className="scroll-mt-24 px-6 py-24">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <ScrollReveal>
          <p className="mb-4 font-dm text-sm font-semibold uppercase tracking-[0.14em] text-accent">{t("eyebrow")}</p>
          <h2 className="text-balance font-display text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl">
            {t("title")}
          </h2>
          <p className="mt-6 font-dm text-lg leading-relaxed text-muted">{t("sub")}</p>
          <ul className="mt-8 flex flex-col gap-3">
            {[t("bullets_1"), t("bullets_2"), t("bullets_3")].map((b) => (
              <li key={b} className="flex items-center gap-3 font-dm text-ink">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/10 text-success">
                  <Check size={14} strokeWidth={3} />
                </span>
                {b}
              </li>
            ))}
          </ul>

          <div className="mt-12 rounded-3xl border border-border bg-surface p-6">
            <p className="font-display text-lg font-semibold text-ink">{t("or")}</p>
            {status === "success" ? (
              <p className="mt-4 font-dm text-success">{t("form_success")}</p>
            ) : (
              <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input required className={input} placeholder={t("form_name")} aria-label={t("form_name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <input required className={input} placeholder={t("form_contact")} aria-label={t("form_contact")} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
                </div>
                <textarea required rows={3} className={`${input} resize-none`} placeholder={t("form_message")} aria-label={t("form_message")} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                <button type="submit" disabled={status === "loading"} className="rounded-full bg-ink px-6 py-3.5 font-dm font-semibold text-white transition hover:bg-ink/85 disabled:opacity-60">
                  {status === "loading" ? t("form_sending") : t("form_submit")}
                </button>
                {status === "error" && <p className="font-dm text-sm text-red-600">{t("form_error")}</p>}
              </form>
            )}
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-5 font-dm text-sm">
              <a href="tel:+358449718103" onClick={() => track("cta_phone", { location: "final" })} className="inline-flex items-center gap-2 text-ink hover:text-accent">
                <Phone size={15} /> +358 44 971 8103
              </a>
              <a href="mailto:erik@optely.eu" onClick={() => track("cta_email", { location: "final" })} className="inline-flex items-center gap-2 text-ink hover:text-accent">
                <Mail size={15} /> erik@optely.eu
              </a>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <div className="overflow-hidden rounded-3xl border border-border bg-surface shadow-card">
            <InlineWidget
              url={CALENDLY_URL}
              styles={{ height: "700px", minWidth: "280px" }}
              pageSettings={{ hideGdprBanner: true, primaryColor: "2443E6", textColor: "111110", hideLandingPageDetails: false }}
            />
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

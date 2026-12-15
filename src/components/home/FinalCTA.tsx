"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Phone, Mail } from "lucide-react";
import BookingPicker from "@/components/home/BookingPicker";
import { track } from "@/lib/track";

export default function FinalCTA() {
  const t = useTranslations("home.final");
  const b = useTranslations("home.booking");
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");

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
    "w-full rounded-md border border-border bg-surface px-4 py-3 text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none";

  return (
    <section id="boka" className="scroll-mt-20 border-t-2 border-ink px-6 py-24">
      <div className="mx-auto grid max-w-6xl gap-14 lg:grid-cols-[0.8fr_1.2fr]">
        <div>
          <h2 className="text-balance text-4xl font-semibold leading-[1.05] tracking-[-0.025em] text-ink sm:text-5xl">
            {b("title")}
          </h2>
          <p className="mt-6 text-lg leading-relaxed text-muted">{b("sub")}</p>
          <ul className="mt-8 flex flex-col gap-2 text-ink">
            {[t("bullets_1"), t("bullets_2"), t("bullets_3")].map((x) => (
              <li key={x} className="border-l-2 border-accent pl-3">
                {x}
              </li>
            ))}
          </ul>

          <div className="mt-14 border-t border-border pt-8">
            <p className="text-lg font-semibold text-ink">{t("or")}</p>
            {status === "success" ? (
              <p className="mt-4 text-success">{t("form_success")}</p>
            ) : (
              <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input required className={input} placeholder={t("form_name")} aria-label={t("form_name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <input required className={input} placeholder={t("form_contact")} aria-label={t("form_contact")} value={form.contact} onChange={(e) => setForm({ ...form, contact: e.target.value })} />
                </div>
                <textarea required rows={3} className={`${input} resize-none`} placeholder={t("form_message")} aria-label={t("form_message")} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
                <button type="submit" disabled={status === "loading"} className="self-start rounded-md bg-ink px-6 py-3 font-semibold text-white transition hover:bg-accent disabled:opacity-60">
                  {status === "loading" ? t("form_sending") : t("form_submit")}
                </button>
                {status === "error" && <p className="text-sm text-barn">{t("form_error")}</p>}
              </form>
            )}
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
              <a href="tel:+358449718103" onClick={() => track("cta_phone", { location: "final" })} className="inline-flex items-center gap-2 text-ink hover:text-accent">
                <Phone size={15} /> +358 44 971 8103
              </a>
              <a href="mailto:erik@optely.eu" onClick={() => track("cta_email", { location: "final" })} className="inline-flex items-center gap-2 text-ink hover:text-accent">
                <Mail size={15} /> erik@optely.eu
              </a>
            </div>
          </div>
        </div>

        <div className="lg:pt-2">
          <BookingPicker />
        </div>
      </div>
    </section>
  );
}

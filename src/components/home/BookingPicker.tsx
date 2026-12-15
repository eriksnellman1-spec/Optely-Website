"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { track } from "@/lib/track";
import { TOPIC_EVENT } from "@/components/home/Analyzer";

type Day = { date: string; weekday: string; times: string[] };
const DAYS_PER_PAGE = 7;

const intlLocale = (l: string) => (l === "fi" ? "fi-FI" : l === "en" ? "en-GB" : "sv-FI");
const addDays = (date: string, n: number) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const dayLabel = (date: string, locale: string, opts: Intl.DateTimeFormatOptions) => {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(intlLocale(locale), { ...opts, timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
};

/** Free times read live from Erik's Google Calendar; booking creates a Meet invite. */
export default function BookingPicker() {
  const t = useTranslations("home.booking");
  const locale = useLocale();
  const [start, setStart] = useState<string | null>(null);
  const [days, setDays] = useState<Day[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [day, setDay] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", company: "", topic: "" });
  const [send, setSend] = useState<"idle" | "sending" | "done" | "error" | "taken">("idle");

  const load = useCallback(async (from: string | null) => {
    setStatus("loading");
    try {
      const qs = new URLSearchParams({ days: String(DAYS_PER_PAGE) });
      if (from) qs.set("start", from);
      const res = await fetch(`/api/booking?${qs}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { slots: Day[] };
      setDays(data.slots);
      setDay((d) => (d && data.slots.some((s) => s.date === d) ? d : data.slots[0]?.date ?? null));
      setStatus("ready");
    } catch {
      setStatus("unavailable");
    }
  }, []);

  useEffect(() => {
    load(start);
  }, [start, load]);

  useEffect(() => {
    const onTopic = (e: Event) => {
      const topic = (e as CustomEvent<string>).detail;
      if (typeof topic === "string") setForm((f) => ({ ...f, topic: topic.slice(0, 600) }));
    };
    window.addEventListener(TOPIC_EVENT, onTopic);
    return () => window.removeEventListener(TOPIC_EVENT, onTopic);
  }, []);

  const today = new Date().toISOString().slice(0, 10);
  const pageStart = start ?? today;
  const current = days.find((d) => d.date === day);
  const when =
    day && time ? `${dayLabel(day, locale, { weekday: "long", day: "numeric", month: "long" })} ${time}` : "";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!day || !time) return;
    setSend("sending");
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, date: day, time }),
      });
      if (res.status === 409) {
        setSend("taken");
        setTime(null);
        load(start);
        return;
      }
      if (!res.ok) throw new Error();
      setSend("done");
      track("booking_completed", { location: "booking", day, time });
    } catch {
      setSend("error");
    }
  };

  const input =
    "w-full rounded-md border border-border bg-surface px-4 py-3 text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none";

  if (send === "done") {
    return (
      <div className="border-t-4 border-accent pt-6" role="status">
        <p className="text-3xl font-semibold tracking-tight text-ink">{t("done_title")}</p>
        <p className="mt-2 text-xl text-ink">{when}</p>
        <p className="mt-3 text-muted">{t("done", { email: form.email })}</p>
      </div>
    );
  }

  if (status === "unavailable") {
    return <p className="border-l-4 border-barn pl-4 text-lg text-ink">{t("unavailable")}</p>;
  }

  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-semibold text-ink">{t("pick_day")}</p>
        <div className="flex gap-4 text-sm">
          {pageStart > today && (
            <button type="button" onClick={() => setStart(addDays(pageStart, -DAYS_PER_PAGE) < today ? null : addDays(pageStart, -DAYS_PER_PAGE))} className="text-accent underline underline-offset-4">
              {t("earlier")}
            </button>
          )}
          <button type="button" onClick={() => setStart(addDays(pageStart, DAYS_PER_PAGE))} className="text-accent underline underline-offset-4">
            {t("later")}
          </button>
        </div>
      </div>

      {status === "loading" ? (
        <p className="mt-4 text-muted" role="status">
          {t("loading")}
        </p>
      ) : days.length === 0 ? (
        <p className="mt-4 text-muted">{t("no_times")}</p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-7">
            {days.map((d) => (
              <button
                key={d.date}
                type="button"
                aria-pressed={d.date === day}
                onClick={() => {
                  setDay(d.date);
                  setTime(null);
                  track("booking_day_selected", { location: "booking" });
                }}
                className={`rounded-md border px-2 py-3 text-center transition-colors ${
                  d.date === day ? "border-ink bg-ink text-white" : "border-border bg-surface text-ink hover:border-ink"
                }`}
              >
                <span className="block text-sm">{dayLabel(d.date, locale, { weekday: "short" })}</span>
                <span className="block text-lg font-semibold">{dayLabel(d.date, locale, { day: "numeric", month: "numeric" })}</span>
              </button>
            ))}
          </div>

          {current && (
            <>
              <p className="mt-8 font-semibold text-ink">{t("pick_time")}</p>
              <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
                {current.times.map((tm) => (
                  <button
                    key={tm}
                    type="button"
                    aria-pressed={tm === time}
                    onClick={() => {
                      setTime(tm);
                      setSend("idle");
                      track("booking_time_selected", { location: "booking" });
                    }}
                    className={`rounded-md border py-2.5 text-center tabular-nums transition-colors ${
                      tm === time ? "border-accent bg-accent text-white" : "border-border bg-surface text-ink hover:border-accent"
                    }`}
                  >
                    {tm}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {send === "taken" && <p className="mt-4 text-barn">{t("taken")}</p>}

      {time && (
        <form onSubmit={submit} className="mt-8 flex flex-col gap-3 border-t border-border pt-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <input required className={input} placeholder={t("name")} aria-label={t("name")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required type="email" className={input} placeholder={t("email")} aria-label={t("email")} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <input className={input} placeholder={t("company")} aria-label={t("company")} value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
          <textarea rows={2} className={`${input} resize-none`} placeholder={t("topic")} aria-label={t("topic")} value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          <button type="submit" disabled={send === "sending"} className="mt-2 rounded-md bg-accent px-6 py-4 text-lg font-semibold text-white transition-colors hover:bg-ink disabled:opacity-60">
            {send === "sending" ? t("booking") : t("confirm", { when })}
          </button>
          {send === "error" && <p className="text-barn">{t("error")}</p>}
        </form>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { track } from "@/lib/track";

type Step = { title: string; detail: string };
type Proposal = {
  fit: "good" | "maybe" | "poor";
  task: string;
  today: string;
  steps: Step[];
  tools: string[];
  hours_now: number;
  hours_after: number;
  assumption: string;
  size: "small" | "medium" | "large";
  question: string;
  note: string;
};

const WEEKS = 46;
const RATE = 40;
const fmt = (n: number, locale: string) =>
  new Intl.NumberFormat(locale === "en" ? "en-GB" : locale === "fi" ? "fi-FI" : "sv-FI", {
    maximumFractionDigits: n < 10 && n % 1 !== 0 ? 1 : 0,
  }).format(n);

/** Tells the booking section what the visitor wants to talk about. */
export const TOPIC_EVENT = "optely:topic";

export default function Analyzer() {
  const t = useTranslations("home.analyzer");
  const locale = useLocale();
  const [task, setTask] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<Proposal | null>(null);
  const [phase, setPhase] = useState(0);
  const [email, setEmail] = useState("");
  const [emailState, setEmailState] = useState<"idle" | "open" | "sending" | "sent">("idle");
  const resultRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state !== "loading") return;
    setPhase(0);
    const id = setInterval(() => setPhase((p) => Math.min(p + 1, 2)), 2200);
    return () => clearInterval(id);
  }, [state]);

  const run = async (text: string, source: "typed" | "example") => {
    const value = text.trim();
    if (value.length < 8) {
      setError(t("too_short"));
      setState("error");
      return;
    }
    setTask(value);
    setState("loading");
    setError("");
    setResult(null);
    setEmailState("idle");
    track("analysis_run", { location: "hero", source, task: value.slice(0, 200) });
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task: value, locale }),
      });
      if (res.status === 429) throw new Error("rate");
      if (!res.ok) throw new Error("failed");
      const data = (await res.json()) as Proposal;
      setResult(data);
      setState("done");
      track("analysis_result", {
        location: "hero",
        fit: data.fit,
        size: data.size,
        hours_saved_year: Math.round((data.hours_now - data.hours_after) * WEEKS),
      });
      requestAnimationFrame(() => resultRef.current?.focus({ preventScroll: true }));
    } catch (e) {
      setError(e instanceof Error && e.message === "rate" ? t("rate") : t("error"));
      setState("error");
    }
  };

  const book = () => {
    track("cta_book_call", { location: "analysis" });
    window.dispatchEvent(new CustomEvent(TOPIC_EVENT, { detail: task }));
    document.getElementById("boka")?.scrollIntoView({ behavior: "smooth" });
  };

  const sendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!result) return;
    setEmailState("sending");
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, locale, source: "analyzer", task, proposal: result }),
      });
      if (!res.ok) throw new Error();
      setEmailState("sent");
      track("lead_analysis", { location: "hero" });
    } catch {
      setEmailState("open");
      setError(t("error"));
    }
  };

  const reset = () => {
    setState("idle");
    setResult(null);
    setTask("");
    inputRef.current?.focus();
  };

  const cards = t.raw("cards") as { label: string; text: string }[];
  const saved = result ? Math.max(0, (result.hours_now - result.hours_after) * WEEKS) : 0;

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(task, "typed");
        }}
      >
        <label htmlFor="task" className="sr-only">
          {t("label")}
        </label>
        <textarea
          id="task"
          ref={inputRef}
          rows={3}
          maxLength={600}
          value={task}
          onChange={(e) => setTask(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              run(task, "typed");
            }
          }}
          placeholder={t("placeholder")}
          className="block w-full resize-none border-0 border-b-2 border-ink bg-transparent px-0 pb-4 pt-2 text-[1.35rem] leading-snug text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none focus:ring-0 sm:text-[1.6rem]"
        />
        <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <p className="max-w-md text-sm leading-relaxed text-muted">{t("privacy")}</p>
          <button
            type="submit"
            disabled={state === "loading"}
            className="shrink-0 rounded-md bg-accent px-7 py-4 text-lg font-semibold text-white transition-colors hover:bg-ink disabled:opacity-60"
          >
            {t("submit")}
          </button>
        </div>
      </form>

      {state === "idle" && (
        <div className="mt-12">
          <p className="text-muted">{t("try")}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <li key={card.label}>
                <button
                  type="button"
                  onClick={() => {
                    setTask(card.text);
                    run(card.text, "example");
                  }}
                  className="flex h-full w-full flex-col rounded-xl border border-border bg-surface p-4 text-left transition-colors hover:border-accent focus-visible:border-accent focus-visible:outline-none"
                >
                  <span className="font-semibold text-ink">{card.label}</span>
                  <span className="mt-1 text-sm leading-relaxed text-muted">{card.text}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {state === "loading" && (
        <div className="mt-12" role="status" aria-live="polite">
          <div className="h-[3px] w-full overflow-hidden bg-surface-2">
            <div className="analyzer-bar h-full bg-accent" />
          </div>
          <ol className="mt-5 flex flex-col gap-2 text-lg">
            {[t("loading_1"), t("loading_2"), t("loading_3")].map((s, i) => (
              <li key={s} className={i <= phase ? "text-ink" : "text-muted/40"}>
                {s}
                {i === phase ? "..." : ""}
              </li>
            ))}
          </ol>
        </div>
      )}

      {state === "error" && (
        <p className="mt-8 border-l-4 border-barn pl-4 text-lg text-ink" role="alert">
          {error}
        </p>
      )}

      {state === "done" && result && (
        <div ref={resultRef} tabIndex={-1} className="analyzer-result mt-12 outline-none" aria-live="polite">
          {result.fit === "poor" && (
            <p className="mb-8 text-2xl font-semibold leading-tight text-ink">{t("poor_title")}</p>
          )}

          <div className="grid gap-10 md:grid-cols-[0.85fr_1.15fr]">
            <div className="border-t-4 border-barn pt-5">
              <p className="font-semibold text-barn">{t("today")}</p>
              <p className="mt-3 text-xl leading-snug text-ink">{result.task}</p>
              <p className="mt-3 leading-relaxed text-muted">{result.today}</p>
              <p className="mt-6 text-4xl font-semibold tracking-tight text-ink">
                {t("hours_week", { h: fmt(result.hours_now, locale) })}
              </p>
              {result.tools.length > 0 && (
                <p className="mt-4 text-sm text-muted">
                  {t("tools")}: {result.tools.join(", ")}
                </p>
              )}
            </div>

            <div className="border-t-4 border-accent pt-5">
              <p className="font-semibold text-accent">{t("auto")}</p>
              <ol className="mt-3 flex flex-col gap-5">
                {result.steps.map((s, i) => (
                  <li key={i} className="grid grid-cols-[2rem_1fr] gap-2">
                    <span className="text-xl font-semibold text-accent">{i + 1}</span>
                    <span>
                      <span className="block text-xl font-semibold leading-snug text-ink">{s.title}</span>
                      <span className="mt-1 block leading-relaxed text-muted">{s.detail}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <p className="mt-6 text-4xl font-semibold tracking-tight text-ink">
                {t("hours_week", { h: fmt(result.hours_after, locale) })}
              </p>
            </div>
          </div>

          {saved > 0 && result.fit !== "poor" && (
            <div className="mt-10">
              <p className="text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
                <span className="bg-lichen box-decoration-clone px-1">{t("saved_year", { h: fmt(saved, locale) })}</span>
              </p>
              <p className="mt-3 text-muted">
                {t("saved_value", { eur: fmt(saved * RATE, locale) })} {t("assumption")}: {result.assumption}
              </p>
              <p className="mt-2 text-muted">
                {t(`size_${result.size}`)} {t("price_note")}
              </p>
            </div>
          )}

          {result.note && <p className="mt-6 max-w-2xl leading-relaxed text-ink">{result.note}</p>}

          <div className="mt-10 border-l-4 border-ink pl-5">
            <p className="text-sm font-semibold text-muted">{t("question")}</p>
            <p className="mt-1 text-xl leading-snug text-ink">{result.question}</p>
          </div>

          <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={book}
              className="rounded-md bg-accent px-7 py-4 text-lg font-semibold text-white transition-colors hover:bg-ink"
            >
              {t("book")}
            </button>
            {emailState === "idle" && (
              <button
                type="button"
                onClick={() => setEmailState("open")}
                className="px-2 py-3 text-lg font-semibold text-ink underline decoration-2 underline-offset-4 hover:text-accent"
              >
                {t("email_cta")}
              </button>
            )}
            <button type="button" onClick={reset} className="px-2 py-3 text-muted underline underline-offset-4 hover:text-ink sm:ml-auto">
              {t("again")}
            </button>
          </div>

          {(emailState === "open" || emailState === "sending") && (
            <form onSubmit={sendEmail} className="mt-5 flex max-w-lg gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("email_placeholder")}
                aria-label={t("email_placeholder")}
                className="min-w-0 flex-1 rounded-md border border-border bg-surface px-4 py-3 text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={emailState === "sending"}
                className="rounded-md bg-ink px-5 py-3 font-semibold text-white disabled:opacity-60"
              >
                {t("email_send")}
              </button>
            </form>
          )}
          {emailState === "sent" && <p className="mt-5 text-lg text-success">{t("email_sent")}</p>}
        </div>
      )}
    </div>
  );
}

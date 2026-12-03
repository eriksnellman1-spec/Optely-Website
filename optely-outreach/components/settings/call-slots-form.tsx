"use client";

import { useState, useTransition } from "react";
import { Plus, Save, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveCallSlots } from "@/lib/actions/call-slots";
import {
  type CallSlotConfig,
  WEEKDAYS,
  WEEKDAY_LABEL,
  type Weekday,
  slotsForDate,
  toMinutes,
  weekdayOf,
} from "@/lib/call-slots";
import { formatDate } from "@/lib/format";

const selectCls = "h-8 rounded-md border border-input bg-surface px-2 text-sm";
const timeCls = "h-8 w-[6.5rem] font-mono tabular-nums";

const calls = (start: string, end: string, mpc: number) => Math.max(Math.floor((toMinutes(end) - toMinutes(start)) / mpc), 0);
const nice = (date: string) => `${WEEKDAY_LABEL[weekdayOf(date)].slice(0, 3)} ${formatDate(date + "T12:00:00Z")}`;

/** Ringtider på Inställningar: veckoschema, enstaka tider och strykningar. */
export function CallSlotsForm({ initial, today }: { initial: CallSlotConfig; today: string }) {
  const [cfg, setCfg] = useState(initial);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(cfg) !== JSON.stringify(initial);

  const [wDay, setWDay] = useState<Weekday>("monday");
  const [wStart, setWStart] = useState("09:00");
  const [wEnd, setWEnd] = useState("11:00");
  const [eDate, setEDate] = useState(today);
  const [eStart, setEStart] = useState("13:00");
  const [eEnd, setEEnd] = useState("14:00");

  // Kommande 14 dagar med ringtider, för att kunna stryka en tid ur veckoschemat.
  const upcoming = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(today + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() + i);
    return d.toISOString().slice(0, 10);
  }).flatMap((date) => {
    const weekly = cfg.weekly.filter((s) => s.day === weekdayOf(date));
    return weekly.map((s) => ({ date, ...s, skipped: cfg.skip.some((k) => k.date === date && k.start === s.start) }));
  });

  const save = () =>
    start(async () => {
      const r = await saveCallSlots(cfg);
      if (!r.ok) toast.error(r.error);
      else toast.success("Ringtiderna är sparade");
    });

  return (
    <div className="space-y-5">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        Minuter per samtal
        <Input
          type="number"
          min={1}
          max={120}
          value={cfg.minutesPerCall}
          onChange={(e) => setCfg({ ...cfg, minutesPerCall: Number(e.target.value) || 1 })}
          className="h-8 w-20 font-mono tabular-nums"
        />
        <span className="text-xs text-subtle">En timme = {Math.floor(60 / Math.max(cfg.minutesPerCall, 1))} samtal</span>
      </label>

      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground">Veckoschema</h3>
        {cfg.weekly.length === 0 ? (
          <p className="text-sm text-subtle">Inga återkommande ringtider än. Lägg till en nedan.</p>
        ) : (
          <ul className="divide-y divide-border rounded-md border border-border">
            {cfg.weekly.map((s, i) => (
              <li key={`${s.day}-${s.start}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-20">{WEEKDAY_LABEL[s.day]}</span>
                <span className="font-mono tabular-nums">
                  {s.start}–{s.end}
                </span>
                <span className="text-xs text-subtle">{calls(s.start, s.end, cfg.minutesPerCall)} samtal</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  aria-label="Ta bort ringtiden"
                  onClick={() => setCfg({ ...cfg, weekly: cfg.weekly.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Veckodag" value={wDay} onChange={(e) => setWDay(e.target.value as Weekday)} className={selectCls}>
            {WEEKDAYS.map((d) => (
              <option key={d} value={d}>
                {WEEKDAY_LABEL[d]}
              </option>
            ))}
          </select>
          <Input aria-label="Från" type="time" value={wStart} onChange={(e) => setWStart(e.target.value)} className={timeCls} />
          <span className="text-subtle">–</span>
          <Input aria-label="Till" type="time" value={wEnd} onChange={(e) => setWEnd(e.target.value)} className={timeCls} />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!wStart || !wEnd || wStart >= wEnd}
            onClick={() => setCfg({ ...cfg, weekly: [...cfg.weekly, { day: wDay, start: wStart, end: wEnd }] })}
          >
            <Plus /> Lägg till
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground">Enstaka tider</h3>
        {cfg.extra.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border">
            {cfg.extra.map((s, i) => (
              <li key={`${s.date}-${s.start}`} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className="w-28">{nice(s.date)}</span>
                <span className="font-mono tabular-nums">
                  {s.start}–{s.end}
                </span>
                <span className="text-xs text-subtle">{calls(s.start, s.end, cfg.minutesPerCall)} samtal</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  aria-label="Ta bort den enstaka tiden"
                  onClick={() => setCfg({ ...cfg, extra: cfg.extra.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Input aria-label="Datum" type="date" min={today} value={eDate} onChange={(e) => setEDate(e.target.value)} className="h-8 w-40" />
          <Input aria-label="Från" type="time" value={eStart} onChange={(e) => setEStart(e.target.value)} className={timeCls} />
          <span className="text-subtle">–</span>
          <Input aria-label="Till" type="time" value={eEnd} onChange={(e) => setEEnd(e.target.value)} className={timeCls} />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={!eDate || !eStart || !eEnd || eStart >= eEnd}
            onClick={() => setCfg({ ...cfg, extra: [...cfg.extra, { date: eDate, start: eStart, end: eEnd }] })}
          >
            <Plus /> Lägg till
          </Button>
        </div>
      </div>

      {upcoming.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-medium text-muted-foreground">Stryk en tid de kommande två veckorna</h3>
          <ul className="divide-y divide-border rounded-md border border-border">
            {upcoming.map((s) => (
              <li key={`${s.date}-${s.start}`} className="flex items-center gap-3 px-3 py-1.5 text-sm">
                <span className={s.skipped ? "w-28 text-subtle line-through" : "w-28"}>{nice(s.date)}</span>
                <span className={s.skipped ? "font-mono text-subtle line-through tabular-nums" : "font-mono tabular-nums"}>
                  {s.start}–{s.end}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="ml-auto"
                  onClick={() =>
                    setCfg({
                      ...cfg,
                      skip: s.skipped
                        ? cfg.skip.filter((k) => !(k.date === s.date && k.start === s.start))
                        : [...cfg.skip, { date: s.date, start: s.start }],
                    })
                  }
                >
                  {s.skipped ? (
                    <>
                      <Undo2 /> Ångra
                    </>
                  ) : (
                    "Stryk"
                  )}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-subtle">
          I dag: {slotsForDate(cfg, today).map((s) => `${s.start}–${s.end}`).join(", ") || "ingen ringtid"}
        </span>
        <Button type="button" size="sm" disabled={!dirty || pending} onClick={save}>
          <Save /> {pending ? "Sparar…" : "Spara ringtider"}
        </Button>
      </div>
    </div>
  );
}

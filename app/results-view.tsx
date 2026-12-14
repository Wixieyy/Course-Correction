"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  type Classification,
  type QuarterSummary,
  type Session,
  facilitiesForRating,
  hours,
  RATING_NAMES,
  ratedHomeMinutes,
  recentQuarters,
  summarizeQuarter,
} from "@/lib/compliance";

type Props = {
  cid: number;
  now: number;
  rating: number;
  homeLabel: string;
  divisionLabel: string;
  hasSubdivision: boolean;
  sessions: Session[];
};

type Overrides = Record<string, Exclude<Classification, "unknown">>;

// ---- Per-CID overrides persisted in localStorage ----

const storageKey = (cid: number) => `course-correction:overrides:${cid}`;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener("storage", fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", fn);
  };
};

function useOverrides(cid: number): [Overrides, (key: string, value: Classification | null) => void] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(storageKey(cid)) ?? "{}",
    () => "{}",
  );
  const overrides = useMemo<Overrides>(() => {
    try {
      return JSON.parse(raw);
    } catch {
      return {};
    }
  }, [raw]);
  const set = (key: string, value: Classification | null) => {
    const next = { ...overrides };
    if (value === null || value === "unknown") delete next[key];
    else next[key] = value;
    localStorage.setItem(storageKey(cid), JSON.stringify(next));
    listeners.forEach((fn) => fn());
  };
  return [overrides, set];
}

// ---- View ----

export default function ResultsView({ cid, now, rating, homeLabel, divisionLabel, hasSubdivision, sessions }: Props) {
  const [overrides, setOverride] = useOverrides(cid);
  const clsOf = (s: Session) => overrides[s.key] ?? s.auto;

  const quarters = recentQuarters(now, 4);
  const summaries = quarters.map((q) => summarizeQuarter(sessions, q, clsOf));
  const [selected, setSelected] = useState(0);
  const current = summaries[selected];
  const autoOf = useMemo(() => new Map(sessions.map((s) => [s.key, s.auto])), [sessions]);

  const daysLeft = Math.ceil((quarters[0].end - now) / 86_400_000);
  const rated = ratedHomeMinutes(sessions, rating, clsOf);
  const ratedFacilities = facilitiesForRating(rating);

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <Fact label="CID" value={String(cid)} mono />
        <Fact label="Rating" value={RATING_NAMES[rating] ?? String(rating)} />
        <Fact label="Home allocation" value={homeLabel} />
        {!hasSubdivision && <Fact label="Note" value="No subdivision: checked at division level" />}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {summaries.map((s, i) => (
          <button
            key={s.quarter.label}
            onClick={() => setSelected(i)}
            className={`rounded-lg border p-3 text-left transition ${
              i === selected
                ? "border-zinc-900 dark:border-zinc-100"
                : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
            }`}
          >
            <div className="text-sm font-medium">
              {s.quarter.label}
              {i === 0 && <span className="ml-1 text-xs font-normal text-zinc-500">(current)</span>}
            </div>
            <StatusBadge status={s.status} />
            <div className="mt-2 font-mono text-xs text-zinc-500">
              {hours(s.home)}h home · {hours(s.away + s.unknown)}h other
            </div>
          </button>
        ))}
      </div>

      <QuarterDetail summary={current} isCurrent={selected === 0} daysLeft={daysLeft} />

      <div>
        <h2 className="mb-1 text-lg font-semibold">Where you controlled in {current.quarter.label}</h2>
        <p className="mb-3 text-sm text-zinc-500">
          Wrong or unknown? Set it yourself. Your choice is saved in this browser only.
        </p>
        {current.byArea.length === 0 ? (
          <p className="text-sm text-zinc-500">No controlling sessions this quarter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="py-2 pr-3">Position</th>
                  <th className="py-2 pr-3">Area</th>
                  <th className="py-2 pr-3 text-right">Hours</th>
                  <th className="py-2">Counts as</th>
                </tr>
              </thead>
              <tbody>
                {current.byArea.map((a) => (
                  <tr key={`${a.key}|${a.cls}`} className="border-t border-zinc-200 dark:border-zinc-800">
                    <td className="py-2 pr-3 font-mono">{a.key}</td>
                    <td className="py-2 pr-3">{a.label}</td>
                    <td className="py-2 pr-3 text-right font-mono">{hours(a.minutes)}</td>
                    <td className="py-2">
                      <ClassPicker
                        value={a.cls}
                        overridden={a.key in overrides}
                        auto={autoOf.get(a.key) ?? "unknown"}
                        onChange={(v) => setOverride(a.key, v)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <h2 className="font-semibold">Visiting eligibility (TVCP §6.1)</h2>
        {rating < 3 ? (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Visiting normally needs an S3 rating or higher. Some divisions let S2s visit within the division (§6.1(c)).
          </p>
        ) : (
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            §6.1(b) needs 50 hours on {ratedFacilities.join("/")} positions in {hasSubdivision ? "your home subdivision" : divisionLabel}.
            You have <b className="font-mono">{hours(rated.home)}h</b>
            {rated.unknown > 0 && <> (plus {hours(rated.unknown)}h unclassified)</>}:{" "}
            {rated.home >= 3000 ? (
              <span className="font-medium text-emerald-700 dark:text-emerald-400">requirement met.</span>
            ) : (
              <span className="font-medium text-amber-700 dark:text-amber-400">
                {hours(3000 - rated.home)}h still needed.
              </span>
            )}{" "}
            You must also be “current” at home (§6.1) and meet any local requirements.
          </p>
        )}
      </div>
    </section>
  );
}

function QuarterDetail({ summary: s, isCurrent, daysLeft }: { summary: QuarterSummary; isCurrent: boolean; daysLeft: number }) {
  const total = s.home + s.away + s.unknown;
  const pct = (m: number) => (total ? (m / total) * 100 : 0);

  let message: string;
  if (s.status === "no-activity") message = "No controlling in this quarter.";
  else if (s.status === "compliant")
    message = isCurrent
      ? `On track. You can control ${hours(s.awayHeadroom)}h more outside your home allocation this quarter (${daysLeft} days left) and stay compliant.`
      : "At least half of your controlling was in your home allocation.";
  else if (s.status === "non-compliant")
    message = isCurrent
      ? `You need ${hours(s.homeNeeded)}h more home controlling before the quarter ends (${daysLeft} days left).`
      : "Less than half of your controlling was in your home allocation.";
  else
    message = `The result depends on ${hours(s.unknown)}h of sessions we couldn’t classify. Set them in the table below.`;

  return (
    <div className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">{s.quarter.label}</h2>
        <StatusBadge status={s.status} large />
      </div>
      <p className="mt-2 text-sm text-zinc-700 dark:text-zinc-300">{message}</p>

      {total > 0 && (
        <>
          <div className="relative mt-4 flex h-4 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
            <div className="bg-emerald-600" style={{ width: `${pct(s.home)}%` }} />
            <div className="bg-zinc-400 dark:bg-zinc-500" style={{ width: `${pct(s.unknown)}%` }} />
            <div className="bg-amber-500" style={{ width: `${pct(s.away)}%` }} />
            <div className="absolute inset-y-0 left-1/2 w-0.5 bg-zinc-900 dark:bg-zinc-100" title="50% threshold" />
          </div>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <Legend color="bg-emerald-600" label="Home" value={s.home} />
            <Legend color="bg-amber-500" label="Visiting / other" value={s.away} />
            {s.unknown > 0 && <Legend color="bg-zinc-400" label="Unclassified" value={s.unknown} />}
            <span className="text-zinc-500">
              Home share: <b className="font-mono">{Math.round(pct(s.home))}%</b>
              {s.unknown > 0 && <> (up to {Math.round(pct(s.home + s.unknown))}%)</>}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

const STATUS = {
  compliant: { text: "Compliant", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" },
  "non-compliant": { text: "Not compliant", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  undetermined: { text: "Check needed", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  "no-activity": { text: "No activity", cls: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400" },
};

function StatusBadge({ status, large }: { status: QuarterSummary["status"]; large?: boolean }) {
  const s = STATUS[status];
  return (
    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 font-medium ${large ? "text-sm" : "text-xs"} ${s.cls}`}>
      {s.text}
    </span>
  );
}

function ClassPicker({
  value,
  auto,
  overridden,
  onChange,
}: {
  value: Classification;
  auto: Classification;
  overridden: boolean;
  onChange: (v: Classification | null) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value === auto ? null : (e.target.value as Classification))}
        className={`rounded border bg-transparent px-1.5 py-0.5 text-sm ${
          value === "home"
            ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
            : value === "away"
              ? "border-amber-500 text-amber-700 dark:text-amber-400"
              : "border-zinc-400 text-zinc-500"
        }`}
      >
        <option value="home">Home</option>
        <option value="away">Visiting / other</option>
        {auto === "unknown" && <option value="unknown">Unclassified</option>}
      </select>
      {overridden && (
        <button onClick={() => onChange(null)} className="text-xs text-zinc-500 underline">
          reset
        </button>
      )}
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-sm ${color}`} />
      {label}: <b className="font-mono">{hours(value)}h</b>
    </span>
  );
}

function Fact({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
      <div className={mono ? "font-mono" : ""}>{value}</div>
    </div>
  );
}

// Pure TVCP compliance maths, shared by server and client.

import type { Area, Facility } from "./areas";

export type Classification = "home" | "away" | "unknown";

export type Session = {
  callsign: string;
  start: number; // epoch ms
  end: number; // epoch ms (now, if still connected)
  key: string;
  facility: Facility;
  area: Area | null;
  areaLabel: string;
  matched: string | null;
  auto: Classification;
};

export type MemberHome = { division: string; subdivision: string | null };

/** Facilities that are not "controlling" for TVCP purposes */
const NOT_CONTROLLING: Facility[] = ["OBS", "ATIS", "SUP"];
export const isControlling = (s: Pick<Session, "facility">) => !NOT_CONTROLLING.includes(s.facility);

export function classify(area: Area | null, home: MemberHome): Classification {
  if (!area) return "unknown";
  // Supercenters are visiting, except for division-level members whose division owns the whole supercenter
  if (area.supercenter) return !home.subdivision && area.division === home.division ? "home" : "away";
  if (area.division !== home.division) return "away";
  if (!home.subdivision) return "home";
  if (!area.subs?.length) return "unknown";
  return area.subs.includes(home.subdivision) ? "home" : "away";
}

// ---- Quarters (calendar quarters, UTC) ----

export type Quarter = { year: number; q: number; start: number; end: number; label: string };

export function quarterAt(ms: number): Quarter {
  const dt = new Date(ms);
  const year = dt.getUTCFullYear();
  const q = Math.floor(dt.getUTCMonth() / 3) + 1;
  return makeQuarter(year, q);
}

function makeQuarter(year: number, q: number): Quarter {
  return {
    year,
    q,
    start: Date.UTC(year, (q - 1) * 3, 1),
    end: Date.UTC(year, q * 3, 1),
    label: `Q${q} ${year}`,
  };
}

/** The quarter containing `now` and the `count - 1` before it, newest first */
export function recentQuarters(now: number, count: number): Quarter[] {
  const cur = quarterAt(now);
  const out: Quarter[] = [];
  for (let i = 0; i < count; i++) {
    const idx = cur.year * 4 + (cur.q - 1) - i;
    out.push(makeQuarter(Math.floor(idx / 4), (idx % 4) + 1));
  }
  return out;
}

const overlapMin = (s: Session, from: number, to: number) =>
  Math.max(0, Math.min(s.end, to) - Math.max(s.start, from)) / 60000;

// ---- 6.4: at least half of controlling in the Home Allocation each quarter ----

export type AreaTotal = { label: string; key: string; cls: Classification; minutes: number };

export type QuarterSummary = {
  quarter: Quarter;
  home: number; // minutes
  away: number;
  unknown: number;
  byArea: AreaTotal[];
  status: "compliant" | "non-compliant" | "undetermined" | "no-activity";
  /** Visiting minutes still available this quarter (worst case for unknowns) */
  awayHeadroom: number;
  /** Home minutes needed to become compliant (worst case for unknowns) */
  homeNeeded: number;
};

export function summarizeQuarter(
  sessions: Session[],
  quarter: Quarter,
  clsOf: (s: Session) => Classification,
): QuarterSummary {
  let home = 0, away = 0, unknown = 0;
  const areas = new Map<string, AreaTotal>();

  for (const s of sessions) {
    if (!isControlling(s)) continue;
    const m = overlapMin(s, quarter.start, quarter.end);
    if (m <= 0) continue;
    const cls = clsOf(s);
    if (cls === "home") home += m;
    else if (cls === "away") away += m;
    else unknown += m;
    const id = `${s.key}|${cls}`;
    const t = areas.get(id) ?? { label: s.areaLabel, key: s.key, cls, minutes: 0 };
    t.minutes += m;
    areas.set(id, t);
  }

  // "At least half" => home >= away. Unknowns count against you in the worst case.
  let status: QuarterSummary["status"];
  if (home + away + unknown === 0) status = "no-activity";
  else if (home >= away + unknown) status = "compliant";
  else if (home + unknown < away) status = "non-compliant";
  else status = "undetermined";

  return {
    quarter,
    home,
    away,
    unknown,
    byArea: [...areas.values()].sort((a, b) => b.minutes - a.minutes),
    status,
    awayHeadroom: Math.max(0, home - away - unknown),
    homeNeeded: Math.max(0, away + unknown - home),
  };
}

// ---- 6.1(b): 50 hours on positions requiring current rating, in Home Allocation ----

export const RATING_NAMES: Record<number, string> = {
  [-1]: "Inactive", 0: "Suspended", 1: "OBS", 2: "S1", 3: "S2", 4: "S3", 5: "C1",
  6: "C2", 7: "C3", 8: "I1", 9: "I2", 10: "I3", 11: "SUP", 12: "ADM",
};

/** Facilities requiring a given controller rating (instructor/admin -> enroute) */
export function facilitiesForRating(rating: number): Facility[] {
  if (rating <= 1) return [];
  if (rating === 2) return ["DEL", "GND", "RMP"];
  if (rating === 3) return ["TWR"];
  if (rating === 4) return ["APP", "DEP"];
  return ["CTR", "FSS"];
}

export function ratedHomeMinutes(
  sessions: Session[],
  rating: number,
  clsOf: (s: Session) => Classification,
): { home: number; unknown: number } {
  const fac = facilitiesForRating(rating);
  let home = 0, unknown = 0;
  for (const s of sessions) {
    if (!fac.includes(s.facility)) continue;
    const cls = clsOf(s);
    const m = (s.end - s.start) / 60000;
    if (cls === "home") home += m;
    else if (cls === "unknown") unknown += m;
  }
  return { home, unknown };
}

export const hours = (minutes: number) => (minutes / 60).toFixed(1);

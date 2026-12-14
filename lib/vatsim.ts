// Server-side data access: VATSIM Core API v2 + VATSpy data.

import { cacheLife } from "next/cache";
import { parseVatspy, type VatspyIndex } from "./vatspy";

const API = "https://api.vatsim.net";
const VATSPY_URL = "https://raw.githubusercontent.com/vatsimnetwork/vatspy-data-project/master/VATSpy.dat";
const HEADERS = { "User-Agent": "CourseCorrection/0.1 (TVCP hours checker)", Accept: "application/json" };

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

export type Member = {
  id: number;
  rating: number;
  region_id: string;
  division_id: string;
  subdivision_id: string | null;
};

export type RawAtcSession = {
  callsign: string;
  start: string;
  end: string | null;
  rating: number;
};

export type Result<T> = { ok: true; data: T } | { ok: false; error: "not-found" | "rate-limited" | "upstream" };

function failure(status: number): Result<never> {
  if (status === 404) return { ok: false, error: "not-found" };
  if (status === 429) return { ok: false, error: "rate-limited" };
  return { ok: false, error: "upstream" };
}

export async function getMember(cid: number): Promise<Result<Member>> {
  "use cache";
  const res = await fetch(`${API}/v2/members/${cid}`, { headers: HEADERS });
  // Failures (rate limits, outages) get the shortest lifetime so they are retried soon.
  if (!res.ok) {
    cacheLife("seconds");
    return failure(res.status);
  }
  cacheLife("hours");
  const m = await res.json();
  return {
    ok: true,
    data: {
      id: m.id,
      rating: m.rating,
      region_id: m.region_id,
      division_id: m.division_id,
      subdivision_id: m.subdivision_id || null,
    },
  };
}

/** Full ATC connection history for a member, newest first. */
export async function getAtcSessions(cid: number): Promise<Result<RawAtcSession[]>> {
  "use cache";
  const out: RawAtcSession[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetch(`${API}/v2/members/${cid}/atc?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`, {
      headers: HEADERS,
    });
    if (!res.ok) {
      cacheLife("seconds");
      return failure(res.status);
    }
    const body: { items: { connection_id: RawAtcSession & Record<string, unknown> }[]; count: number } =
      await res.json();
    for (const { connection_id: c } of body.items) {
      out.push({ callsign: c.callsign, start: c.start, end: c.end, rating: c.rating });
    }
    if (body.items.length < PAGE_SIZE || out.length >= body.count) break;
  }
  cacheLife("minutes");
  return { ok: true, data: out };
}

/** Subdivision and division display names */
export async function getOrgNames(): Promise<{ divisions: Record<string, string>; subdivisions: Record<string, string> }> {
  "use cache";
  const [divs, subs] = await Promise.all([
    fetch(`${API}/api/divisions/`, { headers: HEADERS }).then((r) => (r.ok ? r.json() : null)),
    fetch(`${API}/api/subdivisions/`, { headers: HEADERS }).then((r) => (r.ok ? r.json() : null)),
  ]);
  if (divs && subs) cacheLife("days");
  else cacheLife("seconds");
  return {
    divisions: Object.fromEntries(((divs ?? []) as { id: string; name: string }[]).map((x) => [x.id, x.name])),
    subdivisions: Object.fromEntries(((subs ?? []) as { code: string; fullname: string }[]).map((x) => [x.code, x.fullname])),
  };
}

export async function getVatspyIndex(): Promise<VatspyIndex> {
  "use cache";
  const res = await fetch(VATSPY_URL);
  if (!res.ok) {
    cacheLife("seconds");
    return { airports: {}, lids: {}, firs: {}, uirs: {} };
  }
  cacheLife("days");
  return parseVatspy(await res.text());
}

// In-memory rate limiting for CID lookups.
//
// What costs VATSIM API calls is looking up a *new* CID (repeat lookups are
// served from cache), so the per-visitor limit counts distinct CIDs per IP in a
// sliding window. A per-instance cap on new lookups protects the server's own
// standing with the VATSIM API, which rate-limits by IP.
//
// State lives in memory, so each server instance counts separately: this stops
// a script hammering the site, but it is not an exact global limit.

export const WINDOW_MS = 60_000;
export const PER_IP_LIMIT = 10; // distinct CIDs per IP per window
export const GLOBAL_LIMIT = 60; // distinct CIDs per instance per window
const MAX_TRACKED_IPS = 10_000;

export type Decision = { ok: true } | { ok: false; reason: "ip" | "global"; retryAfterSec: number };

export class CidRateLimiter {
  /** IP -> (CID -> time of first lookup in the current window) */
  private byIp = new Map<string, Map<string, number>>();
  /** CID -> time of first lookup on this instance in the current window */
  private global = new Map<string, number>();

  private perIp: number;
  private globalLimit: number;
  private windowMs: number;

  constructor(perIp = PER_IP_LIMIT, globalLimit = GLOBAL_LIMIT, windowMs = WINDOW_MS) {
    this.perIp = perIp;
    this.globalLimit = globalLimit;
    this.windowMs = windowMs;
  }

  check(ip: string, cid: string, now: number): Decision {
    const cutoff = now - this.windowMs;
    for (const [c, t] of this.global) {
      if (t > cutoff) break; // insertion order = time order
      this.global.delete(c);
    }

    const seen = this.byIp.get(ip) ?? new Map<string, number>();
    for (const [c, t] of seen) if (t <= cutoff) seen.delete(c);

    // Re-checking a CID already looked up in this window is free.
    if (seen.has(cid)) return { ok: true };

    if (seen.size >= this.perIp) {
      const oldest = Math.min(...seen.values());
      return { ok: false, reason: "ip", retryAfterSec: Math.ceil((oldest + this.windowMs - now) / 1000) };
    }
    // A CID someone else already looked up is served from cache: no global cost.
    if (!this.global.has(cid) && this.global.size >= this.globalLimit) {
      const oldest: number = this.global.values().next().value ?? now;
      return { ok: false, reason: "global", retryAfterSec: Math.ceil((oldest + this.windowMs - now) / 1000) };
    }

    seen.set(cid, now);
    if (!this.global.has(cid)) this.global.set(cid, now);
    this.byIp.delete(ip); // re-insert so Map order tracks recency
    this.byIp.set(ip, seen);
    if (this.byIp.size > MAX_TRACKED_IPS) {
      const oldestIp = this.byIp.keys().next().value;
      if (oldestIp !== undefined) this.byIp.delete(oldestIp);
    }
    return { ok: true };
  }
}

/** Header the proxy sets on every page request; read by the results component. */
export const RATE_LIMIT_HEADER = "x-course-correction-rate-limit";

export function encodeDecision(d: Decision): string {
  return d.ok ? "ok" : `${d.reason}:${d.retryAfterSec}`;
}

export function decodeDecision(value: string | null): Decision {
  if (!value || value === "ok") return { ok: true };
  const [reason, sec] = value.split(":");
  return { ok: false, reason: reason === "global" ? "global" : "ip", retryAfterSec: Math.max(1, Number(sec) || 60) };
}

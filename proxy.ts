import { NextResponse, type NextRequest } from "next/server";
import { CidRateLimiter, encodeDecision, RATE_LIMIT_HEADER } from "@/lib/rate-limit";

const limiter = new CidRateLimiter();

function clientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export function proxy(request: NextRequest) {
  const cid = request.nextUrl.searchParams.get("cid")?.trim() ?? "";
  const decision = /^\d{6,8}$/.test(cid) ? limiter.check(clientIp(request), cid, Date.now()) : { ok: true as const };

  const headers = new Headers(request.headers);
  headers.set(RATE_LIMIT_HEADER, encodeDecision(decision));
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: "/",
};

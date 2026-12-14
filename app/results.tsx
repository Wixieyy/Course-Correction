import { io } from "next/cache";
import { headers } from "next/headers";
import { decodeDecision, RATE_LIMIT_HEADER } from "@/lib/rate-limit";
import { resolveCallsign } from "@/lib/areas";
import { classify, type Session } from "@/lib/compliance";
import { getAtcSessions, getMember, getOrgNames, getVatspyIndex } from "@/lib/vatsim";
import ResultsView from "./results-view";

const ERRORS = {
  "not-found": "No VATSIM member found with that CID.",
  "rate-limited": "The VATSIM API is rate-limiting requests. Try again in a minute.",
  upstream: "The VATSIM API returned an error. Try again later.",
};

export default async function Results({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const raw = (await searchParams).cid;
  const cidText = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (!cidText) return null;
  if (!/^\d{6,8}$/.test(cidText)) return <ErrorBox>A CID is 6 to 8 digits.</ErrorBox>;
  const cid = Number(cidText);

  const limit = decodeDecision((await headers()).get(RATE_LIMIT_HEADER));
  if (!limit.ok) {
    return (
      <ErrorBox>
        {limit.reason === "ip"
          ? `You've checked a lot of CIDs in the last minute. Try again in ${limit.retryAfterSec} seconds.`
          : `Course Correction is busy right now. Try again in ${limit.retryAfterSec} seconds.`}
      </ErrorBox>
    );
  }

  const [member, history, names, vatspy] = await Promise.all([
    getMember(cid),
    getAtcSessions(cid),
    getOrgNames(),
    getVatspyIndex(),
  ]);
  if (!member.ok) return <ErrorBox>{ERRORS[member.error]}</ErrorBox>;
  if (!history.ok) return <ErrorBox>{ERRORS[history.error]}</ErrorBox>;

  const now = await requestTime();

  const home = { division: member.data.division_id, subdivision: member.data.subdivision_id };
  const label = (div: string, sub?: string) =>
    sub ? `${names.subdivisions[sub] ?? sub} (${sub})` : `${names.divisions[div] ?? div}`;

  const sessions: Session[] = history.data.map((s) => {
    const r = resolveCallsign(s.callsign, vatspy);
    const areaLabel = !r.area
      ? "Unknown area"
      : r.area.supercenter
        ? `Supercenter ${r.area.supercenter}${r.area.division ? ` (${label(r.area.division)})` : " (multiple divisions)"}`
        : r.area.subs?.length
        ? r.area.subs.map((sub) => label(r.area!.division, sub)).join(" / ")
        : `${label(r.area.division)}${home.subdivision && r.area.division === home.division ? " (subdivision unknown)" : ""}`;
    return {
      callsign: s.callsign,
      start: Date.parse(s.start),
      end: s.end ? Date.parse(s.end) : now,
      key: r.key,
      facility: r.facility,
      area: r.area,
      areaLabel,
      matched: r.matched,
      auto: classify(r.area, home),
    };
  });

  return (
    <ResultsView
      cid={cid}
      now={now}
      rating={member.data.rating}
      homeLabel={home.subdivision ? label(home.division, home.subdivision) : label(home.division)}
      divisionLabel={label(home.division)}
      hasSubdivision={!!home.subdivision}
      sessions={sessions}
    />
  );
}

/** Current time, read at request time (never baked into the static shell). */
async function requestTime() {
  await io();
  return Date.now();
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
      {children}
    </p>
  );
}

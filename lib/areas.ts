// Maps airports / FIRs to VATSIM divisions and subdivisions.
//
// VATSIM does not publish which subdivision owns which callsign, so this is a
// hand-maintained table keyed on ICAO country prefixes, with FIR-level
// overrides for countries split across several subdivisions (US ARTCCs,
// Canadian FIRs, Caribbean FIRs). Where coverage is uncertain the entry lists
// several candidate subdivisions or is left out, so the session shows as
// "unknown" instead of being guessed. Users can correct any classification.

import type { VatspyIndex } from "./vatspy";

export type Area = {
  division: string;
  /** Candidate subdivisions; empty/undefined = subdivision unknown */
  subs?: string[];
  /**
   * Supercenter (UIR) spanning several FIRs. Never a subdivision's home position;
   * `division` is set only when every FIR it covers is in the same division.
   */
  supercenter?: string;
};

type PrefixEntry = Area & {
  /** Country is split between subdivisions: resolve via the airport's FIR */
  viaFir?: boolean;
};

const d = (division: string, ...subs: string[]): PrefixEntry => ({ division, subs });
const viaFir = (division: string): PrefixEntry => ({ division, viaFir: true });

function many(prefixes: string, entry: PrefixEntry): Record<string, PrefixEntry> {
  return Object.fromEntries(prefixes.split(" ").map((p) => [p, entry]));
}

/** Two-letter ICAO prefix -> area */
const PREFIX: Record<string, PrefixEntry> = {
  // ---- Americas ----
  ...many("KA KB KC KD KE KF KG KH KI KJ KK KL KM KN KO KP KQ KR KS KT KU KV KW KX KY KZ", viaFir("USA")),
  ...many("PA PC PF PG PH PJ PL PM PO PP PT PW TX", viaFir("USA")),
  ...many("CJ CK CL CN CP CS CW CY CZ", viaFir("CAN")),
  MM: d("MCO"),
  ...many("MG MH MN MR MS MP MZ", d("CAM")),
  // Caribbean (VATCAR)
  TJ: d("CAR", "SJU"),
  TI: d("CAR", "SJU"),
  TU: d("CAR", "SJU"),
  MK: d("CAR", "KIN"),
  MU: d("CAR", "HAV"),
  MT: d("CAR", "PAP"),
  CT: d("CAR", "PAP"),
  MD: d("CAR", "SDO"),
  MY: d("CAR", "NAS"),
  MB: d("CAR", "NAS"),
  // Dutch Caribbean is all Curaçao, including TNCM/TNCE/TNCS in the San Juan FIR
  TN: d("CAR", "CUR"),
  ...many("TQ TA TK TR TB TD TF TG TL TV TT MW", viaFir("CAR")),
  // South America
  ...many("SB SD SI SJ SS SW", d("BRZ")),
  SA: d("SAM", "ARG"),
  BA: d("SAM", "ARG"),
  SL: d("SAM", "BOL"),
  SC: d("SAM", "CHI"),
  SK: d("SAM", "COL"),
  SE: d("SAM", "ECU"),
  ...many("SO SY SM", d("SAM", "GUY")),
  SG: d("SAM", "PAR"),
  SP: d("SAM", "PER"),
  SU: d("SAM", "URU"),
  SV: d("SAM", "VEN"),

  // ---- Europe ----
  EG: d("GBR"),
  LX: d("GBR"),
  LL: d("IL"),
  ...many("LQ LY LW BK LD LJ LA", d("EUD", "ADRIA")),
  LO: d("EUD", "AUST"),
  EB: d("EUD", "BLUX"),
  EL: d("EUD", "BLUX"),
  LB: d("EUD", "BULG"),
  LC: d("EUD", "CYPR"),
  LK: d("EUD", "CZCH"),
  EE: d("EUD", "ESTN"),
  EF: d("EUD", "SCA", "FINL"),
  LF: d("EUD", "FRA"),
  UG: d("EUD", "GEO"),
  ED: d("EUD", "GER"),
  ET: d("EUD", "GER"),
  LG: d("EUD", "GRE"),
  LH: d("EUD", "HUN"),
  BI: d("EUD", "SCA", "ICL"),
  BG: d("EUD", "SCA", "ICL"),
  EI: d("EUD", "IRL"),
  LI: d("EUD", "ITA"),
  EV: d("EUD", "LATVIA"),
  EY: d("EUD", "LITH"),
  LM: d("EUD", "MALT"),
  LU: d("EUD", "MLDV"),
  EH: d("EUD", "NETH"),
  EP: d("EUD", "POL"),
  LP: d("EUD", "POR"),
  LR: d("EUD", "ROM"),
  ...many("EK EN ES", d("EUD", "SCA")),
  LZ: d("EUD", "SLO"),
  ...many("LE GC GE", d("EUD", "SPN")),
  LS: d("EUD", "SUI"),
  LT: d("EUD", "TURK"),
  UK: d("EUD", "UKRA"),
  ...many("UE UH UI UL UN UO UR US UU UW XE XH XI XK XL XM XN XO XR XS XU XW Z2", d("RUS")),

  // ---- Middle East & North Africa ----
  HE: d("MENA", "EGYPT"),
  OI: d("MENA", "IRN"),
  OE: d("MENA", "SAU", "ARB"),
  OY: d("MENA", "YEM"),
  ...many("OB OM OO OT", d("MENA", "ARB", "KHLJ")),
  OK: d("MENA", "KWT", "KWIQ"),
  OR: d("MENA", "KWIQ"),
  OJ: d("MENA", "JOR", "LEV"),
  OL: d("MENA", "LEB", "LEV"),
  OS: d("MENA", "SYR", "LEV"),
  DA: d("MENA", "DZA", "MAG"),
  DT: d("MENA", "MAG"),
  HL: d("MENA", "LBY", "MAG"),
  GM: d("MENA", "MAR", "MAG"),

  // ---- Sub-Saharan Africa (no subdivisions) ----
  ...many(
    "FA FB FC FD FE FG FI FJ FK FL FM FN FO FP FQ FS FT FV FW FX FY FZ DB DF DG DI DN DR DX GA GB GF GG GL GO GQ GU GV HB HK HR HT HU",
    d("SSA"),
  ),

  // ---- Asia Pacific ----
  ...many("YA YB YC YD YE YF YG YH YI YJ YK YL YM YN YO YP YQ YR YS YT YU YV YW YX YY YZ", d("PAC")),
  NT: d("PAC", "PYF"),
  NZ: d("NZ"),
  RJ: d("JPN"),
  RO: d("JPN"),
  RK: d("KOR"),
  RC: d("ROC"),
  ...many("ZB ZG ZH ZJ ZL ZP ZS ZU ZW ZY", d("PRC")),
  VH: d("SEA", "HK"),
  ...many("WA WI", d("SEA", "IDN")),
  VY: d("SEA", "MYR"),
  ...many("WB WM", d("SEA", "MYS")),
  RP: d("SEA", "PHL"),
  WS: d("SEA", "SING"),
  VT: d("SEA", "THA"),
  ...many("VV VD VL XV", d("SEA", "VCL")),
  OA: d("WA", "AFG"),
  VG: d("WA", "BGD"),
  VQ: d("WA", "BHU"),
  ...many("VA VE VI VO", d("WA", "IND")),
  VN: d("WA", "NPL"),
  OP: d("WA", "PAK"),
  VR: d("WA", "MDV", "SRM"),
  VC: d("WA", "SLA", "SRM"),
};

/** FIR base code -> area (overrides the prefix table) */
const FIR: Record<string, Area> = {
  // US ARTCCs
  ...Object.fromEntries(
    "ZAB ZAU ZBW ZDC ZDV ZFW ZHU ZID ZJX ZKC ZLA ZLC ZMA ZME ZMP ZNY ZOA ZOB ZSE ZTL"
      .split(" ")
      .map((z) => [`K${z}`, d("USA", z)]),
  ),
  KZAK: d("USA", "ZOA"),
  KZA1: d("USA", "ZOA"),
  PHZH: d("USA", "PCF"),
  PGZU: d("USA", "PCF"),
  PAZA: d("USA", "ZAN"),
  // Canada
  CZEG: d("CAN", "ZEG"),
  CZQM: d("CAN", "ZQM"),
  CZQX: d("CAN", "ZQM"),
  CZUL: d("CAN", "ZUL"),
  CZZV: d("CAN", "ZUL"),
  CZVR: d("CAN", "ZVR"),
  CZWG: d("CAN", "ZWG"),
  CZYZ: d("CAN", "ZYZ"),
  CZQO: d("CAN"),
  // Caribbean
  TJZS: d("CAR", "SJU"),
  TTZP: d("CAR", "PIA"),
  TTZO: d("CAR", "PIA"),
  TNCF: d("CAR", "CUR"),
  MKJK: d("CAR", "KIN"),
  MUFH: d("CAR", "HAV"),
  MTEG: d("CAR", "PAP"),
  MDCS: d("CAR", "SDO"),
  // Non-ICAO codes used by VATSpy
  ADR: d("EUD", "ADRIA"),
  BAIRES: d("SAM", "ARG"),
  GYA: d("SAM", "GUY"),
  TEH: d("MENA", "IRN"),
  UKR: d("EUD", "UKRA"),
  EGGX: d("GBR"),
  XVCL: d("SEA", "VCL"),
};

/** Airport ICAO -> area, for airports whose subdivision differs from their country/FIR */
const AIRPORT: Record<string, Area> = {
  // Anguilla, St Martin, St Barthélemy: San Juan FIR, but run by Curaçao
  TQPF: d("CAR", "CUR"),
  TFFG: d("CAR", "CUR"),
  TFFJ: d("CAR", "CUR"),
};

/** Major US TRACON callsign prefixes -> ARTCC (not in VATSpy) */
const US_TRACONS: Record<string, string> = {
  N90: "ZNY", A90: "ZBW", K90: "ZBW", Y90: "ZBW", PCT: "ZDC", A80: "ZTL",
  C90: "ZAU", D10: "ZFW", I90: "ZHU", SCT: "ZLA", L30: "ZLA", NCT: "ZOA",
  P50: "ZAB", U90: "ZAB", S56: "ZLC", D01: "ZDV", M98: "ZMP", S46: "ZSE",
  P80: "ZSE", F11: "ZJX", P31: "ZJX", T75: "ZKC", D21: "ZOB", M03: "ZME",
  A11: "ZAN", HCF: "PCF",
};

export const FACILITIES = ["DEL", "GND", "RMP", "TWR", "APP", "DEP", "CTR", "FSS", "ATIS", "OBS", "SUP", "FMP", "RDO", "TMU"] as const;
export type Facility = (typeof FACILITIES)[number] | "OTHER";

export type Resolution = {
  /** Key the user can override by (airport / FIR / prefix that matched) */
  key: string;
  facility: Facility;
  area: Area | null;
  /** What we matched on, for display */
  matched: string | null;
};

function areaForFir(fir: string): Area | null {
  if (FIR[fir]) return FIR[fir];
  const p = PREFIX[fir.slice(0, 2)];
  return p ? { division: p.division, subs: p.viaFir ? undefined : p.subs } : null;
}

function areaForUir(id: string, firs: string[]): Area {
  const divisions = new Set(firs.map((f) => areaForFir(f)?.division));
  const [only] = divisions;
  return { division: divisions.size === 1 && only ? only : "", supercenter: id };
}

function areaForAirport(icao: string, idx: VatspyIndex): Area | null {
  if (AIRPORT[icao]) return AIRPORT[icao];
  const p = PREFIX[icao.slice(0, 2)];
  if (p && !p.viaFir) return p;
  const fir = idx.airports[icao];
  return (fir && areaForFir(fir)) || (p ? { division: p.division } : null);
}

export function resolveCallsign(callsign: string, idx: VatspyIndex): Resolution {
  const parts = callsign.toUpperCase().split("_").filter(Boolean);
  const last = parts.at(-1) ?? "";
  const facility: Facility = (FACILITIES as readonly string[]).includes(last) ? (last as Facility) : "OTHER";
  const head = facility === "OTHER" ? parts : parts.slice(0, -1);
  const first = head[0] ?? callsign;
  const enroute = facility === "CTR" || facility === "FSS";

  // Multi-token FIR / supercenter prefixes, longest first (e.g. EDGG_N, ADR_E, GULF_E)
  for (let n = head.length; n >= 2; n--) {
    const prefix = head.slice(0, n).join("_");
    const fir = idx.firs[prefix];
    if (fir) return { key: prefix, facility, area: areaForFir(fir), matched: `FIR ${fir}` };
    if (enroute && idx.uirs[prefix])
      return { key: prefix, facility, area: areaForUir(prefix, idx.uirs[prefix]), matched: `supercenter ${prefix}` };
  }

  const tryFir = (): Resolution | null => {
    const fir = idx.firs[first];
    if (fir) return { key: first, facility, area: areaForFir(fir), matched: `FIR ${fir}` };
    const uir = idx.uirs[first];
    if (enroute && uir) return { key: first, facility, area: areaForUir(first, uir), matched: `supercenter ${first}` };
    return null;
  };
  const tryAirport = (): Resolution | null => {
    if (first.length === 4 && idx.airports[first] !== undefined)
      return { key: first, facility, area: areaForAirport(first, idx), matched: first };
    // 3-letter codes are US LIDs / IATA codes: airports and TRACONs, never centers
    if (first.length === 3 && !enroute) {
      const tracon = US_TRACONS[first];
      if (tracon) return { key: first, facility, area: d("USA", tracon), matched: `TRACON ${first}` };
      const icao = idx.lids[first];
      if (icao) return { key: first, facility, area: areaForAirport(icao, idx), matched: icao };
    }
    return null;
  };

  const hit = enroute ? (tryFir() ?? tryAirport()) : (tryAirport() ?? tryFir());
  if (hit) return hit;

  // Unknown airport/FIR: fall back on the ICAO prefix alone
  if (first.length === 4) {
    const p = PREFIX[first.slice(0, 2)];
    if (p) return { key: first, facility, area: { division: p.division, subs: p.viaFir ? undefined : p.subs }, matched: `prefix ${first.slice(0, 2)}` };
  }
  return { key: first, facility, area: null, matched: null };
}

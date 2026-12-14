// Parses VATSpy.dat (https://github.com/vatsimnetwork/vatspy-data-project)
// into lookup tables for resolving ATC callsigns to an airport or FIR.

export type VatspyIndex = {
  /** Airport ICAO -> FIR ICAO (base code, e.g. "KZNY") */
  airports: Record<string, string>;
  /** FAA LID / IATA code -> airport ICAO (US airports preferred on collision) */
  lids: Record<string, string>;
  /** FIR ICAO or callsign prefix (e.g. "NY", "EDGG_N") -> FIR base code */
  firs: Record<string, string>;
  /** UIR ("supercenter") callsign prefix, e.g. "CARI" -> member FIR base codes */
  uirs: Record<string, string[]>;
};

const firBase = (code: string) => code.split("-")[0];

export function parseVatspy(text: string): VatspyIndex {
  const airports: Record<string, string> = {};
  const lids: Record<string, string> = {};
  const firs: Record<string, string> = {};
  const uirs: Record<string, string[]> = {};
  let section = "";

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith(";")) continue;
    if (line.startsWith("[")) {
      section = line;
      continue;
    }
    const f = line.split("|");

    if (section === "[Airports]") {
      const [icao, , , , lid, fir] = f;
      if (!icao) continue;
      airports[icao] = firBase(fir ?? "");
      if (lid && lid.length === 3) {
        const existing = lids[lid];
        const isUs = /^[KP]/.test(icao);
        if (!existing || (isUs && !/^[KP]/.test(existing))) lids[lid] = icao;
      }
    } else if (section === "[FIRs]") {
      const [icao, , prefix] = f;
      if (!icao) continue;
      const base = firBase(icao);
      firs[icao] ??= base;
      firs[base] ??= base;
      if (prefix) firs[prefix] ??= base;
    } else if (section === "[UIRs]") {
      const [id, , list] = f;
      if (!id) continue;
      const members = [...new Set((list ?? "").split(",").filter(Boolean).map(firBase))];
      uirs[id] = members;
      uirs[id.replace(/-/g, "_")] = members;
    }
  }
  return { airports, lids, firs, uirs };
}

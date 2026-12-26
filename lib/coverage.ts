// The coverage-check engine: parses a pasted weekly staff grid and coverage
// slots, splits each day into clock minutes and reports double bookings, break
// conflicts, uncovered minutes, staff-minutes and one-absent-aide simulation.
// Pure arithmetic, no DOM: the page runs it in the browser and the sample
// below the tool is computed with this same function at build time.

export type Day = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";

export const DAYS: Day[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export type ShiftRow = {
  line: number;
  day: Day;
  start: number;
  end: number;
  alias: string;
  duty: string;
  room: string;
  isBreak: boolean;
};

export type SlotRow = {
  line: number;
  day: Day;
  start: number;
  end: number;
  slot: string;
};

export type RailBlock = { kind: "cover" | "gap" | "break" | "idle"; minutes: number };
export type DayRail = {
  day: Day;
  start: number;
  end: number;
  required: number;
  uncovered: number;
  blocks: RailBlock[];
};

export type Substitution = { alias: string; day: Day; start: number; end: number; slot: string };
export type AbsenceResult = {
  day: Day;
  alias: string;
  substitutes: Substitution[];
  stillUncovered: { day: Day; start: number; end: number; minutes: number; slot: string }[];
  uncoveredMinutes: number;
  planLines: string[];
  overflow: boolean;
};

export type CheckResult = {
  doubleBookings: { alias: string; day: Day; start: number; end: number; minutes: number }[];
  breakConflicts: { alias: string; day: Day; start: number; end: number; minutes: number }[];
  uncovered: { day: Day; start: number; end: number; minutes: number }[];
  uncoveredMinutes: number;
  staffMinutes: { alias: string; minutes: number }[];
  errors: string[];
  rails: DayRail[];
  absence: AbsenceResult | null;
  doubleCount: number;
  breakCount: number;
  totalMinutes: number;
};

const DAY_ALIASES: Record<string, Day> = {
  mon: "Mon", monday: "Mon",
  tue: "Tue", tues: "Tue", tuesday: "Tue",
  wed: "Wed", weds: "Wed", wednesday: "Wed",
  thu: "Thu", thur: "Thu", thurs: "Thu", thursday: "Thu",
  fri: "Fri", friday: "Fri",
  sat: "Sat", saturday: "Sat",
  sun: "Sun", sunday: "Sun",
};

export function parseDay(raw: string): Day | null {
  return DAY_ALIASES[raw.trim().toLowerCase()] ?? null;
}

export function parseTime(raw: string): number | null {
  const s = raw.trim().toLowerCase().replace(/\./g, "").replace(/\s+/g, " ");
  if (!s) return null;
  const m = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a|p)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  if (min > 59) return null;
  const ap = m[3];
  if (ap === "pm" || ap === "p") {
    if (h > 12) return null;
    if (h < 12) h += 12;
  } else if (ap === "am" || ap === "a") {
    if (h > 12) return null;
    if (h === 12) h = 0;
  }
  if (h > 24) return null;
  if (h === 24 && min > 0) return null;
  return h * 60 + min;
}

export function fmtTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

function splitLine(line: string, delimiter: string): string[] {
  if (delimiter === "\t") return line.split("\t").map((c) => c.trim());
  if (delimiter === " ") return line.trim().split(/\s+/).map((c) => c.trim());
  // CSV with optional double-quoted cells ("a, b").
  const cells: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i += 1; } else { quoted = false; }
      } else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { cells.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

function detectDelimiter(lines: string[]): string {
  if (lines.some((l) => l.includes("\t"))) return "\t";
  if (lines.some((l) => l.includes(","))) return ",";
  return " ";
}

type GridField = "day" | "start" | "end" | "alias" | "duty" | "room";

const GRID_HEADERS: Record<string, GridField> = {
  day: "day", days: "day", weekday: "day",
  start: "start", from: "start", begins: "start", begin: "start",
  end: "end", to: "end", until: "end", finish: "end",
  alias: "alias", staff: "alias", para: "alias", aide: "alias", initials: "alias", name: "alias", who: "alias",
  duty: "duty", activity: "duty", task: "duty", assignment: "duty", role: "duty",
  room: "room", place: "room", location: "room", where: "room",
};

const SLOT_HEADERS: Record<string, "day" | "start" | "end" | "slot"> = {
  day: "day", days: "day", weekday: "day",
  start: "start", from: "start", begin: "start", begins: "start",
  end: "end", to: "end", until: "end",
  slot: "slot", coverage: "slot", requirement: "slot", label: "slot", station: "slot", duty: "slot", need: "slot",
};

type Table = { rows: { line: number; cells: string[] }[]; header: string[] | null; delimiter: string };

function readTable(text: string): Table {
  const raw = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  const numbered = raw.map((value, i) => ({ line: i + 1, value })).filter((r) => r.value.trim() !== "");
  const delimiter = detectDelimiter(numbered.map((r) => r.value));
  const rows = numbered.map((r) => ({ line: r.line, cells: splitLine(r.value, delimiter) }));
  let header: string[] | null = null;
  if (rows.length) {
    const first = rows[0].cells.map((c) => c.trim().toLowerCase());
    const known = first.filter((c) => c in GRID_HEADERS || c in SLOT_HEADERS).length;
    if (known >= Math.min(3, first.length)) header = first;
  }
  return { rows, header, delimiter };
}

function gridColumns(header: string[] | null): Record<GridField, number> {
  const cols: Record<GridField, number> = { day: 0, start: 1, end: 2, alias: 3, duty: 4, room: 5 };
  if (!header) return cols;
  const found: Partial<Record<GridField, number>> = {};
  header.forEach((h, i) => {
    const f = GRID_HEADERS[h.trim().toLowerCase()];
    if (f && found[f] === undefined) found[f] = i;
  });
  for (const key of Object.keys(cols) as GridField[]) if (found[key] !== undefined) cols[key] = found[key]!;
  return cols;
}

function slotColumns(header: string[] | null): { day: number; start: number; end: number; slot: number } {
  const cols = { day: 0, start: 1, end: 2, slot: 3 };
  if (!header) return cols;
  const found: Partial<Record<"day" | "start" | "end" | "slot", number>> = {};
  header.forEach((h, i) => {
    const f = SLOT_HEADERS[h.trim().toLowerCase()];
    if (f && found[f] === undefined) found[f] = i;
  });
  for (const key of Object.keys(cols) as ("day" | "start" | "end" | "slot")[]) if (found[key] !== undefined) cols[key] = found[key]!;
  return cols;
}

function parseGrid(text: string, errors: string[]): ShiftRow[] {
  const table = readTable(text);
  const cols = gridColumns(table.header);
  const body = table.header ? table.rows.slice(1) : table.rows;
  const out: ShiftRow[] = [];
  for (const row of body) {
    const cell = (i: number) => (row.cells[i] ?? "").trim();
    const dayRaw = cell(cols.day);
    const startRaw = cell(cols.start);
    const endRaw = cell(cols.end);
    const alias = cell(cols.alias);
    const day = parseDay(dayRaw);
    const start = parseTime(startRaw);
    const end = parseTime(endRaw);
    if (!day || start === null || end === null || !alias || end <= start) {
      errors.push(`Line ${row.line}: could not read the row "${row.cells.join(" ").trim()}"`);
      continue;
    }
    const duty = cell(cols.duty);
    out.push({
      line: row.line,
      day,
      start,
      end,
      alias,
      duty,
      room: cell(cols.room),
      isBreak: /break|lunch/i.test(duty),
    });
  }
  return out;
}

function parseSlots(text: string, errors: string[]): SlotRow[] {
  const table = readTable(text);
  const cols = slotColumns(table.header);
  const body = table.header ? table.rows.slice(1) : table.rows;
  const out: SlotRow[] = [];
  for (const row of body) {
    const cell = (i: number) => (row.cells[i] ?? "").trim();
    const day = parseDay(cell(cols.day));
    const start = parseTime(cell(cols.start));
    const end = parseTime(cell(cols.end));
    if (!day || start === null || end === null || end <= start) {
      errors.push(`Line ${row.line} of coverage slots: could not read the row "${row.cells.join(" ").trim()}"`);
      continue;
    }
    out.push({ line: row.line, day, start, end, slot: cell(cols.slot) || "Coverage" });
  }
  return out;
}

type MinuteState = { nonBreak: number; breaks: number; duty: string; room: string };

function minuteMaps(rows: ShiftRow[], day: Day) {
  const byAlias = new Map<string, Map<number, MinuteState>>();
  for (const row of rows) {
    if (row.day !== day) continue;
    let map = byAlias.get(row.alias);
    if (!map) { map = new Map(); byAlias.set(row.alias, map); }
    for (let m = row.start; m < row.end; m += 1) {
      const st = map.get(m) ?? { nonBreak: 0, breaks: 0, duty: "", room: "" };
      if (row.isBreak) st.breaks += 1;
      else { st.nonBreak += 1; if (!st.duty) { st.duty = row.duty; st.room = row.room; } }
      map.set(m, st);
    }
  }
  return byAlias;
}

function intervalsFromMinutes(minutes: number[]): { start: number; end: number }[] {
  const sorted = [...minutes].sort((a, b) => a - b);
  const out: { start: number; end: number }[] = [];
  for (const m of sorted) {
    const last = out[out.length - 1];
    if (last && m === last.end) last.end = m + 1;
    else if (last && m < last.end) continue;
    else out.push({ start: m, end: m + 1 });
  }
  return out;
}

function requirementMinutes(slots: SlotRow[], day: Day): Set<number> {
  const set = new Set<number>();
  for (const s of slots) if (s.day === day) for (let m = s.start; m < s.end; m += 1) set.add(m);
  return set;
}

function slotAt(slots: SlotRow[], day: Day, minute: number): SlotRow | null {
  return slots.find((s) => s.day === day && minute >= s.start && minute < s.end) ?? null;
}

type DayCheck = {
  day: Day;
  covered: Set<number>;
  uncovered: Set<number>;
  breakMinutes: Set<number>;
  hasData: boolean;
  min: number;
  max: number;
  required: number;
};

function checkDay(rows: ShiftRow[], slots: SlotRow[], day: Day): DayCheck {
  const req = requirementMinutes(slots, day);
  const maps = minuteMaps(rows, day);
  const uncovered = new Set<number>();
  const covered = new Set<number>();
  const breakMinutes = new Set<number>();
  let min = Infinity;
  let max = -Infinity;
  for (const row of rows) if (row.day === day) { min = Math.min(min, row.start); max = Math.max(max, row.end); }
  for (const s of slots) if (s.day === day) { min = Math.min(min, s.start); max = Math.max(max, s.end); }
  if (min === Infinity) return { day, covered, uncovered, breakMinutes, hasData: false, min: 0, max: 0, required: 0 };
  for (let m = min; m < max; m += 1) {
    let valid = 0;
    for (const map of maps.values()) {
      const st = map.get(m);
      if (!st) continue;
      if (st.breaks > 0 && st.nonBreak > 0) breakMinutes.add(m);
      if (st.nonBreak === 1 && st.breaks === 0) valid += 1;
    }
    if (req.has(m)) {
      if (valid > 0) covered.add(m);
      else uncovered.add(m);
    }
  }
  return { day, covered, uncovered, breakMinutes, hasData: true, min, max, required: req.size };
}

function buildRails(days: { day: Day; check: DayCheck }[]): DayRail[] {
  const rails: DayRail[] = [];
  for (const { day, check } of days) {
    if (!check.hasData || check.max <= check.min) continue;
    const blocks: RailBlock[] = [];
    const push = (kind: RailBlock["kind"], minutes: number) => {
      const last = blocks[blocks.length - 1];
      if (last && last.kind === kind) last.minutes += minutes;
      else blocks.push({ kind, minutes });
    };
    for (let m = check.min; m < check.max; m += 1) {
      if (check.uncovered.has(m)) push("gap", 1);
      else if (check.breakMinutes.has(m)) push("break", 1);
      else if (check.covered.has(m)) push("cover", 1);
      else push("idle", 1);
    }
    rails.push({ day, start: check.min, end: check.max, required: check.required, uncovered: check.uncovered.size, blocks });
  }
  return rails;
}

export type AbsenceInput = { day: string; alias: string };

export function runCoverageCheck(
  gridText: string,
  coverageText: string,
  absence?: AbsenceInput | null,
): CheckResult {
  const errors: string[] = [];
  const rows = parseGrid(gridText, errors);
  const slots = parseSlots(coverageText, errors);

  const doubleBookings: CheckResult["doubleBookings"] = [];
  const breakConflicts: CheckResult["breakConflicts"] = [];
  const uncovered: CheckResult["uncovered"] = [];
  const staffMap = new Map<string, Set<number>>();

  const daysPresent = new Set<Day>();
  for (const r of rows) daysPresent.add(r.day);
  for (const s of slots) daysPresent.add(s.day);

  const checks: { day: Day; check: DayCheck }[] = [];
  let totalMinutes = 0;

  for (const day of DAYS) {
    if (!daysPresent.has(day)) continue;
    const check = checkDay(rows, slots, day);
    checks.push({ day, check });
    totalMinutes += check.required;

    const req = requirementMinutes(slots, day);
    const maps = minuteMaps(rows, day);
    for (const [alias, map] of maps) {
      const doubleMinutes: number[] = [];
      const breakMin: number[] = [];
      for (const [m, st] of map) {
        if (st.nonBreak >= 2) doubleMinutes.push(m);
        if (st.breaks >= 1 && st.nonBreak >= 1 && req.has(m)) breakMin.push(m);
        if (st.nonBreak >= 1) {
          let set = staffMap.get(alias);
          if (!set) { set = new Set(); staffMap.set(alias, set); }
          set.add(m);
        }
      }
      for (const iv of intervalsFromMinutes(doubleMinutes)) {
        doubleBookings.push({ alias, day, start: iv.start, end: iv.end, minutes: iv.end - iv.start });
      }
      for (const iv of intervalsFromMinutes(breakMin)) {
        breakConflicts.push({ alias, day, start: iv.start, end: iv.end, minutes: iv.end - iv.start });
      }
    }
    for (const iv of intervalsFromMinutes([...check.uncovered])) {
      uncovered.push({ day, start: iv.start, end: iv.end, minutes: iv.end - iv.start });
    }
  }

  doubleBookings.sort((a, b) => (a.day === b.day ? a.start - b.start : DAYS.indexOf(a.day) - DAYS.indexOf(b.day)));
  breakConflicts.sort((a, b) => (a.day === b.day ? a.start - b.start : DAYS.indexOf(a.day) - DAYS.indexOf(b.day)));
  uncovered.sort((a, b) => (a.day === b.day ? a.start - b.start : DAYS.indexOf(a.day) - DAYS.indexOf(b.day)));

  const staffMinutes = [...staffMap.entries()]
    .map(([alias, set]) => ({ alias, minutes: set.size }))
    .sort((a, b) => a.alias.localeCompare(b.alias, undefined, { numeric: true }));

  // One-absent-aide simulation: remove that alias's rows on that day, then offer
  // the aliases actually free for each uncovered interval.
  let absenceResult: AbsenceResult | null = null;
  const absentDay = absence?.day ? parseDay(absence.day) : null;
  const absentAlias = (absence?.alias ?? "").trim();
  if (absentDay && absentAlias) {
    const revisedRows = rows.filter((r) => !(r.day === absentDay && r.alias.toLowerCase() === absentAlias.toLowerCase()));
    const revisedCheck = checkDay(revisedRows, slots, absentDay);
    const maps = minuteMaps(revisedRows, absentDay);
    const aliases = [...new Set(rows.map((r) => r.alias))].filter((a) => a.toLowerCase() !== absentAlias.toLowerCase());
    const busy = new Map<string, Set<number>>();
    for (const a of aliases) {
      const set = new Set<number>();
      const map = maps.get(a);
      if (map) for (const m of map.keys()) set.add(m);
      busy.set(a, set);
    }
    const load = new Map<string, number>(staffMinutes.map((s) => [s.alias, s.minutes]));
    const substitutes: Substitution[] = [];
    const stillUncovered: AbsenceResult["stillUncovered"] = [];
    if (revisedCheck.hasData) {
      for (const iv of intervalsFromMinutes([...revisedCheck.uncovered])) {
        let chosen: string | null = null;
        let bestLoad = Infinity;
        for (const alias of aliases) {
          const set = busy.get(alias)!;
          let free = true;
          for (let m = iv.start; m < iv.end; m += 1) if (set.has(m)) { free = false; break; }
          if (!free) continue;
          const l = load.get(alias) ?? 0;
          if (l < bestLoad || (l === bestLoad && chosen !== null && alias.localeCompare(chosen, undefined, { numeric: true }) < 0)) {
            chosen = alias;
            bestLoad = l;
          }
        }
        const slotRow = slotAt(slots, absentDay, iv.start)?.slot ?? "Coverage";
        if (chosen) {
          const set = busy.get(chosen)!;
          for (let m = iv.start; m < iv.end; m += 1) set.add(m);
          load.set(chosen, (load.get(chosen) ?? 0) + (iv.end - iv.start));
          substitutes.push({ alias: chosen, day: absentDay, start: iv.start, end: iv.end, slot: slotRow });
        } else {
          stillUncovered.push({ day: absentDay, start: iv.start, end: iv.end, minutes: iv.end - iv.start, slot: slotRow });
        }
      }
    }
    const remaining = stillUncovered.reduce((sum, u) => sum + u.minutes, 0);
    const planLines = [
      ...substitutes.map((s) => `Substitute: ${s.alias}, ${s.day} ${fmtTime(s.start)}-${fmtTime(s.end)} (${s.slot})`),
      ...stillUncovered.map((u) => `Still uncovered: ${u.day} ${fmtTime(u.start)}-${fmtTime(u.end)}, ${u.minutes} min (${u.slot})`),
    ];
    absenceResult = {
      day: absentDay,
      alias: absentAlias,
      substitutes,
      stillUncovered,
      uncoveredMinutes: remaining,
      planLines,
      overflow: planLines.length > 20,
    };
  }

  const uncoveredMinutes = absenceResult
    ? absenceResult.uncoveredMinutes
    : uncovered.reduce((sum, u) => sum + u.minutes, 0);

  return {
    doubleBookings,
    breakConflicts,
    uncovered,
    uncoveredMinutes,
    staffMinutes,
    errors,
    rails: buildRails(checks),
    absence: absenceResult,
    doubleCount: doubleBookings.length,
    breakCount: breakConflicts.length,
    totalMinutes,
  };
}

// The demo grid: an anonymized week for three paras with one double booking,
// one break that eats a required slot and one short gap on Thursday.
export const DEMO_GRID = [
  "day\tstart\tend\talias\tduty\troom",
  "Mon\t8:00\t9:30\tP1\tReading\tRoom 4",
  "Mon\t8:30\t9:30\tP1\tHallway\tHall",
  "Mon\t8:00\t10:00\tP2\tMath\tRoom 7",
  "Mon\t9:30\t10:00\tP2\tBreak\tStaffroom",
  "Mon\t8:00\t10:00\tP3\tReading\tRoom 4",
  "Tue\t8:00\t9:20\tP1\tReading\tRoom 4",
  "Tue\t9:20\t10:30\tP1\tMath\tRoom 7",
  "Tue\t8:00\t10:30\tP2\tReading\tRoom 4",
  "Tue\t8:00\t10:00\tP3\tHallway\tHall",
  "Wed\t8:00\t10:00\tP1\tMath\tRoom 7",
  "Wed\t8:00\t10:00\tP2\tReading\tRoom 4",
  "Thu\t8:00\t9:00\tP1\tReading\tRoom 4",
  "Thu\t9:00\t10:00\tP2\tHallway\tHall",
  "Fri\t8:00\t10:00\tP1\tReading\tRoom 4",
  "Fri\t8:00\t10:00\tP3\tMath\tRoom 7",
].join("\n");

export const DEMO_COVERAGE = [
  "day\tstart\tend\tslot",
  "Mon\t8:00\t10:00\tReading station",
  "Mon\t8:00\t10:00\tMath station",
  "Tue\t8:00\t10:30\tReading station",
  "Tue\t8:00\t10:00\tHallway",
  "Wed\t8:00\t10:00\tReading station",
  "Wed\t8:00\t10:00\tMath station",
  "Thu\t8:00\t10:00\tReading station",
  "Fri\t8:00\t10:00\tReading station",
  "Fri\t8:00\t10:00\tMath station",
].join("\n");

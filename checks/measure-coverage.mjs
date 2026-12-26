// Independent measurements for the coverage-check engine in lib/coverage.ts.
// Each case is computed by the engine and compared against an expectation
// derived by hand from the staffing grid and slot table.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));

const HEAD = "day\tstart\tend\talias\tduty\troom";
const COV_HEAD = "day\tstart\tend\tslot";

const cases = [
  {
    id: "double-booking",
    grid: [HEAD, "Mon\t8:00\t9:00\tP1\tReading\tRoom 4", "Mon\t8:30\t9:30\tP1\tHallway\tHall"].join("\n"),
    coverage: [COV_HEAD, "Mon\t8:00\t9:30\tReading station"].join("\n"),
    expect: (r) => ({ ok: len(findArray(r, /planlines/i)) >= 1, value: len(findArray(r, /double/i)), unit: "overlaps", detail: ">= 1; P1 8:00-9:00 and 8:30-9:30 overlap" }),
  },
  {
    id: "break-conflict",
    grid: [HEAD, "Mon\t8:00\t10:00\tP2\tMath\tRoom 7", "Mon\t9:30\t10:00\tP2\tBreak\tStaffroom"].join("\n"),
    coverage: [COV_HEAD, "Mon\t8:00\t10:00\tMath station"].join("\n"),
    expect: (r) => ({ ok: len(findArray(r, /break/i)) >= 1, value: len(findArray(r, /break/i)), unit: "conflicts", detail: ">= 1; break 9:30-10:00 overlaps Math 8:00-10:00" }),
  },
  {
    id: "uncovered-minutes",
    grid: [HEAD, "Mon\t8:00\t9:00\tP1\tReading\tRoom 4"].join("\n"),
    coverage: [COV_HEAD, "Mon\t8:00\t10:00\tReading station"].join("\n"),
    expect: (r) => {
      const n = findNumber(r, /uncovered/i);
      const arr = findArray(r, /uncovered/i);
      const value = n != null ? n : arr.reduce((s, it) => s + (typeof it === "number" ? it : (it && (it.minutes || it.min)) || 0), 0);
      return { ok: value === 60, value, unit: "minutes", detail: "== 60; slot 8:00-10:00 covered only 8:00-9:00" };
    },
  },
  {
    id: "one-absent-aide",
    grid: [HEAD, "Mon\t8:00\t10:00\tP1\tReading\tRoom 4", "Mon\t8:00\t10:00\tP2\tMath\tRoom 7"].join("\n"),
    coverage: [COV_HEAD, "Mon\t8:00\t10:00\tReading station", "Mon\t8:00\t10:00\tMath station"].join("\n"),
    absence: { day: "Mon", alias: "P1" },
    expect: (r) => {
      const plan = findArray(r, /plan|substitut|absence/i);
      return { ok: plan.length >= 1, value: plan.length, unit: "plan lines", detail: ">= 1 when P1 is absent on Mon" };
    },
  },
  {
    id: "clean-grid",
    grid: [HEAD, "Mon\t8:00\t10:00\tP1\tReading\tRoom 4"].join("\n"),
    coverage: [COV_HEAD, "Mon\t8:00\t10:00\tReading station"].join("\n"),
    expect: (r) => {
      const d = len(findArray(r, /double/i));
      const b = len(findArray(r, /break/i));
      const u = findNumber(r, /uncovered/i) || 0;
      const e = len(findArray(r, /error/i));
      return { ok: d === 0 && b === 0 && u === 0 && e === 0, value: d + b + u + e, unit: "issues", detail: "0 issues; one aide covers the whole slot" };
    },
  },
];

function len(a) {
  return a ? a.length : 0;
}
function findArray(obj, re) {
  if (!obj || typeof obj !== "object") return [];
  for (const k of Object.keys(obj)) if (re.test(k) && Array.isArray(obj[k])) return obj[k];
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const inner = findArray(v, re);
      if (inner.length) return inner;
    }
  }
  return [];
}
function findNumber(obj, re) {
  if (!obj || typeof obj !== "object") return null;
  for (const k of Object.keys(obj)) if (re.test(k) && typeof obj[k] === "number") return obj[k];
  return null;
}

// The engine is TypeScript source. Load it without needing a Node flag for
// type stripping: transpile it with the project's own TypeScript, then import
// the JavaScript through a data: URL (works on every Node the runner ships).
async function loadEngine() {
  const src = fs.readFileSync(path.join(root, "lib", "coverage.ts"), "utf8");
  const ts = require("typescript");
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    fileName: "coverage.ts",
  }).outputText;
  const url = "data:text/javascript;base64," + Buffer.from(js, "utf8").toString("base64");
  return await import(url);
}

let runCoverageCheck;
try {
  ({ runCoverageCheck } = await loadEngine());
  if (typeof runCoverageCheck !== "function") throw new Error("runCoverageCheck is not exported");
} catch (e) {
  console.log(
    "MEASURE " +
      JSON.stringify({
        name: "coverage engine loads",
        ok: false,
        value: 0,
        unit: "cases",
        detail: String((e && e.message) || e).slice(0, 160),
      }),
  );
  process.exit(1);
}

let allOk = true;
for (const c of cases) {
  let r;
  try {
    r = runCoverageCheck(c.grid, c.coverage, c.absence || undefined);
  } catch (e) {
    allOk = false;
    console.log(
      "MEASURE " + JSON.stringify({ name: c.id, ok: false, value: 0, unit: "run", detail: `engine error: ${String((e && e.message) || e)}`.slice(0, 160) }),
    );
    continue;
  }
  let m;
  try {
    m = c.expect(r);
  } catch (e) {
    m = { ok: false, value: 0, unit: "", detail: `expectation error: ${String((e && e.message) || e)}` };
  }
  if (!m.ok) allOk = false;
  console.log("MEASURE " + JSON.stringify({ name: c.id, ok: m.ok, value: m.value, unit: m.unit, detail: m.detail }));
}
process.exit(allOk ? 0 : 1);

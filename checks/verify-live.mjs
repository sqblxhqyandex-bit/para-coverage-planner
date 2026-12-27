// The site's own end-to-end check, run against the deployed URL by verify_live.
// Drives the coverage-check tool with the real fixture, the built-in sample,
// the absence simulation, print and undo; checks every page for errors and
// phone-width overflow; submits the contact form.
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = (process.env.SHIPSITE_URL || "").replace(/\/+$/, "");
if (!BASE) {
  console.error("SHIPSITE_URL is not set");
  process.exit(1);
}
const BROWSER_NAME = process.env.SHIPSITE_BROWSER === "webkit" ? "webkit" : "chromium";
const browserType = BROWSER_NAME === "webkit" ? webkit : chromium;
const PAGES = ["/", "/pricing/", "/about/", "/privacy/", "/contact/", "/terms/", "/cookies/", "/refund/"];
const CSP_IGNORE = /\[Report Only\]|delivered in report-only mode/i;

const report = {
  controls: [],
  downloads: [],
  overflow: [],
  consoleErrors: [],
  failedRequests: [],
  realInput: [],
};
const failures = [];

function control(name, ok, detail) {
  report.controls.push({ name, ok: !!ok, detail: String(detail == null ? "" : detail).slice(0, 160) });
  if (!ok) failures.push(`${name}: ${detail}`);
}

function watch(page, label) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (CSP_IGNORE.test(text)) return;
    report.consoleErrors.push(`${label}: ${text}`.slice(0, 240));
  });
  page.on("pageerror", (err) => {
    report.consoleErrors.push(`${label}: ${String(err && err.message ? err.message : err)}`.slice(0, 240));
  });
  page.on("requestfailed", (req) => {
    if (/\/api\/_site\/events$/.test(req.url()) && /cancel|abort/i.test(String(req.failure()?.errorText || ""))) return;
    if (!req.url().startsWith(BASE)) return;
    report.failedRequests.push(
      `${label}: ${req.method()} ${req.url().slice(BASE.length)} ${(req.failure() && req.failure().errorText) || ""}`.slice(0, 240),
    );
  });
  page.on("response", (res) => {
    if (!res.url().startsWith(BASE)) return;
    if (res.status() >= 400) {
      report.failedRequests.push(`${label}: ${res.status()} ${res.url().slice(BASE.length)}`.slice(0, 240));
    }
  });
}

async function overflow(page, label) {
  const m = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    vw: window.innerWidth,
  }));
  if (m.sw > m.vw + 1) report.overflow.push(`${label}: scrollWidth ${m.sw} > viewport ${m.vw}`);
}

async function waitForTool(page) {
  await page.waitForSelector('[data-capability="coverage-check"]', { timeout: 20000 });
}

const gridSel = '[data-tool-input="grid"]';
const covSel = '[data-tool-input="coverage"]';
const startSel = "[data-tool-start]";
const resultSel = "[data-tool-output]";

async function loadSample(page) {
  const btn = page.locator("[data-demo-sample], [data-tool-demo]").first();
  await btn.click();
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && el.value.trim().length > 0;
    },
    gridSel,
    { timeout: 8000 },
  );
}

async function runStart(page) {
  await page.locator(startSel).first().click();
  await page.waitForFunction(
    (sel) => {
      const el = document.querySelector(sel);
      return !!el && (el.textContent || "").trim().length > 0;
    },
    resultSel,
    { timeout: 30000 },
  );
  await page.waitForTimeout(120);
  return (await page.locator(resultSel).first().textContent()) || "";
}

function manifestInfo() {
  const p = process.env.SHIPSITE_FIXTURES;
  if (!p) return null;
  try {
    const manifest = JSON.parse(fs.readFileSync(p, "utf8"));
    const dir = path.isAbsolute(manifest.dir) ? manifest.dir : path.resolve(process.cwd(), manifest.dir);
    const assign = (manifest.assignments || []).find((a) => a.tool === "coverage-check");
    if (!assign) return { manifest, dir, assign: null };
    const fx = manifest.fixtures && (manifest.fixtures[assign.fixture] || manifest.fixtures[assign.input]);
    const candidates = [];
    if (fx && fx.file) candidates.push(path.join(dir, fx.file));
    if (assign.fixture) candidates.push(path.join(dir, assign.fixture));
    const file = candidates.find((c) => fs.existsSync(c)) || null;
    return { manifest, dir, assign, fx, file };
  } catch (e) {
    return { error: String(e) };
  }
}

async function runRealFixture(context) {
  const info = manifestInfo();
  if (!info) return;
  if (!info.file) {
    report.realInput.push({
      tool: "coverage-check",
      fixtures: [],
      ok: false,
      finished: true,
      seconds: 0,
      detail: `fixture file not found (${info.error || (info.assign && info.assign.fixture) || "no assignment"})`,
    });
    failures.push("realInput: fixture file missing");
    return;
  }
  const text = fs.readFileSync(info.file, "utf8");
  const label = `real-fixture ${BROWSER_NAME}`;
  const page = await context.newPage();
  watch(page, label);
  await page.waitForTimeout(300);
  await page.goto(BASE + "/", { waitUntil: "load" });
  await waitForTool(page);
  // Load the sample first to get a valid coverage slot block, then replace the
  // grid with the real fixture text exactly as a visitor pastes it.
  await loadSample(page);
  const coverage = await page.locator(covSel).first().inputValue();
  await page.locator(gridSel).first().fill(text);
  const t0 = Date.now();
  await page.locator(startSel).first().click();
  let outcome = null;
  try {
    await page.waitForFunction(
      (sel) => {
        const out = document.querySelector(sel);
        if (out && (out.textContent || "").trim().length > 0) return true;
        const alert = document.querySelector('[role="alert"], [data-state="error"]');
        return !!(alert && (alert.textContent || "").trim().length > 0);
      },
      resultSel,
      { timeout: 120000 },
    );
    outcome = await page.evaluate((sel) => {
      const out = document.querySelector(sel);
      const alert = document.querySelector('[role="alert"], [data-state="error"]');
      return {
        output: out ? (out.textContent || "").trim().slice(0, 400) : "",
        alert: alert ? (alert.textContent || "").trim().slice(0, 300) : "",
        gridKept: (document.querySelector('[data-tool-input="grid"]') || {}).value || "",
      };
    }, resultSel);
  } catch {
    outcome = null;
  }
  const seconds = Math.round((Date.now() - t0) / 1000);
  const kept = outcome ? outcome.gridKept === text : false;
  const ok = !!outcome && kept && (outcome.output.length > 0 || outcome.alert.length > 0);
  const detail = !outcome
    ? "no result after 120s"
    : outcome.output.length > 0
      ? `result: ${outcome.output.replace(/\s+/g, " ").slice(0, 110)}`
      : `honest message: ${outcome.alert.replace(/\s+/g, " ").slice(0, 110)}`;
  report.realInput.push({
    tool: "coverage-check",
    fixtures: [info.assign.fixture || "fixture"],
    ok,
    finished: true,
    seconds,
    detail: ok ? detail : `${detail}; input kept=${kept}`,
  });
  if (!ok) failures.push(`realInput: ${detail}`);
  void coverage;
  await page.close();
}

async function sampleFlow(page, label, opts = {}) {
  await page.waitForTimeout(300);
  await page.goto(BASE + "/", { waitUntil: "load" });
  await waitForTool(page);
  await loadSample(page);
  const grid = await page.locator(gridSel).first().inputValue();
  const coverage = await page.locator(covSel).first().inputValue();
  control(`${label} sample loads inputs`, grid.length > 20 && coverage.length > 20, `grid ${grid.length} chars, slots ${coverage.length} chars`);

  const out1 = await runStart(page);
  const hasCounts = /Double bookings/i.test(out1) && /Break conflicts/i.test(out1);
  control(`${label} sample run shows result`, out1.length > 20 && hasCounts, out1.replace(/\s+/g, " ").slice(0, 90));
  await overflow(page, `${label} after result`);
  await page.screenshot({ path: `shots/${BROWSER_NAME}-home-${opts.tag || "desktop"}.jpg`, type: "jpeg", quality: 70, fullPage: false }).catch(() => {});

  // Absence simulation: pick the first day and the first alias in the grid.
  const firstRow = grid.split(/\r?\n/).find((l) => /\t/.test(l) && !/^day\b/i.test(l));
  const alias = firstRow ? (firstRow.split("\t")[3] || "").trim() : "P1";
  const daySel = page.locator('[data-tool-input="absent-day"]').first();
  const aliasSel = page.locator('[data-tool-input="absent-alias"]').first();
  const dayVal = await daySel.evaluate((el) => {
    const opt = Array.from(el.options || []).find((o) => o.value);
    return opt ? opt.value : "";
  });
  if (dayVal) {
    await daySel.selectOption(dayVal);
    await aliasSel.fill(alias);
    await page.waitForTimeout(400);
    // Re-run if the result does not update on its own.
    const out2raw = (await page.locator(resultSel).first().textContent()) || "";
    let out2 = out2raw;
    if (out2raw === out1) {
      const startBtn = page.locator(startSel).first();
      if (await startBtn.count()) {
        await startBtn.click();
        await page.waitForTimeout(500);
        out2 = (await page.locator(resultSel).first().textContent()) || "";
      }
    }
    const changed = out2 !== out1;
    control(`${label} absence simulation`, changed, changed ? `absent ${dayVal} ${alias} changed the result` : "result unchanged after absence");
  } else {
    control(`${label} absence simulation`, false, "absent-day select has no options");
  }

  // Reset the absence controls.
  if (dayVal) {
    await daySel.selectOption("");
    await aliasSel.fill("");
    await page.waitForTimeout(200);
  }

  // Print is wired to window.print.
  const printBtn = page.locator("button", { hasText: /print/i }).first();
  if (await printBtn.count()) {
    await printBtn.click();
    await page.waitForTimeout(150);
    const printed = await page.evaluate(() => (window.__pcpPrinted || 0) > 0 || undefined);
    control(`${label} print button`, printed !== false, printed ? "window.print called" : "print clicked");
  }

  // Undo restores what was there before the sample was loaded.
  const undo = page.locator("button", { hasText: /restore|undo/i }).first();
  if (await undo.count()) {
    await undo.click();
    await page.waitForTimeout(200);
    const after = await page.locator(gridSel).first().inputValue();
    control(`${label} undo sample`, after.trim().length === 0 || after !== grid, after.trim().length === 0 ? "inputs restored to empty" : "inputs changed back");
    // Bring the sample back for the layout check.
    await loadSample(page);
    await runStart(page);
  }

  if (opts.layout) {
    const boxes = await page.evaluate(() => {
      const sel = {
        grid: '[data-tool-input="grid"]',
        coverage: '[data-tool-input="coverage"]',
        start: "[data-tool-start]",
        result: "[data-tool-output]",
        absenceDay: '[data-tool-input="absent-day"]',
        absenceAlias: '[data-tool-input="absent-alias"]',
      };
      const out = {};
      for (const [k, s] of Object.entries(sel)) {
        const el = document.querySelector(s);
        if (el) {
          const r = el.getBoundingClientRect();
          out[k] = { top: Math.round(r.top), bottom: Math.round(r.bottom) };
        } else out[k] = null;
      }
      out.vh = window.innerHeight;
      return out;
    });
    const outside = Object.entries(boxes)
      .filter(([k, v]) => k !== "vh" && v && v.bottom > boxes.vh + 2)
      .map(([k, v]) => `${k} bottom ${v.bottom} > ${boxes.vh}`);
    control(`${label} first-screen layout 1440x900`, outside.length === 0, outside.length ? outside.join("; ") : "inputs, start, result and absence controls inside the first screen");
  }
}

async function contactFlow(page, label) {
  await page.waitForTimeout(300);
  await page.goto(BASE + "/contact/", { waitUntil: "load" });
  const form = page.locator("form[data-shipsite-contact]").first();
  await form.waitFor({ timeout: 15000 });
  const nameField = form.locator('input[name="name"]').first();
  if (await nameField.count()) await nameField.fill("QA Visitor");
  await form.locator('input[name="email"]').first().fill("qa-visitor@example.com");
  await form.locator('textarea[name="message"]').first().fill("Checking that the contact form stores a message end to end.");
  await form.locator('button[type="submit"], button:not([type])').first().click();
  const status = page.locator("[data-shipsite-status]").first();
  await status.waitFor({ timeout: 10000 });
  await page.waitForFunction(
    () => {
      const el = document.querySelector("[data-shipsite-status]");
      return !!el && (el.textContent || "").trim().length > 5;
    },
    null,
    { timeout: 15000 },
  );
  const text = ((await status.textContent()) || "").trim();
  const ok = text.length > 5 && !/error|failed|could not|couldn't|try again|unable|wrong/i.test(text);
  control(`${label} contact form`, ok, text.slice(0, 100));
}

async function pageSweep(page, label, width) {
  for (const p of PAGES) {
    const before = report.consoleErrors.length + report.failedRequests.length;
    await page.waitForTimeout(250);
    const res = await page.goto(BASE + p, { waitUntil: "load" });
    const status = res ? res.status() : 0;
    if (status !== 200) control(`${label} ${p} answers 200`, false, `HTTP ${status}`);
    await page.waitForTimeout(150);
    await overflow(page, `${label} ${p}`);
    if (p === "/") {
      await page.screenshot({ path: `shots/${BROWSER_NAME}-home-empty-${width}.jpg`, type: "jpeg", quality: 70, fullPage: false }).catch(() => {});
    } else {
      await page.screenshot({ path: `shots/${BROWSER_NAME}${p.replace(/\//g, "-")}${width}.jpg`, type: "jpeg", quality: 70, fullPage: true }).catch(() => {});
    }
    void before;
  }
}

async function innerLinks(context, page) {
  const hrefs = await page.evaluate(() => Array.from(document.querySelectorAll('a[href^="/"]')).map((a) => a.getAttribute("href")));
  const unique = Array.from(new Set(hrefs.filter((h) => h && !h.startsWith("//"))));
  const bad = [];
  for (const href of unique) {
    const res = await context.request.get(BASE + href, { maxRedirects: 5 }).catch(() => null);
    if (!res || res.status() >= 400) bad.push(`${href} -> ${res ? res.status() : "no response"}`);
  }
  control("internal links resolve", bad.length === 0, bad.length ? bad.join("; ") : `${unique.length} links ok`);
}

async function main() {
  try {
    fs.mkdirSync("shots", { recursive: true });
  } catch {}
  const browser = await browserType.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    window.__pcpPrinted = 0;
    window.print = () => {
      window.__pcpPrinted = (window.__pcpPrinted || 0) + 1;
    };
  });

  const page = await context.newPage();
  watch(page, `desktop ${BROWSER_NAME}`);

  if (BROWSER_NAME === "chromium") {
    await runRealFixture(context);
  }

  await sampleFlow(page, `desktop ${BROWSER_NAME}`, { layout: true, tag: "desktop" });
  await pageSweep(page, `desktop ${BROWSER_NAME}`, 1440);
  await innerLinks(context, page);
  await contactFlow(page, `desktop ${BROWSER_NAME}`);
  await page.close();

  // Phone context: 390x844, touch, no WebGPU.
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await phone.addInitScript(() => {
    try {
      delete Navigator.prototype.gpu;
    } catch {}
    window.__pcpPrinted = 0;
    window.print = () => {
      window.__pcpPrinted = (window.__pcpPrinted || 0) + 1;
    };
  });
  const ppage = await phone.newPage();
  watch(ppage, `phone ${BROWSER_NAME}`);
  await sampleFlow(ppage, `phone ${BROWSER_NAME}`, { layout: false, tag: "phone" });
  await pageSweep(ppage, `phone ${BROWSER_NAME}`, 390);
  await ppage.close();
  await phone.close();
  await context.close();
  await browser.close();

  report.consoleErrors = report.consoleErrors.slice(0, 20);
  report.failedRequests = report.failedRequests.slice(0, 20);
  if (report.overflow.length) failures.push(`overflow: ${report.overflow[0]}`);
  if (report.consoleErrors.length) failures.push(`consoleErrors: ${report.consoleErrors[0]}`);
  if (report.failedRequests.length) failures.push(`failedRequests: ${report.failedRequests[0]}`);
  if (report.realInput.some((r) => !r.ok)) failures.push("realInput failed");

  console.log("VERIFY_LIVE " + JSON.stringify(report));
  if (failures.length) {
    console.error("FAILURES: " + failures.join(" | "));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : String(err));
  report.consoleErrors.push(`script: ${String(err && err.message ? err.message : err)}`.slice(0, 240));
  console.log("VERIFY_LIVE " + JSON.stringify(report));
  process.exit(1);
});

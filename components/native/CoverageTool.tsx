"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEMO_COVERAGE,
  DEMO_GRID,
  fmtTime,
  runCoverageCheck,
  type AbsenceResult,
  type CheckResult,
  type DayRail,
} from "@/lib/coverage";
import { formatMessage, type UiStrings } from "@/lib/ui-strings";

type Phase = "idle" | "working" | "success" | "error";

type Absence = { day: string; alias: string };

const DAY_OPTIONS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function railText(rail: DayRail, t: UiStrings): string {
  if (rail.uncovered === 0) return formatMessage(t.railAllCovered, { required: rail.required });
  return formatMessage(t.railUncovered, { n: rail.uncovered });
}

function ResultView({ r, t }: { r: CheckResult; t: UiStrings }) {
  const abs = r.absence;
  return (
    <div className="pcp-result" data-tool-output="" data-state="success">
      <div className="pcp-result-head">
        <p className="pcp-result-big">{formatMessage(t.uncoveredLine, { n: r.uncoveredMinutes })}</p>
        <span className="pcp-result-big-label">{t.resultLabel}</span>
      </div>
      <ul className="pcp-result-counts">
        <li>{formatMessage(t.doubleLine, { n: r.doubleCount })}</li>
        <li>{formatMessage(t.breakLine, { n: r.breakCount })}</li>
      </ul>
      {r.errors.length > 0 ? (
        <>
          <h4 className="pcp-subhead">{t.errorsHeading}</h4>
          <ul className="pcp-result-errors">
            {r.errors.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </>
      ) : null}

      <h4 className="pcp-subhead">{t.doubleHeading}</h4>
      {r.doubleBookings.length === 0 ? (
        <p className="pcp-finding-clear">{t.noDoubles}</p>
      ) : (
        <ul className="pcp-findings">
          {r.doubleBookings.map((f, i) => (
            <li key={i}>
              <span className="ss-mark pcp-mark-gap" aria-hidden="true" />
              {formatMessage(t.findingDouble, {
                alias: f.alias,
                day: f.day,
                start: fmtTime(f.start),
                end: fmtTime(f.end),
                minutes: f.minutes,
              })}
            </li>
          ))}
        </ul>
      )}

      <h4 className="pcp-subhead">{t.breakHeading}</h4>
      {r.breakConflicts.length === 0 ? (
        <p className="pcp-finding-clear">{t.noBreaks}</p>
      ) : (
        <ul className="pcp-findings">
          {r.breakConflicts.map((f, i) => (
            <li key={i}>
              <span className="ss-mark pcp-mark-break" aria-hidden="true" />
              {formatMessage(t.findingBreak, {
                alias: f.alias,
                day: f.day,
                start: fmtTime(f.start),
                end: fmtTime(f.end),
                minutes: f.minutes,
              })}
            </li>
          ))}
        </ul>
      )}

      <h4 className="pcp-subhead">{t.uncoveredHeading}</h4>
      {r.uncovered.length === 0 ? (
        <p className="pcp-finding-clear">{t.noUncovered}</p>
      ) : (
        <ul className="pcp-findings">
          {r.uncovered.map((f, i) => (
            <li key={i}>
              <span className="ss-mark pcp-mark-gap" aria-hidden="true" />
              {formatMessage(t.findingUncovered, {
                day: f.day,
                start: fmtTime(f.start),
                end: fmtTime(f.end),
                minutes: f.minutes,
              })}
            </li>
          ))}
        </ul>
      )}

      <div className="pcp-rail" role="group" aria-label={t.railLabel}>
        <h4 className="pcp-rail-heading">{t.railLabel}</h4>
        {r.rails.map((rail) => (
          <div
            className="pcp-rail-row"
            key={rail.day}
            role="img"
            aria-label={formatMessage(t.railRowLabel, {
              day: rail.day,
              covered: rail.required - rail.uncovered,
              required: rail.required,
            })}
          >
            <span className="pcp-rail-day">{rail.day}</span>
            <span className="pcp-rail-track" aria-hidden="true">
              {rail.blocks.map((b, i) => (
                <span
                  key={i}
                  className={`pcp-rail-block pcp-rail-block-${b.kind}`}
                  style={{ flexGrow: b.minutes, flexBasis: 0 }}
                />
              ))}
            </span>
            <span className="pcp-rail-min">{railText(rail, t)}</span>
          </div>
        ))}
        <ul className="pcp-legend">
          <li>
            <span className="pcp-swatch pcp-swatch-cover" aria-hidden="true" />
            {t.legendCover}
          </li>
          <li>
            <span className="pcp-swatch pcp-swatch-gap" aria-hidden="true" />
            {t.legendGap}
          </li>
          <li>
            <span className="pcp-swatch pcp-swatch-break" aria-hidden="true" />
            {t.legendBreak}
          </li>
        </ul>
      </div>

      <div className="pcp-staff">
        <h4>{t.staffHeading}</h4>
        <ul className="pcp-staff-list">
          {r.staffMinutes.map((s) => (
            <li key={s.alias}>{formatMessage(t.staffLine, { alias: s.alias, minutes: s.minutes })}</li>
          ))}
        </ul>
      </div>

      {abs ? <AbsencePlan abs={abs} t={t} /> : null}
      <div className="pcp-print-plan" aria-hidden="true">
        {abs ? (
          <>
            <h1>{formatMessage(t.printDocTitle, { alias: abs.alias, day: abs.day })}</h1>
            <ul>
              {abs.planLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
            <p>{t.printFooter}</p>
          </>
        ) : null}
      </div>
    </div>
  );
}

function AbsencePlan({ abs, t }: { abs: AbsenceResult; t: UiStrings }) {
  return (
    <div className="pcp-sub-plan">
      <h4>{formatMessage(t.absenceHeading, { alias: abs.alias, day: abs.day })}</h4>
      {abs.planLines.length === 0 ? (
        <p className="pcp-finding-clear">{formatMessage(t.absenceNone, { alias: abs.alias, day: abs.day })}</p>
      ) : (
        <ul className="pcp-sub-plan-lines">
          {abs.substitutes.map((s, i) => (
            <li key={`s${i}`}>
              <span className="ss-mark pcp-mark-cover" aria-hidden="true" />
              {formatMessage(t.substituteLine, {
                alias: s.alias,
                day: s.day,
                start: fmtTime(s.start),
                end: fmtTime(s.end),
              })}
            </li>
          ))}
          {abs.stillUncovered.map((u, i) => (
            <li key={`u${i}`}>
              <span className="ss-mark pcp-mark-gap" aria-hidden="true" />
              {formatMessage(t.stillUncoveredLine, {
                day: u.day,
                start: fmtTime(u.start),
                end: fmtTime(u.end),
                minutes: u.minutes,
              })}
            </li>
          ))}
        </ul>
      )}
      {abs.overflow ? (
        <p className="pcp-field-error">{formatMessage(t.printOverflow, { n: abs.planLines.length })}</p>
      ) : null}
      <div className="pcp-result-actions">
        <button type="button" className="ss-secondary" onClick={() => window.print()}>
          {t.printButton}
        </button>
        <span className="pcp-print-hint">{t.printHint}</span>
      </div>
    </div>
  );
}

export function CoverageTool({ t }: { t: UiStrings }) {
  const [grid, setGrid] = useState("");
  const [coverage, setCoverage] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [ran, setRan] = useState<{ grid: string; coverage: string } | null>(null);
  const [absence, setAbsence] = useState<Absence>({ day: "", alias: "" });
  const [touched, setTouched] = useState(false);
  const [savedPaste, setSavedPaste] = useState<{ grid: string; coverage: string } | null>(null);
  const [demoLoaded, setDemoLoaded] = useState(false);

  const gridRef = useRef<HTMLTextAreaElement | null>(null);
  const coverageRef = useRef<HTMLTextAreaElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const tickRef = useRef<number | null>(null);

  const ready = grid.trim().length > 0 && coverage.trim().length > 0;
  const working = phase === "working";

  const gridError = touched && !grid.trim() ? t.errNeedGrid : null;
  const coverageError = touched && !coverage.trim() ? t.errNeedCoverage : null;

  const result = useMemo(() => {
    if (!ran) return null;
    const abs = absence.day && absence.alias.trim() ? { day: absence.day, alias: absence.alias.trim() } : null;
    return runCoverageCheck(ran.grid, ran.coverage, abs);
  }, [ran, absence]);

  const sample = useMemo(() => runCoverageCheck(DEMO_GRID, DEMO_COVERAGE), []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (tickRef.current) window.clearInterval(tickRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== "success" || !resultRef.current) return;
    const box = resultRef.current.getBoundingClientRect();
    if (box.bottom > window.innerHeight) {
      resultRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [phase]);

  function stopTimers() {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    if (tickRef.current) window.clearInterval(tickRef.current);
    timerRef.current = null;
    tickRef.current = null;
  }

  function startRun(nextGrid: string, nextCoverage: string) {
    stopTimers();
    setPhase("working");
    setProgress(8);
    tickRef.current = window.setInterval(() => {
      setProgress((p) => (p < 90 ? p + 14 : p));
    }, 70);
    timerRef.current = window.setTimeout(() => {
      stopTimers();
      setProgress(100);
      setRan({ grid: nextGrid, coverage: nextCoverage });
      setPhase("success");
    }, 320);
  }

  function onStart() {
    setTouched(true);
    if (!grid.trim()) {
      gridRef.current?.focus();
      return;
    }
    if (!coverage.trim()) {
      coverageRef.current?.focus();
      return;
    }
    startRun(grid, coverage);
  }

  function loadDemo(autoRun: boolean) {
    if (!demoLoaded) setSavedPaste({ grid, coverage });
    setGrid(DEMO_GRID);
    setCoverage(DEMO_COVERAGE);
    setDemoLoaded(true);
    setTouched(false);
    setAbsence({ day: "", alias: "" });
    if (autoRun) startRun(DEMO_GRID, DEMO_COVERAGE);
  }

  function undoDemo() {
    if (!savedPaste) {
      setDemoLoaded(false);
      setGrid("");
      setCoverage("");
      return;
    }
    setGrid(savedPaste.grid);
    setCoverage(savedPaste.coverage);
    setDemoLoaded(false);
    setTouched(false);
  }

  const primaryLabel = working ? t.primaryWorking : ready ? t.primaryReady : t.primaryNotReady;
  const frameState = phase === "idle" ? "idle" : phase;

  return (
    <div className="pcp-tool-shell">
      <section
        id="tool"
        className="ss-tool pcp-tool"
        aria-label={t.toolName}
        data-operation="tool-spec"
        data-capability="coverage-check"
        data-state={frameState}
      >
        <div className="pcp-tool-body" data-has-result={phase === "success" && result ? "true" : "false"}>
        <div className="pcp-tool-grid">
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="pcp-grid">
              {t.gridLabel}
            </label>
            <div className="ss-field-control">
              <textarea
                id="pcp-grid"
                data-tool-input="grid"
                ref={gridRef}
                value={grid}
                spellCheck={false}
                autoComplete="off"
                aria-describedby="pcp-grid-hint"
                aria-invalid={gridError ? true : undefined}
                placeholder={t.gridPlaceholder}
                onChange={(e) => setGrid(e.target.value)}
              />
            </div>
            <p className="ss-field-hint" id="pcp-grid-hint">
              {t.gridHint}
            </p>
            {gridError ? (
              <p className="ss-field-error" role="alert">
                {gridError}
              </p>
            ) : null}
          </div>
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="pcp-coverage">
              {t.coverageLabel}
            </label>
            <div className="ss-field-control">
              <textarea
                id="pcp-coverage"
                data-tool-input="coverage"
                ref={coverageRef}
                value={coverage}
                spellCheck={false}
                autoComplete="off"
                aria-describedby="pcp-coverage-hint"
                aria-invalid={coverageError ? true : undefined}
                placeholder={t.coveragePlaceholder}
                onChange={(e) => setCoverage(e.target.value)}
              />
            </div>
            <p className="ss-field-hint" id="pcp-coverage-hint">
              {t.coverageHint}
            </p>
            {coverageError ? (
              <p className="ss-field-error" role="alert">
                {coverageError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="pcp-tool-actions">
          <button
            type="button"
            className="ss-primary primary"
            data-tool-start=""
            data-jtbd-action="coverage-check"
            aria-disabled={!ready || working ? "true" : undefined}
            aria-busy={working ? "true" : undefined}
            onClick={onStart}
          >
            {primaryLabel}
          </button>
          <button
            type="button"
            className="pcp-demo-link"
            data-tool-demo=""
            onClick={() => loadDemo(true)}
          >
            {t.demoButton}
          </button>
          {demoLoaded && savedPaste ? (
            <button type="button" className="pcp-demo-link" onClick={undoDemo}>
              {t.undoDemo}
            </button>
          ) : null}
        </div>

        {working ? (
          <div className="pcp-working" aria-live="polite">
            <p className="pcp-working-line">{t.workingLine}</p>
            <div
              className="pcp-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label={t.primaryWorking}
            >
              <div className="pcp-progress-bar" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : null}

        {phase === "success" && result ? (
          <div className="pcp-tool-result" ref={resultRef}>
            <ResultView r={result} t={t} />
          </div>
        ) : null}

        <div className="pcp-absent">
              <h3>{t.absentLegend}</h3>
              <div className="pcp-absent-row">
                <div className="pcp-field">
                  <label htmlFor="pcp-absent-day">{t.absentDayLabel}</label>
                  <div className="pcp-select-wrap">
                    <select
                      id="pcp-absent-day"
                      data-tool-input="absent-day"
                      value={absence.day}
                      onChange={(e) => setAbsence((a) => ({ ...a, day: e.target.value }))}
                    >
                      <option value="">{t.absentDayLabel}</option>
                      {DAY_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="pcp-field">
                  <label htmlFor="pcp-absent-alias">{t.absentAliasLabel}</label>
                  <input
                    id="pcp-absent-alias"
                    data-tool-input="absent-alias"
                    type="text"
                    value={absence.alias}
                    placeholder={t.absentAliasPlaceholder}
                    autoComplete="off"
                    onChange={(e) => setAbsence((a) => ({ ...a, alias: e.target.value }))}
                  />
                </div>
              </div>
              <p className="pcp-field-hint">{t.absentHint}</p>
              {(absence.day && !absence.alias.trim()) || (!absence.day && absence.alias.trim()) ? (
                <p className="pcp-field-error" role="status">
                  {t.absentIncomplete}
                </p>
              ) : null}
        </div>

        </div>
      </section>

      <section className="pcp-sample" data-shipsite-sample="" aria-labelledby="pcp-sample-heading">
        <div className="pcp-sample-head">
          <h2 className="pcp-sample-heading" id="pcp-sample-heading">
            {t.sampleHeading}
          </h2>
          <span className="pcp-sample-tag">{t.sampleTag}</span>
        </div>
          <p className="pcp-sample-credit" data-shipsite-example-credit="">{t.sampleCredit}</p>
        <p className="pcp-sample-note">{t.sampleNote}</p>
        <div className="pcp-sample-inputs">
          <div className="pcp-sample-input">
            <h3>{t.sampleInputGrid}</h3>
            <pre>{DEMO_GRID}</pre>
          </div>
          <div className="pcp-sample-input">
            <h3>{t.sampleInputCoverage}</h3>
            <pre>{DEMO_COVERAGE}</pre>
          </div>
        </div>
        <div className="pcp-sample-result">
          <p className="pcp-result-big">{formatMessage(t.uncoveredLine, { n: sample.uncoveredMinutes })}</p>
          <ul className="pcp-result-counts">
            <li>{formatMessage(t.doubleLine, { n: sample.doubleCount })}</li>
            <li>{formatMessage(t.breakLine, { n: sample.breakCount })}</li>
          </ul>
          <div className="pcp-rail" role="group" aria-label={t.railLabel}>
            {sample.rails.map((rail) => (
              <div
                className="pcp-rail-row"
                key={rail.day}
                role="img"
                aria-label={formatMessage(t.railRowLabel, {
                  day: rail.day,
                  covered: rail.required - rail.uncovered,
                  required: rail.required,
                })}
              >
                <span className="pcp-rail-day">{rail.day}</span>
                <span className="pcp-rail-track" aria-hidden="true">
                  {rail.blocks.map((b, i) => (
                    <span
                      key={i}
                      className={`pcp-rail-block pcp-rail-block-${b.kind}`}
                      style={{ flexGrow: b.minutes, flexBasis: 0 }}
                    />
                  ))}
                </span>
                <span className="pcp-rail-min">{railText(rail, t)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="pcp-tool-actions">
          <button type="button" className="ss-secondary" data-demo-sample="" data-shipsite-example="" onClick={() => loadDemo(true)}>
            {t.sampleTry}
          </button>
          {demoLoaded ? (
            <button type="button" className="pcp-demo-link" onClick={undoDemo}>
              {savedPaste ? t.sampleRestore : t.undoDemo}
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export default CoverageTool;

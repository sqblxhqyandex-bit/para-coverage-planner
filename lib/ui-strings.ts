// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Chrome
  skipLink: "Skip to content",
  headerMenu: "Menu",
  headerMenuClose: "Close menu",
  navLabel: "Main",
  footerLabel: "Footer",
  brandHomeLabel: "Para Coverage Planner home",
  copyright: "© {year} Para Coverage Planner",
  // Tool: labels and placeholders
  toolName: "Weekly staff grid coverage check",
  gridLabel: "Weekly staff grid",
  gridPlaceholder: "day\tstart\tend\talias\tduty\troom",
  gridHint: "One row per shift, with a header row. Use staff aliases, not names.",
  coverageLabel: "Coverage slots",
  coveragePlaceholder: "day\tstart\tend\tslot",
  coverageHint: "One row per required slot.",
  absentLegend: "If an aide is out (optional)",
  absentDayLabel: "Absent day",
  absentAliasLabel: "Absent alias",
  absentAliasPlaceholder: "P2",
  absentHint: "Pick the day and type the alias to redraw the grid as a substitute plan.",
  absentIncomplete: "Choose both a day and an alias to simulate an absence.",
  // Tool: primary action
  primaryNotReady: "Paste both blocks to start",
  primaryReady: "Check my weekly grid",
  primaryWorking: "Checking the grid…",
  demoButton: "Try the demo grid",
  demoCredit: "Fictional demo week written for this sample.",
  undoDemo: "Restore what I pasted",
  // Tool: errors beside the field
  errNeedGrid: "Paste your weekly staff grid first.",
  errNeedCoverage: "Paste the coverage slots next.",
  errGridLabel: "Weekly staff grid",
  errCoverageLabel: "Coverage slots",
  // Tool: result
  resultLabel: "Coverage check result",
  workingLine: "Reading the grid minute by minute…",
  doubleLine: "Double bookings: {n}",
  breakLine: "Break conflicts: {n}",
  uncoveredLine: "Uncovered minutes: {n}",
  staffHeading: "Staff-minutes",
  staffLine: "{alias}: {minutes} staff-minutes",
  railLabel: "Coverage by day",
  railRowLabel: "{day}: {covered} of {required} required minutes covered",
  railAllCovered: "All {required} min covered",
  railUncovered: "{n} min uncovered",
  legendCover: "Covered",
  legendGap: "Uncovered",
  legendBreak: "Break conflict",
  findingDouble: "{alias}, {day} {start}-{end}, {minutes} min",
  findingBreak: "{alias}, {day} {start}-{end}, {minutes} min",
  findingUncovered: "{day} {start}-{end}, {minutes} min",
  doubleHeading: "Double bookings",
  breakHeading: "Break conflicts",
  uncoveredHeading: "Uncovered",
  errorsHeading: "Rows that could not be read",
  noDoubles: "No double bookings found.",
  noBreaks: "No break conflicts found.",
  noUncovered: "Every required minute is covered.",
  minutesUnit: "{n} min",
  // Tool: absence and print
  absenceHeading: "Substitute plan for {alias} out on {day}",
  substituteLine: "Substitute: {alias}, {day} {start}-{end}",
  stillUncoveredLine: "Still uncovered: {day} {start}-{end}, {minutes} min",
  absenceNone: "No required minute loses its cover when {alias} is out on {day}.",
  printButton: "Print substitute plan",
  printHint: "Set on one sheet of letter paper.",
  printOverflow:
    "This plan has {n} lines and will not fit on one sheet of letter paper; printing continues onto a second page.",
  printDocTitle: "Substitute plan: {alias} out on {day}",
  printFooter: "Generated in the browser by Para Coverage Planner. Working draft, not a compliance record.",
  // Sample under the tool
  sampleHeading: "Sample: the demo week",
  sampleNote: "This is the demo grid and the result the same check gives it. Load it, edit it, and restore your own paste whenever you like.",
  sampleCredit: "Sample scenario written for Para Coverage Planner: a fictional two-day schedule with made-up staff aliases and no real staff or student data.",
  sampleTry: "Try this sample",
  sampleRestore: "Back to my paste",
  sampleTag: "Sample",
  sampleInputGrid: "Weekly staff grid",
  sampleInputCoverage: "Coverage slots",
  // Contact form
  contactNameLabel: "Your name (optional)",
  contactEmailLabel: "Your email",
  contactMessageLabel: "Your message",
  contactSubmit: "Send message",
  contactSending: "Sending…",
  contactOk: "Your message was stored. We reply by email.",
  contactError: "Your message could not be stored. Check your connection and try again.",
  contactNeedEmail: "Add an email address so a reply can reach you.",
  contactNeedMessage: "Write your message first.",
  contactSideNote:
    "Send a bug, a grid that parsed wrong, or a question about plans. We read every message and reply by email, usually within two working days.",
  // Pricing
  billingLabel: "Billing period",
  billingMonthly: "Monthly",
  billingAnnual: "Annual",
  priceMonthlyUnit: "/mo",
  priceAnnualUnit: "/yr",
  billedAnnually: "Billed {price} a year",
  billedAnnuallyNote: "Two months free",
  saveAnnual: "Save {amount} a year",
  perMonthBilled: "{price}/mo billed yearly",
  freePrice: "$0",
  freePriceNote: "free for good",
  ctaFreePlan: "Start the free check",
  ctaNoteFree: "Nothing to pay today.",
  planToggleNote: "Prices in USD.",
  introLabel: "First month {price}",
  // Generic
  backToTool: "Paste a grid and check coverage",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}

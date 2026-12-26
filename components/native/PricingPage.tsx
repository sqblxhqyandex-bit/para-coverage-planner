import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections, FaqBlock, PageHead } from "./SectionBlocks";
import { uiStringsFor } from "@/lib/ui-strings";

// Pricing: the three tiers side by side first, both billing periods stated on
// each card so the monthly and annual price are always in the HTML, then the
// approved sections (one carries the comparison table), the FAQ and the way
// back into the planner. Checkout links appear only when public sales are on.

type Tier = {
  id: string;
  name: string;
  monthly: number;
  annual: number;
  intro?: number;
  grids: number;
  versions: number;
  absences: number;
  batch: number;
};

const TIERS: Tier[] = [
  { id: "free", name: "Free", monthly: 0, annual: 0, grids: 1, versions: 1, absences: 1, batch: 1 },
  { id: "plus", name: "Plus", monthly: 6.99, annual: 69, intro: 2.99, grids: 5, versions: 20, absences: 10, batch: 5 },
  { id: "studio", name: "Studio", monthly: 14.99, annual: 149, grids: 25, versions: 100, absences: 50, batch: 25 },
];

function money(n: number): string {
  return "$" + (Number.isInteger(n) ? String(n) : n.toFixed(2));
}

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as Record<string, any>;
  const t = uiStringsFor(config.language);
  const salesOn = Boolean(config.publicSalesAllowed);
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <PageHead h1={c.h1} lede={c.heroText} />
        <section className="pcp-section pcp-plans-section" id="plans">
          <div className="pcp-container">
            <div className="pcp-plan-grid">
              {TIERS.map((tier) => (
                <article
                  className={`pcp-plan pcp-plan-${tier.id}`}
                  key={tier.id}
                  data-tier={tier.id}
                >
                  <h2 className="pcp-plan-name">{tier.name}</h2>
                  <div className="pcp-plan-price">
                    {tier.monthly === 0 ? (
                      <span className="pcp-plan-amount">{money(0)}</span>
                    ) : (
                      <span className="pcp-plan-amount">{money(tier.monthly)}</span>
                    )}
                    <span className="pcp-plan-per">
                      {tier.monthly === 0 ? t.freePriceNote : t.priceMonthlyUnit}
                    </span>
                  </div>
                  {tier.monthly > 0 && (
                    <>
                      <p className="pcp-plan-annual">
                        {money(tier.annual)} {t.priceAnnualUnit} &middot; {t.billedAnnuallyNote}
                      </p>
                      {tier.intro && (
                        <p className="pcp-plan-intro">
                          {t.introLabel.replace("{price}", money(tier.intro))}
                        </p>
                      )}
                    </>
                  )}
                  <ul className="pcp-plan-list">
                    <li>
                      {tier.grids} {tier.grids === 1 ? "saved grid" : "saved grids"}
                    </li>
                    <li>
                      {tier.versions} {tier.versions === 1 ? "saved version" : "saved versions"}
                    </li>
                    <li>
                      {tier.absences} {tier.absences === 1 ? "absence plan" : "absence plans"}
                    </li>
                    <li>
                      {tier.batch} {tier.batch === 1 ? "day batch" : "day batches"}
                    </li>
                  </ul>
                  {tier.id === "free" ? (
                    <a className="ss-primary primary pcp-plan-cta" href="/#tool">
                      {t.ctaFreePlan}
                    </a>
                  ) : salesOn ? (
                    <a
                      className="ss-primary primary pcp-plan-cta"
                      href={`/api/pay/checkout?plan=${tier.id}&period=monthly`}
                      data-shipsite-checkout=""
                      data-product={tier.id}
                      data-shipsite-cta=""
                      data-shipsite-moment="page"
                      data-shipsite-offer={`${tier.id}-intro`}
                    >
                      {tier.name}
                    </a>
                  ) : (
                    <p className="pcp-plan-note">{t.ctaNoteFree}</p>
                  )}
                </article>
              ))}
            </div>
          </div>
        </section>
        <ContentSections sections={c.sections} />
        <FaqBlock faq={c.faq} title="Pricing questions" />
        <section className="pcp-section ss-section pcp-closing-section">
          <div className="pcp-container">
            <div className="ss-closing">
              <p className="pcp-closing-line">{t.billedAnnuallyNote}</p>
              <a className="ss-primary primary" href="/#tool">
                {t.backToTool}
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default PricingPage;

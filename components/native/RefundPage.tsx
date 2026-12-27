import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections, PageHead } from "./SectionBlocks";
import { uiStringsFor } from "@/lib/ui-strings";

// Refund and cancellation: plain policy page with an actionable closing that
// links to the contact form, the way this page's reader needs to ask.

export function RefundPage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as Record<string, any>;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <PageHead h1={c.h1} lede={c.heroText} />
        <ContentSections sections={c.sections} prose="pcp-prose pcp-prose-wide" />
        <section className="pcp-section ss-section pcp-closing-section">
          <div className="pcp-container">
            <div className="ss-closing">
              <p className="pcp-closing-line">{t.contactSubmit}</p>
              <a className="ss-primary primary" href="/contact/">
                {t.contactSubmit}
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default RefundPage;

import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import CoverageTool from "./CoverageTool";
import { ContentSections, FaqBlock, Inline } from "./SectionBlocks";
import { uiStringsFor } from "@/lib/ui-strings";

// The home page: the tool first, under one compact headline line. Every
// section below comes from content/home.json in its own order, then the FAQ,
// then a closing action that returns to this page's tool.

export function HomePage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as Record<string, any>;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <section className="pcp-hero">
          <div className="pcp-container pcp-hero-inner">
            <h1 className="pcp-h1 pcp-hero-h1">{c.h1}</h1>
            <CoverageTool t={t} />
            {c.heroText && (
              <p className="pcp-lede pcp-hero-lede">
                <Inline text={String(c.heroText)} />
              </p>
            )}
          </div>
        </section>
        <ContentSections sections={c.sections} />
        <FaqBlock faq={c.faq} />
        <section className="pcp-section ss-section pcp-closing-section">
          <div className="pcp-container">
            <div className="ss-closing">
              <p className="pcp-closing-line">
                <Inline text={String(c.ctas?.[0]?.label ?? c.h1)} />
              </p>
              <a className="ss-primary primary" href="#tool">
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

export default HomePage;

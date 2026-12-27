import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections, PageHead } from "./SectionBlocks";
import { uiStringsFor } from "@/lib/ui-strings";

// About: what the check really does. The lead names the visitor's job, the
// approved sections (steps, included and left-out items) follow in order, and
// the page ends by handing the reader back to the planner.

export function AboutPage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as Record<string, any>;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <PageHead h1={c.h1} lede={c.heroText} />
        <ContentSections sections={c.sections} />
        <section className="pcp-section ss-section pcp-closing-section">
          <div className="pcp-container">
            <div className="ss-closing">
              <p className="pcp-closing-line">{t.toolName}</p>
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

export default AboutPage;

import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections, PageHead } from "./SectionBlocks";
import { uiStringsFor } from "@/lib/ui-strings";

// Terms: the document-style page with its own lead band and a plain list of
// sections read down one column, closing on the way back to the tool.

export function TermsPage({ route, content, config }: NativeRouteProps) {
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

export default TermsPage;

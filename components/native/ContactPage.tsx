import type { NativeRouteProps } from "./registry";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ContentSections, PageHead } from "./SectionBlocks";
import { ContactForm } from "./ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";

// Contact: the form where the eye lands, with what to send listed beside it,
// then the approved sections on what happens to a message.

export function ContactPage({ route, content, config }: NativeRouteProps) {
  const c = content as unknown as Record<string, any>;
  const t = uiStringsFor(config.language);
  return (
    <>
      <SiteHeader config={config} currentPath={route} />
      <main id="main">
        <PageHead h1={c.h1} lede={c.heroText} />
        <section className="pcp-section pcp-contact-section" id="contact-form">
          <div className="pcp-container pcp-contact-grid">
            <div className="pcp-contact-card">
              <h2 className="pcp-h2">{t.contactSubmit}</h2>
              <ContactForm t={t} />
            </div>
            <div className="pcp-contact-side">
              <p className="pcp-body-p">{t.contactSideNote}</p>
              <a className="ss-secondary" href="/#tool">
                {t.backToTool}
              </a>
            </div>
          </div>
        </section>
        <ContentSections sections={c.sections} prose="pcp-prose pcp-prose-wide" />
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export default ContactPage;

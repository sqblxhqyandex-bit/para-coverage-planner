import type { FaqItem } from "@/lib/content";
import { RichText } from "@/lib/rich";

// One FAQ style for every page of the site: plain disclosure rows on the
// page's surface, question at the site's body size, answer at reading measure.
export function FaqList({ items, heading }: { items: FaqItem[]; heading?: string }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="pcp-faq" aria-labelledby="pcp-faq-heading">
      {heading ? (
        <h2 id="pcp-faq-heading" className="pcp-section-title">
          {heading}
        </h2>
      ) : null}
      <div className="pcp-faq-list">
        {items.map((item, i) => (
          <details key={i} className="pcp-faq-item">
            <summary className="pcp-faq-q">{item.question}</summary>
            <p className="pcp-faq-a">
              <RichText text={item.answer} />
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

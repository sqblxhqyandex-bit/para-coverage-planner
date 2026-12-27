import type { ReactNode } from "react";

// Shared primitives for the approved copy: inline links, paragraphs, item
// cards, numbered steps, tables, and the FAQ list. The page components own
// their own composition; this file only renders the copy's shapes faithfully.

export function Inline({ text }: { text: string }) {
  const parts: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1] && m[2]) {
      parts.push(
        <a key={`l${k++}`} href={m[2]}>
          {m[1]}
        </a>,
      );
    } else if (m[3]) {
      parts.push(<strong key={`b${k++}`}>{m[3]}</strong>);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function Body({ text }: { text?: string }) {
  if (!text) return null;
  const paras = String(text)
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  return (
    <>
      {paras.map((p, i) => (
        <p key={i} className="pcp-body-p">
          <Inline text={p} />
        </p>
      ))}
    </>
  );
}

function itemTitle(item: any): string {
  return typeof item === "string" ? item : String(item?.title ?? item?.label ?? "");
}

function itemBody(item: any): string {
  return typeof item === "string" ? "" : String(item?.body ?? item?.text ?? "");
}

export function TableBlock({ table }: { table: any }) {
  if (!table) return null;
  const cols: any[] = table.columns || table.headers || table.head || [];
  const rows: any[] = table.rows || table.body || [];
  if (!cols.length && !rows.length) return null;
  return (
    <div className="ss-scroll pcp-table-wrap">
      <table className="pcp-table">
        {table.caption && <caption>{String(table.caption)}</caption>}
        <thead>
          <tr>
            {cols.map((c, i) => (
              <th key={i} scope="col">
                {typeof c === "string" ? c : String(c?.label ?? c?.title ?? "")}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, ri) => {
            const cells: any[] = Array.isArray(r)
              ? r
              : Array.isArray((r as any)?.cells)
                ? (r as any).cells
                : cols.map((c) => {
                    const key = typeof c === "string" ? c : String(c?.key ?? c?.id ?? "");
                    return (r as any)?.[key] ?? "";
                  });
            return (
              <tr key={ri}>
                {cells.map((cell: any, ci: number) => (
                  <td key={ci}>{String(cell ?? "")}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SectionBody({ section }: { section: any }) {
  const items: any[] = Array.isArray(section.items) ? section.items : [];
  const steps: any[] = Array.isArray(section.steps) ? section.steps : [];
  return (
    <>
      <Body text={section.body} />
      {items.length > 0 && (
        <ul className="pcp-cards">
          {items.map((it, i) => (
            <li key={i} className="pcp-card">
              {itemTitle(it) && <h3 className="pcp-card-title">{itemTitle(it)}</h3>}
              {itemBody(it) && (
                <p className="pcp-card-body">
                  {" "}
                  <Inline text={itemBody(it)} />
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {steps.length > 0 && (
        <ol className="pcp-steps">
          {steps.map((s, i) => (
            <li key={i} className="pcp-step">
              {itemTitle(s) && <span className="pcp-step-title">{itemTitle(s)}</span>}
              <span className="pcp-step-body">
                {" "}
                <Inline text={typeof s === "string" ? s : itemBody(s)} />
              </span>
            </li>
          ))}
        </ol>
      )}
      {section.table && <TableBlock table={section.table} />}
    </>
  );
}

// Renders content.<key>.sections in the array's own order: the owner reorders
// sections from the Studio without touching code.
export function ContentSections({
  sections,
  prose = "pcp-prose",
}: {
  sections: any[] | undefined;
  prose?: string;
}) {
  const list = Array.isArray(sections) ? sections : [];
  return (
    <>
      {list.map((s, i) => (
        <section className="pcp-section ss-section" id={s.id} key={s.id || i}>
          <div className={`pcp-container ${prose}`}>
            {s.title && <h2 className="pcp-h2">{s.title}</h2>}
            <SectionBody section={s} />
          </div>
        </section>
      ))}
    </>
  );
}

export function FaqBlock({ faq, title = "Questions" }: { faq: any[] | undefined; title?: string }) {
  const list = Array.isArray(faq) ? faq : [];
  if (!list.length) return null;
  return (
    <section className="pcp-section ss-section pcp-faq" id="faq">
      <div className="pcp-container pcp-prose">
        <h2 className="pcp-h2">{title}</h2>
        <div className="pcp-faq-list">
          {list.map((f, i) => (
            <details className="pcp-faq-item" key={i}>
              <summary className="pcp-faq-q">{f.question}</summary>
              <div className="pcp-faq-a">
                <p>
                  <Inline text={String(f.answer ?? "")} />
                </p>
              </div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PageHead({
  h1,
  lede,
  meta,
}: {
  h1: string;
  lede?: string;
  meta?: ReactNode;
}) {
  return (
    <section className="pcp-page-head">
      <div className="pcp-container pcp-head-inner">
        <h1 className="pcp-h1">{h1}</h1>
        {lede && (
          <p className="pcp-lede">
            <Inline text={lede} />
          </p>
        )}
        {meta}
      </div>
    </section>
  );
}

"use client";

import { usePathname } from "next/navigation";
import type { Route, SiteConfig } from "@/lib/site-config";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteEvents } from "@/components/SiteEvents";
import { AnalyticsTags } from "@/components/AnalyticsTags";

// The site's shared chrome: one pine bar with the coverage-rail mark, the
// short nav row on desktop and a disclosure menu on phones, and the footer
// with the config's groups, the site's smallprint and the skip link.

function norm(path: string | Route | undefined): string {
  const raw = typeof path === "string" ? path : path?.path || "/";
  const clean = (raw || "/").replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export type ChromeProps = { config: SiteConfig; currentPath?: string | Route };

export function SiteHeader({ config, currentPath = "/" }: ChromeProps) {
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const here = norm(pathname || currentPath);
  const nav = config.nav ?? [];
  const logo = config.brandLogo || "/brand/logo.svg";
  return (
    <header className="pcp-header">
      <a className="pcp-skip" href="#main">
        {t.skipLink}
      </a>
      <div className="pcp-container pcp-header-row">
        <a className="pcp-brand" href="/" aria-label={t.brandHomeLabel}>
          <img src={logo} alt="" width={32} height={28} />
          <span className="pcp-brand-name">{config.brandName}</span>
        </a>
        <nav className="pcp-nav" aria-label={t.navLabel}>
          {nav.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="pcp-nav-link"
              aria-current={norm(item.href) === here ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <details className="pcp-menu">
          <summary className="pcp-menu-toggle" aria-label={t.headerMenu}>
            <span>{t.headerMenu}</span>
          </summary>
          <nav className="pcp-menu-panel" aria-label={t.navLabel}>
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="pcp-menu-link"
                aria-current={norm(item.href) === here ? "page" : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>
        </details>
      </div>
      <SiteEvents />
      <AnalyticsTags />
    </header>
  );
}

export function SiteFooter({ config }: ChromeProps) {
  const t = uiStringsFor(config.language);
  const year = new Date().getFullYear();
  return (
    <footer className="pcp-footer" aria-label={t.footerLabel}>
      <div className="pcp-container pcp-footer-grid">
        <div className="pcp-footer-brand">
          <a className="pcp-brand" href="/" aria-label={t.brandHomeLabel}>
            <img src={config.brandLogo || "/brand/logo.svg"} alt="" width={32} height={28} />
            <span className="pcp-brand-name">{config.brandName}</span>
          </a>
          <p className="pcp-footer-note">{config.footerNote}</p>
        </div>
        {(config.footerGroups ?? []).map((group) => (
          <div className="pcp-footer-group" key={group.title}>
            <h2 className="pcp-footer-heading">{group.title}</h2>
            <ul className="pcp-footer-links">
              {group.links.map((link) => (
                <li key={link.href}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pcp-container pcp-footer-base">
        <p>{t.copyright.replace("{year}", String(year))}</p>
      </div>
    </footer>
  );
}

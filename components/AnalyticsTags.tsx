"use client";

import { useEffect } from "react";
import { siteConfig } from "@/lib/site-config";

// The owner's analytics tags (lib/site-config.json → analyticsTags), loaded
// on the production build only. Renders nothing: the effect appends each
// configured vendor's script to document.head once and skips a tag whose
// script is already on the page, so nothing is ever duplicated.

type AnalyticsTagsConfig = {
  ga4?: string;
  gtm?: string;
  clarity?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string } | null;
};

function configuredTags(): AnalyticsTagsConfig {
  const raw = (siteConfig as unknown as { analyticsTags?: AnalyticsTagsConfig | null }).analyticsTags;
  return raw && typeof raw === "object" ? raw : {};
}

function appendScript(
  src: string,
  options: { async?: boolean; defer?: boolean; attributes?: Record<string, string> } = {},
): void {
  if (document.head.querySelector(`script[src="${src.replace(/"/g, '\\"')}"]`)) return;
  const script = document.createElement("script");
  script.setAttribute("src", src);
  if (options.async) script.async = true;
  if (options.defer) script.defer = true;
  for (const [name, value] of Object.entries(options.attributes ?? {})) script.setAttribute(name, value);
  document.head.appendChild(script);
}

export function AnalyticsTags() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const tags = configuredTags();
    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
      clarity?: (...args: unknown[]) => void;
    };

    if (typeof tags.ga4 === "string" && tags.ga4) {
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag() {
        // eslint-disable-next-line prefer-rest-params
        w.dataLayer!.push(arguments);
      };
      w.gtag!("js", new Date());
      w.gtag!("config", tags.ga4);
      appendScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`, { async: true });
    }

    if (typeof tags.gtm === "string" && tags.gtm) {
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      appendScript(`https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`, { async: true });
    }

    if (typeof tags.clarity === "string" && tags.clarity) {
      w.clarity =
        w.clarity ||
        function clarity() {
          // eslint-disable-next-line prefer-rest-params
          (w.clarity as unknown as { q?: unknown[][] }).q = (w.clarity as unknown as { q?: unknown[][] }).q || [];
          (w.clarity as unknown as { q: unknown[][] }).q.push(Array.prototype.slice.call(arguments));
        };
      appendScript(`https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`, { async: true });
    }

    if (typeof tags.cloudflare === "string" && tags.cloudflare) {
      appendScript("https://static.cloudflareinsights.com/beacon.min.js", {
        defer: true,
        attributes: { "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }) },
      });
    }

    const plausible = tags.plausible;
    if (plausible && typeof plausible.src === "string" && plausible.src) {
      let valid = false;
      try {
        valid = new URL(plausible.src).protocol === "https:";
      } catch {
        valid = false;
      }
      if (valid) {
        const attributes: Record<string, string> = {};
        if (typeof plausible.domain === "string" && plausible.domain) attributes["data-domain"] = plausible.domain;
        appendScript(plausible.src, { attributes, async: true });
      }
    }
  }, []);

  return null;
}

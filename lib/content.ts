// Shapes of the approved copy in content/*.json.

export type Cta = { label: string; href: string; primary?: boolean };

export type SectionItem = { title?: string; body?: string; text?: string };

export type SectionImage = {
  src: string;
  alt?: string;
  caption?: string;
  width?: number;
  height?: number;
};

export type SectionTableRow = string[] & { observedAt?: string };

export type SectionTable = {
  caption?: string;
  headers?: string[];
  rows?: SectionTableRow[];
  note?: string;
  lastCheckedAt?: string;
  [key: string]: unknown;
};

export type PageSection = {
  id: string;
  title: string;
  body?: string;
  items?: SectionItem[];
  steps?: SectionItem[];
  image?: SectionImage | null;
  table?: SectionTable | null;
  video?: unknown;
};

export type FaqItem = { question: string; answer: string };

export type PageContent = {
  title?: string;
  description?: string;
  h1: string;
  heroText?: string;
  eyebrow?: string;
  ctas?: Cta[];
  sections?: PageSection[];
  faq?: FaqItem[];
  hero?: Partial<SectionImage> | null;
  lastCheckedAt?: string;
  schema?: unknown;
  [key: string]: unknown;
};

export type { SiteConfig, Route } from "./site-config";

import type { Route } from "./site-config";

/** Turn a YouTube watch/short/youtu.be URL into its embed URL; null for anything else. */
export function youtubeEmbedSrc(input: unknown): string | null {
  if (typeof input !== "string" || !input.trim()) return null;
  const raw = input.trim();
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    else if (host === "youtube.com" || host === "youtube-nocookie.com" || host === "m.youtube.com") {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else if (url.pathname.startsWith("/embed/")) id = url.pathname.split("/")[2];
      else if (url.pathname.startsWith("/shorts/")) id = url.pathname.split("/")[2];
    }
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    return null;
  } catch {
    return null;
  }
}

/** Fallback copy when a route has no authored content file. */
export function contentFromRoute(route?: Route): PageContent {
  const title = (route as { title?: string } | undefined)?.title ?? "Para Coverage Planner";
  return {
    title,
    description: "",
    h1: title,
    sections: [],
    faq: [],
  };
}

/** Clean fields a content file should not carry into the page (control characters, non-string titles). */
export function sanitizePageContent(page: PageContent): PageContent {
  const clean = (value: unknown): string =>
    typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim() : "";
  return {
    ...page,
    h1: clean(page.h1) || "Para Coverage Planner",
    title: page.title ? clean(page.title) : page.title,
    description: page.description ? clean(page.description) : page.description,
  };
}

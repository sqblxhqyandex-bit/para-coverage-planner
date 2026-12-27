// Site API routes for Para Coverage Planner.
// Mounted from worker.mjs before static assets are served.
//
// Free-first launch: sales are paused (release_authority.public_sales = false)
// and sign-in is not bound, so the paid endpoints answer politely and never
// charge. The contact form, event record and review endpoints are live.

const SERVER_ONLY_EVENTS = new Set([
  "purchase",
  "refund",
  "paid_task",
  "checkout_started",
  "checkout_completed",
  "checkout_expired",
  "payment_failed",
]);

const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const ID_RE = /^[A-Za-z0-9_-]{8,80}$/;

/** @type {Map<string, {count: number, reset: number}>} */
const buckets = new Map();

function rateLimited(key, limit, windowMs) {
  const now = Date.now();
  const entry = buckets.get(key);
  if (!entry || entry.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) buckets.clear();
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

function visitorKey(request, scope) {
  const qa = request.headers.get("x-shipsite-qa-visit");
  if (qa) return `${scope}:qa:${qa.slice(0, 80)}`;
  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-forwarded-for") ||
    "unknown";
  return `${scope}:ip:${ip.split(",")[0].trim()}`;
}

function newId(prefix) {
  const hex = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `${prefix}_${hex}`;
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function redirect(location, status = 303) {
  return new Response(null, {
    status,
    headers: { location, "cache-control": "no-store" },
  });
}

async function readJson(request) {
  try {
    const text = await request.text();
    if (!text || text.length > 100_000) return null;
    const data = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function sanitizeProps(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out = {};
  let n = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (n >= 24) break;
    if (!/^[A-Za-z0-9_.-]{1,40}$/.test(k)) continue;
    if (k === "attempt_id" || k === "checkout_ref") continue;
    if (typeof v === "string") {
      out[k] = v.slice(0, 200);
    } else if (typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
    } else {
      continue;
    }
    n += 1;
  }
  return out;
}

async function handleEvents(request, env) {
  const method = request.method.toUpperCase();
  if (method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "bad_request" }, 400);
  const name = typeof body.name === "string" ? body.name : "";
  if (!EVENT_NAME_RE.test(name)) return json({ ok: false, error: "bad_name" }, 400);
  if (SERVER_ONLY_EVENTS.has(name)) {
    return json({ ok: false, error: "server_only_event" }, 400);
  }
  const path = typeof body.path === "string" ? body.path.slice(0, 300) : "/";
  const sid =
    typeof body.sid === "string" && ID_RE.test(body.sid) ? body.sid : null;
  const props = sanitizeProps(body.props);
  if (request.headers.get("x-shipsite-probe") === "1") props.probe = 1;
  if (request.headers.get("x-shipsite-qa-visit")) props.probe = 1;
  if (request.headers.get("x-shipsite-qa-visit")) props.qa = 1;

  if (rateLimited(visitorKey(request, "events"), 120, 60_000)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
  const id = newId("evt");
  const occurredAt = new Date().toISOString();
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    )
      .bind(id, name, path, JSON.stringify(props), occurredAt, sid)
      .run();
  } catch (err) {
    console.error("event_insert_failed", err && err.message);
    return json({ ok: false, error: "storage_unavailable" }, 503);
  }
  return json({ ok: true, id }, 200);
}

async function handleContact(request, env) {
  const method = request.method.toUpperCase();
  if (method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "bad_request" }, 400);
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 200) : "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 320) {
    return json({ ok: false, error: "invalid_email" }, 400);
  }
  if (!message || message.length > 6000) {
    return json({ ok: false, error: "invalid_message" }, 400);
  }
  if (rateLimited(visitorKey(request, "contact"), 8, 10 * 60_000)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
  const referer = request.headers.get("referer") || "";
  let path = typeof body.path === "string" ? body.path.slice(0, 200) : "";
  if (!path && referer) {
    try {
      const u = new URL(referer);
      path = u.pathname.slice(0, 200);
    } catch {
      path = "";
    }
  }
  if (!path) path = "/contact/";
  const payload = { name, email, message };
  for (const [k, v] of Object.entries(body)) {
    if (k === "name" || k === "email" || k === "message" || k === "path") continue;
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      payload[k] = typeof v === "string" ? v.slice(0, 500) : v;
    }
  }
  const id = newId("msg");
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?, ?, ?, ?)"
    )
      .bind(id, path, JSON.stringify(payload), new Date().toISOString())
      .run();
  } catch (err) {
    console.error("contact_insert_failed", err && err.message);
    return json({ ok: false, error: "storage_unavailable" }, 503);
  }
  return json({ ok: true, id }, 200);
}

async function handleReviews(request, env) {
  const method = request.method.toUpperCase();
  if (method === "GET") {
    if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
    try {
      const rows = await env.DB.prepare(
        "SELECT rating, comment, created_at FROM shipsite_reviews WHERE status = 'shown' ORDER BY created_at DESC LIMIT 500"
      ).all();
      const list = Array.isArray(rows.results) ? rows.results : [];
      const count = list.length;
      const average = count
        ? Math.round((list.reduce((s, r) => s + Number(r.rating || 0), 0) / count) * 10) / 10
        : 0;
      const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      for (const r of list) {
        const k = Math.min(5, Math.max(1, Math.round(Number(r.rating || 0))));
        distribution[k] += 1;
      }
      const recent = list
        .filter((r) => r.comment && String(r.comment).trim())
        .slice(0, 6)
        .map((r) => ({
          rating: Number(r.rating || 0),
          comment: String(r.comment),
          date: r.created_at,
        }));
      return json({ count, average, distribution, recent });
    } catch {
      return json({ count: 0, average: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, recent: [] });
    }
  }
  if (method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "bad_request" }, 400);
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return json({ ok: false, error: "invalid_rating" }, 400);
  }
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 2000) : "";
  const isPublic = body.public === true || body.public === 1 ? 1 : 0;
  const status = "shown";
  if (rateLimited(visitorKey(request, "reviews"), 6, 86_400_000)) {
    return json({ ok: false, error: "rate_limited" }, 429);
  }
  if (!env.DB) return json({ ok: false, error: "storage_unavailable" }, 503);
  const path = typeof body.path === "string" ? body.path.slice(0, 200) : "/";
  try {
    await env.DB.prepare(
      "INSERT INTO shipsite_reviews (id, rating, comment, public, path, version, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    )
      .bind(newId("rev"), rating, comment, isPublic, path, null, status, new Date().toISOString())
      .run();
    await env.DB.prepare(
      "INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    )
      .bind(newId("evt"), "review_submitted", path, JSON.stringify({ rating }), new Date().toISOString(), null)
      .run();
  } catch (err) {
    console.error("review_insert_failed", err && err.message);
    return json({ ok: false, error: "storage_unavailable" }, 503);
  }
  return json({ ok: true }, 200);
}

// Saved grids and batch printing belong to the paid plans, which are not on
// sale at launch (no sign-in, sales paused). Answer clearly, never a 404.
async function handleGrids(request, url) {
  const method = request.method.toUpperCase();
  const parts = url.pathname.split("/").filter(Boolean); // ["api","grids",...]
  if (parts.length === 2) {
    if (method === "GET") return json({ grids: [], signedIn: false, saved: false, reason: "sign_in_required" });
    if (method === "POST") return json({ ok: false, error: "sign_in_required" }, 403);
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }
  if (parts.length === 4 && parts[3] === "print-batch") {
    if (method === "POST") return json({ ok: false, error: "sign_in_required" }, 403);
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }
  return json({ ok: false, error: "not_found" }, 404);
}

// Payments: sales are paused on this free-first launch. Keep every endpoint
// answering (never raw errors), and never start a checkout.
async function handlePay(request, url, env) {
  const method = request.method.toUpperCase();
  const sub = url.pathname.replace(/^\/api\/pay\//, "").replace(/\/+$/, "");
  if (sub === "plan") {
    return json({
      enabled: false,
      salesPaused: true,
      free: true,
      plans: [],
      note: "Paid plans are not on sale at launch; the coverage check and printable cover sheet are free.",
    });
  }
  if (sub === "status") {
    return json({
      keysBound: false,
      mode: "setup",
      ready: false,
      project: env.SHIPSITE_PROJECT_ID || "",
      products: [],
    });
  }
  if (sub === "checkout") {
    if (method === "GET") return redirect("/pricing/", 303);
    return json({ ok: false, error: "sales_paused" }, 403);
  }
  if (sub === "return") return redirect("/#tool", 303);
  if (sub === "portal") return redirect("/pricing/", 303);
  if (sub === "webhook") {
    if (method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
    return json({ ok: true, ignored: "sales_paused" }, 200);
  }
  return redirect("/pricing/", 303);
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const p = url.pathname;
  if (!p.startsWith("/api/")) return null;
  if (p === "/api/_site/events") return handleEvents(request, env);
  if (p === "/api/_site/contact" || p === "/api/contact") return handleContact(request, env);
  if (p === "/api/_site/reviews") return handleReviews(request, env);
  if (p === "/api/grids" || p.startsWith("/api/grids/")) return handleGrids(request, url);
  if (p.startsWith("/api/pay/")) return handlePay(request, url, env);
  if (p === "/api/health") return json({ ok: true });
  return json({ ok: false, error: "not_found" }, 404);
}

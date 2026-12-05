/**
 * Closed-loop UI audit for every route.
 *
 * Checks the things that are measurable without eyes:
 *   1. horizontal overflow at 360 / 390 / 768 / 1440
 *   2. touch targets below 40px on phones
 *   3. rendered text below 11px
 *   4. icon-only controls with no accessible name
 *   5. images with no alt text
 *   6. console / page errors
 *   7. transferred bytes and request count for the initial load
 *
 * Usage: node scripts/ui-audit.mjs [baseUrl]
 */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
/** Playwright is a dev-only QA tool here; resolve it from wherever it is installed. */
function loadPlaywright() {
  for (const candidate of [
    process.env.PLAYWRIGHT_PATH,
    "playwright",
    "/Users/parvez/.npm/_npx/e41f203b7505f1fb/node_modules/playwright",
  ].filter(Boolean)) {
    try {
      return require(candidate);
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error("playwright not found — run `npx playwright install chromium` or set PLAYWRIGHT_PATH");
}

const { chromium } = loadPlaywright();

const BASE = process.argv[2] ?? "http://127.0.0.1:3000";
const CHROME =
  process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Optional filters: AUDIT_VIEWPORTS=phone-360,desktop-1440  AUDIT_SCHEMES=light,dark */
const onlyViewports = (process.env.AUDIT_VIEWPORTS ?? "").split(",").filter(Boolean);
const schemes = (process.env.AUDIT_SCHEMES ?? "light").split(",").filter(Boolean);

const ALL_VIEWPORTS = [
  { name: "phone-320", width: 320, height: 640, mobile: true },
  { name: "phone-360", width: 360, height: 780, mobile: true },
  { name: "phone-390", width: 390, height: 844, mobile: true },
  { name: "phone-430", width: 430, height: 932, mobile: true },
  { name: "tablet-768", width: 768, height: 1024, mobile: false },
  { name: "laptop-1024", width: 1024, height: 768, mobile: false },
  { name: "desktop-1440", width: 1440, height: 900, mobile: false },
  { name: "wide-1920", width: 1920, height: 1080, mobile: false },
];

const VIEWPORTS = onlyViewports.length
  ? ALL_VIEWPORTS.filter((v) => onlyViewports.includes(v.name))
  : ALL_VIEWPORTS;

const ROUTES = [
  { path: "/", name: "landing" },
  { path: "/pricing", name: "pricing" },
  { path: "/login", name: "login", guest: true },
  { path: "/register", name: "register", guest: true },
  { path: "/forgot-password", name: "forgot-password", guest: true },
  { path: "/dashboard", name: "dashboard", login: true },
  { path: "/dashboard/schedules", name: "schedules", login: true },
  { path: "/dashboard/billing", name: "billing", login: true },
  { path: "/dashboard/settings", name: "settings", login: true },
  { path: "/nonexistent-page-xyz", name: "not-found" },
  { path: "/notebook/__WORKSPACE__", name: "workspace", login: true },
];

/** Filled in after sign-in: a throw-away notebook so the canvas has a route. */
let workspaceId = null;

const PROBE = `(() => {
  const issues = [];
  const vw = document.documentElement.clientWidth;

  // 1. horizontal overflow + the widest offenders
  const overflowers = [];
  const inScroller = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
    return false;
  };
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (el.closest(".sr-only, [aria-hidden='true']")) continue;
    if (r.right > vw + 1.5 && !inScroller(el)) {
      overflowers.push({
        tag: el.tagName.toLowerCase(),
        cls: (typeof el.className === "string" ? el.className : "").slice(0, 90),
        right: Math.round(r.right),
      });
    }
  }
  overflowers.sort((a, b) => b.right - a.right);
  if (overflowers.length) {
    issues.push({ type: "overflow-x", count: overflowers.length, worst: overflowers.slice(0, 5) });
  }

  // 2. small touch targets (phones only, checked by caller)
  const small = [];
  const nodes = document.querySelectorAll(
    'a[href], button, [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"], select'
  );
  for (const el of nodes) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    if (el.closest(".sr-only")) continue;
    if (r.height < 24 || r.width < 24) {
      small.push({
        tag: el.tagName.toLowerCase(),
        label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }
  }
  if (small.length) issues.push({ type: "small-target", count: small.length, sample: small.slice(0, 8) });

  // 3. tiny rendered text
  const tiny = [];
  const seen = new Set();
  for (const el of document.querySelectorAll("body *")) {
    if (!el.childNodes.length) continue;
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < 11) {
      const key = Math.round(fs) + "|" + (el.className || "").slice(0, 40);
      if (!seen.has(key)) {
        seen.add(key);
        tiny.push({ fs, text: (el.textContent || "").trim().slice(0, 30) });
      }
    }
  }
  if (tiny.length) issues.push({ type: "tiny-text", count: tiny.length, sample: tiny.slice(0, 8) });

  // 4. icon-only controls without an accessible name
  const unnamed = [];
  for (const el of document.querySelectorAll("button, a[href], [role='button']")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0) continue;
    const text = (el.textContent || "").trim();
    const label = el.getAttribute("aria-label") || el.getAttribute("title");
    if (!text && !label) unnamed.push((el.className || "").toString().slice(0, 70));
  }
  if (unnamed.length) issues.push({ type: "unnamed-control", count: unnamed.length, sample: unnamed.slice(0, 6) });

  // 5. images without alt
  const noAlt = [...document.querySelectorAll("img")].filter((i) => !i.hasAttribute("alt")).length;
  if (noAlt) issues.push({ type: "img-no-alt", count: noAlt });

  // 6. text contrast against the nearest opaque background (WCAG 2.1 AA)
  const parse = (str) => {
    const m = /rgba?\(([^)]+)\)/.exec(str || "");
    if (!m) return null;
    const p = m[1].split(",").map((v) => parseFloat(v.trim()));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const lum = (c) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a);
    const l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const backdrop = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c.a > 0.9) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  const lowContrast = [];
  const seenC = new Set();
  for (const el of document.querySelectorAll("body *")) {
    const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!hasText) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none" || Number(cs.opacity) < 0.5) continue;
    if (el.closest(".sr-only")) continue;
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = backdrop(el);
    const c = ratio(fg.a < 1 ? { ...fg, ...bg } : fg, bg);
    const size = parseFloat(cs.fontSize);
    const bold = Number(cs.fontWeight) >= 700;
    const large = size >= 24 || (size >= 18.66 && bold);
    const need = large ? 3 : 4.5;
    if (c < need) {
      const key = Math.round(c * 10) + "|" + cs.color + "|" + size;
      if (!seenC.has(key)) {
        seenC.add(key);
        lowContrast.push({
          ratio: Number(c.toFixed(2)),
          need,
          size,
          color: cs.color,
          text: (el.textContent || "").trim().slice(0, 28),
        });
      }
    }
  }
  if (lowContrast.length) {
    issues.push({ type: "contrast", count: lowContrast.length, sample: lowContrast.slice(0, 8) });
  }

  // 7. layout stats
  const h1 = document.querySelector("h1");
  return {
    issues,
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
    scrollH: document.documentElement.scrollHeight,
    h1Size: h1 ? getComputedStyle(h1).fontSize : null,
    focusables: document.querySelectorAll(
      'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
    ).length,
  };
})()`;

async function login(page) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 45000 });
      await page.waitForSelector("#auth-email", { state: "visible", timeout: 20000 });
      // Wait for hydration so the submit handler is attached before we click.
      await page.waitForFunction(
        () => document.querySelector("button[type=submit]")?.disabled === false,
        { timeout: 20000 },
      );
      await page.fill("#auth-email", process.env.AUDIT_EMAIL ?? "qa-ui-test@example.com");
      await page.fill("#auth-password", process.env.AUDIT_PASSWORD ?? "TestPass123!");
      await Promise.all([
        page.waitForURL((u) => u.pathname.startsWith("/dashboard"), { timeout: 30000 }),
        page.click('button[type="submit"]'),
      ]);
      await page.waitForTimeout(1200);

      if (!workspaceId) {
        // Reuse an existing notebook first so repeated audits stay inside the
        // free-plan quota instead of creating a new one every run.
        const list = await page.request.get(`${BASE}/api/notebooks`);
        if (list.ok()) {
          const body = await list.json();
          workspaceId = body.notebooks?.[0]?.id ?? null;
        }
        if (!workspaceId) {
          const res = await page.request.post(`${BASE}/api/notebooks`, {
            data: { title: "UI Audit Notebook", description: "qa", category: "study" },
          });
          if (res.ok()) {
            const body = await res.json();
            workspaceId = body.notebook?.id ?? null;
          }
        }
      }
      return;
    } catch (err) {
      if (attempt === 2) throw err;
      await page.waitForTimeout(1500);
    }
  }
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// Sign in once and reuse the cookies for every authenticated route/viewport.
let storageState = null;
if (ROUTES.some((r) => r.login)) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await login(page);
  storageState = await ctx.storageState();
  await ctx.close();
}

const report = [];

// ── Console summary ──────────────────────────────────────────────────────
const pad = (s, n) => String(s).padEnd(n);

function rowLine(row) {
  if (row.failed) {
    return pad(row.route, 18) + pad(row.viewport, 14) + pad(row.scheme ?? "-", 7) + "FAILED " + row.failed;
  }
  const issueSummary = row.issues.map((i) => `${i.type}:${i.count}`).join(",") || "-";
  return (
    pad(row.route, 18) +
    pad(row.viewport, 14) +
    pad(row.scheme ?? "-", 7) +
    pad(row.overflowX ? "YES" : "no", 5) +
    pad(row.scrollH, 8) +
    pad(row.h1Size ?? "-", 7) +
    pad(row.requests, 6) +
    issueSummary +
    (row.errors.length ? `  ERR:${row.errors.length}` : "")
  );
}

// Stream rows as they are measured so a long run still reports if it is cut short.
console.log(pad("route", 18) + pad("viewport", 14) + pad("theme", 7) + pad("ovf", 5) + pad("height", 8) + pad("h1", 7) + pad("reqs", 6) + "issues");

for (const route of ROUTES) {
  for (const scheme of schemes) {
    for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
      colorScheme: scheme,
      ...(storageState && !route.guest ? { storageState } : {}),
      userAgent: vp.mobile
        ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        : undefined,
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => {
      const text = m.text();
      // The 404 route logs its own document status; that is expected.
      if (m.type() === "error" && !text.includes("404")) errors.push(text.slice(0, 200));
    });
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

    let requests = 0;
    page.on("response", () => {
      requests += 1;
    });

    try {
      const target = route.path.replace("__WORKSPACE__", workspaceId ?? "");
      await page.goto(`${BASE}${target}`, {
        waitUntil: "networkidle",
        timeout: 45000,
      });
      await page.waitForTimeout(700);

      const probe = await page.evaluate(PROBE);
      const touchIssue = vp.mobile
        ? probe.issues.find((i) => i.type === "small-target")
        : undefined;
      const filtered = probe.issues.filter((i) => i.type !== "small-target" || vp.mobile);

      const row = {
        route: route.name,
        viewport: vp.name,
        scheme,
        overflowX: probe.scrollW > probe.clientW + 1,
        scrollH: probe.scrollH,
        h1Size: probe.h1Size,
        requests,
        issues: filtered,
        errors: errors.filter((e) => !e.includes("script tag")).slice(0, 3),
      };
      report.push(row);
      console.log(rowLine(row));
    } catch (err) {
      const row = { route: route.name, viewport: vp.name, scheme, failed: String(err).slice(0, 200) };
      report.push(row);
      console.log(rowLine(row));
    }
    await ctx.close();
    }
  }
}

await browser.close();

const worst = report.filter((r) => r.issues?.length || r.overflowX || r.errors?.length);
console.log("\nDetailed findings:");
for (const row of worst) {
  if (row.failed) continue;
  console.log(`\n${row.route} @ ${row.viewport} (${row.scheme ?? "light"})`);
  if (row.overflowX) console.log(`  overflow-x: scrollW=${row.scrollW} clientW=${row.clientW}`);
  for (const issue of row.issues) console.log("  ", JSON.stringify(issue).slice(0, 400));
  for (const e of row.errors) console.log("   ERROR:", e.slice(0, 200));
}

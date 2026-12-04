import { tool } from "ai";
import type { ToolSet } from "ai";
import { z } from "zod";
import { runBrowserAgentStep, type BrowserTaskResult, type BrowserTaskSessionInfo } from "@/lib/browser/agent-task";
import { parseHttpUrl, UnsafeUrlError } from "@/lib/browser/safe-url";

export interface BrowserToolContext {
  userId: string;
  /** Called as soon as a live session exists so the UI can render it. */
  onSession?: (info: BrowserTaskSessionInfo & { runId?: string; goal?: string }) => void;
  maxSeconds?: number;
  pauseWhen?: string;
}

export interface BrowserToolOutput {
  ok: boolean;
  kind: "browser";
  status: string;
  sessionId?: string;
  liveViewUrl?: string;
  needsTakeControl?: boolean;
  excerpt?: string;
  result?: string;
  runId?: string;
  url?: string;
  error?: string;
}

function normalize(
  outcome: BrowserTaskResult,
  extra: { url?: string; goal?: string } = {},
): BrowserToolOutput {
  return {
    ok: outcome.ok,
    kind: "browser",
    status: outcome.status ?? "unknown",
    sessionId: outcome.sessionId,
    liveViewUrl: outcome.liveViewUrl,
    needsTakeControl: outcome.needsTakeControl,
    excerpt: outcome.result.slice(0, 5000),
    result: outcome.result,
    runId: outcome.runId,
    url: extra.url,
    error: outcome.ok ? undefined : outcome.result,
  };
}

function validateUrl(raw: string): string | null {
  try {
    return parseHttpUrl(raw).toString();
  } catch (err) {
    return err instanceof UnsafeUrlError ? null : null;
  }
}

/**
 * Browser tools for the agent. Each call delegates one bounded step to a
 * Browserbase Agent run (with a safe plain-fetch fallback when Browserbase is
 * not configured), then returns a live-view handle the drawer can render.
 */
export function buildBrowserTools(ctx: BrowserToolContext): ToolSet {
  let lastUrl: string | undefined;
  let lastSessionId: string | undefined;
  let lastLiveViewUrl: string | undefined;
  let lastRunId: string | undefined;

  const step = async (
    task: string,
    extra: { url?: string; goal?: string } = {},
  ): Promise<BrowserToolOutput> => {
    const outcome = await runBrowserAgentStep(ctx.userId, task, {
      maxSeconds: ctx.maxSeconds ?? 55,
      pauseWhen: ctx.pauseWhen,
      onSession: (info) => {
        lastSessionId = info.sessionId;
        lastLiveViewUrl = info.liveViewUrl;
        ctx.onSession?.({ ...info, goal: extra.goal });
      },
    });
    lastSessionId = outcome.sessionId ?? lastSessionId;
    lastLiveViewUrl = outcome.liveViewUrl ?? lastLiveViewUrl;
    lastRunId = outcome.runId ?? lastRunId;
    return normalize(outcome, extra);
  };

  const remember = (output: BrowserToolOutput, url?: string): void => {
    if (url) lastUrl = url;
    if (output.sessionId) lastSessionId = output.sessionId;
    if (output.liveViewUrl) lastLiveViewUrl = output.liveViewUrl;
    if (output.runId) lastRunId = output.runId;
  };

  return {
    browse_web: tool({
      description:
        "Research the live web. Give a URL to open it, or just a goal to let the browser agent search. " +
        "Returns a concise excerpt of the page plus a live-view URL when a cloud browser session exists. " +
        "If the result says needsTakeControl, stop and ask the user to sign in / solve the CAPTCHA in the preview.",
      inputSchema: z.object({
        url: z.string().url().max(2000).optional(),
        goal: z.string().min(3).max(400),
      }),
      execute: async ({ url, goal }) => {
        const safeUrl = url ? validateUrl(url) : null;
        if (url && !safeUrl) {
          return {
            ok: false,
            kind: "browser" as const,
            status: "invalid_url",
            error: "Only public http/https URLs are allowed.",
          };
        }
        const task = safeUrl
          ? `Open ${safeUrl} and ${goal}. Return the page title, the key facts and any dates or numbers that matter.`
          : `${goal}. Search the web if needed, open the most relevant result, and return the key facts with the source URL.`;
        const output = await step(task, { url: safeUrl ?? undefined, goal });
        remember(output, safeUrl ?? undefined);
        return output;
      },
    }),

    browser_open: tool({
      description:
        "Open a URL in the cloud browser and keep a live view for the user. Use for sites that block plain fetches.",
      inputSchema: z.object({
        url: z.string().url().max(2000),
        goal: z.string().max(300).default("describe what is on the page"),
      }),
      execute: async ({ url, goal }) => {
        const safeUrl = validateUrl(url);
        if (!safeUrl) {
          return {
            ok: false,
            kind: "browser" as const,
            status: "invalid_url",
            error: "Only public http/https URLs are allowed.",
          };
        }
        const output = await step(
          `Open ${safeUrl} and ${goal}. Return the page title and a short summary of the visible content.`,
          { url: safeUrl, goal },
        );
        remember(output, safeUrl);
        return output;
      },
    }),

    browser_act: tool({
      description:
        "Perform one natural-language action on the page currently open in the cloud browser " +
        "(for example 'click the login button', 'fill the email field with ...'). Avoid guessing raw selectors.",
      inputSchema: z.object({
        instruction: z.string().min(3).max(400),
      }),
      execute: async ({ instruction }) => {
        const task = lastUrl
          ? `On the page ${lastUrl}, ${instruction}. Report what changed and any error shown on the page.`
          : `${instruction}. Open the relevant page first if required, then report the result.`;
        const output = await step(task);
        remember(output);
        return output;
      },
    }),

    browser_click: tool({
      description: "Click something on the current page described in natural language.",
      inputSchema: z.object({
        target: z.string().min(1).max(200),
      }),
      execute: async ({ target }) => {
        const task = lastUrl
          ? `On the page ${lastUrl}, click "${target}". Report whether it worked and what happened next.`
          : `Click "${target}" on the relevant page. Report what happened.`;
        const output = await step(task);
        remember(output);
        return output;
      },
    }),

    browser_fill: tool({
      description:
        "Fill a form field on the current page. Never pass passwords, OTPs or API keys — hand control to the user instead.",
      inputSchema: z.object({
        field: z.string().min(1).max(160),
        value: z.string().max(500),
      }),
      execute: async ({ field, value }) => {
        if (/password|otp|2fa|api[-_ ]?key|secret|token/i.test(`${field} ${value}`)) {
          return {
            ok: false,
            kind: "browser" as const,
            status: "needs_human",
            needsTakeControl: true,
            error: "Sensitive fields must be filled by the user via Take Control.",
            sessionId: lastSessionId,
            liveViewUrl: lastLiveViewUrl,
            runId: lastRunId,
          };
        }
        const task = lastUrl
          ? `On the page ${lastUrl}, fill the "${field}" field with "${value}". Do not submit the form.`
          : `Fill the "${field}" field with "${value}" on the relevant page.`;
        const output = await step(task);
        remember(output);
        return output;
      },
    }),

    browser_scroll: tool({
      description: "Scroll the current page to see more content.",
      inputSchema: z.object({
        direction: z.enum(["down", "up", "top", "bottom"]).default("down"),
        amount: z.enum(["one_screen", "several_screens"]).default("one_screen"),
      }),
      execute: async ({ direction, amount }) => {
        const task = `Scroll ${direction} by ${amount.replace(/_/g, " ")} on the current page and summarise the newly visible content.`;
        const output = await step(task);
        remember(output);
        return output;
      },
    }),

    browser_extract: tool({
      description:
        "Extract specific information from the current page (or the given URL): facts, tables, prices, dates, contact details.",
      inputSchema: z.object({
        instruction: z.string().min(3).max(400),
        url: z.string().url().max(2000).optional(),
      }),
      execute: async ({ instruction, url }) => {
        const safeUrl = url ? validateUrl(url) : null;
        if (url && !safeUrl) {
          return {
            ok: false,
            kind: "browser" as const,
            status: "invalid_url",
            error: "Only public http/https URLs are allowed.",
          };
        }
        const target = safeUrl ?? lastUrl;
        const task = target
          ? `Go to ${target} and extract ${instruction}. Return the extracted data in a compact readable form with the source URL.`
          : `Find a page containing ${instruction}, then extract it. Return the extracted data with the source URL.`;
        const output = await step(task, { url: safeUrl ?? undefined });
        remember(output, safeUrl ?? undefined);
        return output;
      },
    }),
  };
}

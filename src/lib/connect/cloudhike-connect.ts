import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { connections } from "@/db/schema";
import { AppError } from "@/lib/errors";
import {
  getCloudHikeClientId,
  getEnv,
  isCloudHikeConnectConfigured,
} from "@/lib/env";
import { decryptToken, encryptToken } from "@/lib/connect/token-crypto";
import {
  buildServiceRows,
  summarizeServices,
  type ServiceFacts,
  type ServiceRow,
  type ServiceStatus,
} from "@/lib/connect/service-status";
import { log } from "@/lib/log";

export const CONNECT_STATE_COOKIE = "pan_connect_state";
export const CONNECT_STATE_MAX_AGE_SECONDS = 10 * 60;

export type CloudHikeConnectionRow = typeof connections.$inferSelect;

export interface ConnectStatusPayload {
  configured: boolean;
  connected: boolean;
  projectName: string | null;
  projectId: string | null;
  accountEmail: string | null;
  connectedAt: string | null;
  lastCheckedAt: string | null;
  services: ServiceRow[];
  overall: ServiceStatus;
  byoUnlocked: boolean;
  message?: string;
}

export function isConnectConfigured(): boolean {
  return isCloudHikeConnectConfigured();
}

export function assertConnectConfigured(): void {
  if (!isConnectConfigured()) {
    throw new AppError({
      code: "CONNECT_NOT_CONFIGURED",
      status: 503,
      messageBn:
        "CloudHike Connect এখনো কনফিগার করা হয়নি। CLOUDHIKE_CLIENT_ID ও CLOUDHIKE_CLIENT_SECRET সেট করুন।",
      messageEn:
        "CloudHike Connect is not configured. Set CLOUDHIKE_CLIENT_ID and CLOUDHIKE_CLIENT_SECRET.",
    });
  }
}

function env() {
  return getEnv();
}

export function callbackUrl(): string {
  return `${env().APP_URL.replace(/\/$/, "")}/api/connect/callback`;
}

/** Builds the CloudHike consent URL the browser is redirected to. */
export function buildAuthorizeUrl(state: string): string {
  assertConnectConfigured();
  const e = env();
  const clientId = getCloudHikeClientId(e);
  if (!clientId) {
    throw new AppError({
      code: "CONNECT_NOT_CONFIGURED",
      status: 503,
      messageBn: "CLOUDHIKE_CLIENT_ID সেট করা নেই।",
      messageEn: "CLOUDHIKE_CLIENT_ID is not set.",
    });
  }
  const url = new URL(e.CLOUDHIKE_CONNECT_URL);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", callbackUrl());
  url.searchParams.set("state", state);
  return url.toString();
}

export function newConnectState(): string {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
}

/* ─────────────────────────── token exchange ─────────────────────────── */

const TokenResponseSchema = z
  .object({
    access_token: z.string().min(1),
    token_type: z.string().optional(),
    mcp_url: z.string().url().optional(),
    api_url: z.string().url().optional(),
  })
  .passthrough();

const ProjectSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().optional(),
  })
  .passthrough();

const ProjectsResponseSchema = z.union([
  z.array(ProjectSchema),
  z.object({ projects: z.array(ProjectSchema) }).passthrough(),
]);

/** Normalises the three shapes CloudHike's env endpoint may return. */
function normalizeEnvResponse(value: unknown): Record<string, string> {
  const direct = z.record(z.string(), z.string()).safeParse(value);
  if (direct.success) return direct.data;

  const wrapped = z
    .object({ env: z.record(z.string(), z.string()) })
    .passthrough()
    .safeParse(value);
  if (wrapped.success) return wrapped.data.env;

  const variables = z
    .object({
      variables: z.array(
        z.object({ key: z.string(), value: z.string() }).passthrough(),
      ),
    })
    .passthrough()
    .safeParse(value);
  if (variables.success) {
    return Object.fromEntries(variables.data.variables.map((row) => [row.key, row.value]));
  }

  throw new Error("Unexpected CloudHike env response");
}

const MeSchema = z
  .object({ email: z.string().optional(), user: z.object({ email: z.string().optional() }).optional() })
  .passthrough();

const AI_BASE_URL_KEYS = ["AI_BASE_URL", "OPENAI_BASE_URL", "AI_GATEWAY_URL"] as const;
const AI_KEY_KEYS = ["AI_API_KEY", "OPENAI_API_KEY", "AI_GATEWAY_KEY"] as const;

async function jsonRequest<T>(
  url: string,
  init: RequestInit,
  parse: (value: unknown) => T,
  code: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AppError({
      code,
      status: 502,
      messageBn: "CloudHike-এ সংযোগ করা যাচ্ছে না। আবার চেষ্টা করুন।",
      messageEn: "Could not reach CloudHike.",
    });
  }

  if (!response.ok) {
    throw new AppError({
      code,
      status: 502,
      messageBn: `CloudHike অনুরোধ ব্যর্থ হয়েছে (${response.status})।`,
      messageEn: `CloudHike request failed (${response.status}).`,
    });
  }

  const raw: unknown = await response.json().catch(() => null);
  try {
    return parse(raw);
  } catch {
    throw new AppError({
      code,
      status: 502,
      messageBn: "CloudHike থেকে অপ্রত্যাশিত উত্তর এসেছে।",
      messageEn: "CloudHike returned an unexpected response.",
    });
  }
}

export interface ExchangedToken {
  accessToken: string;
  apiUrl: string;
  mcpUrl: string;
}

export async function exchangeCode(code: string): Promise<ExchangedToken> {
  assertConnectConfigured();
  const e = env();
  const clientId = getCloudHikeClientId(e);
  if (!clientId || !e.CLOUDHIKE_CLIENT_SECRET) {
    throw new AppError({
      code: "CONNECT_NOT_CONFIGURED",
      status: 503,
      messageBn: "CloudHike ক্লায়েন্ট আইডি/সিক্রেট সেট করা নেই।",
      messageEn: "CloudHike client id/secret is not set.",
    });
  }

  const parsed = await jsonRequest(
    e.CLOUDHIKE_TOKEN_URL,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        code,
        redirect_uri: callbackUrl(),
        client_id: clientId,
        client_secret: e.CLOUDHIKE_CLIENT_SECRET,
      }),
    },
    (value) => TokenResponseSchema.parse(value),
    "CONNECT_TOKEN_EXCHANGE_FAILED",
  );

  return {
    accessToken: parsed.access_token,
    apiUrl: (parsed.api_url ?? e.CLOUDHIKE_API_URL).replace(/\/$/, ""),
    mcpUrl: parsed.mcp_url ?? e.CLOUDHIKE_MCP_URL,
  };
}

async function fetchProjects(accessToken: string, apiUrl: string) {
  const parsed = await jsonRequest(
    `${apiUrl}/projects`,
    { headers: { authorization: `Bearer ${accessToken}` } },
    (value) => ProjectsResponseSchema.parse(value),
    "CONNECT_PROJECTS_FAILED",
  );
  const list = Array.isArray(parsed) ? parsed : parsed.projects;
  return list.map((project) => ({ id: project.id, name: project.name ?? null }));
}

async function fetchProjectEnv(
  accessToken: string,
  apiUrl: string,
  projectId: string,
): Promise<Record<string, string>> {
  try {
    return await jsonRequest(
      `${apiUrl}/projects/${projectId}/env`,
      { headers: { authorization: `Bearer ${accessToken}` } },
      normalizeEnvResponse,
      "CONNECT_ENV_FAILED",
    );
  } catch {
    // Reading .env needs a scope some workspaces do not grant; degrading is fine.
    return {};
  }
}

async function fetchAccountEmail(accessToken: string, apiUrl: string): Promise<string | null> {
  try {
    const parsed = await jsonRequest(
      `${apiUrl}/me`,
      { headers: { authorization: `Bearer ${accessToken}` } },
      (value) => MeSchema.parse(value),
      "CONNECT_ME_FAILED",
    );
    return parsed.user?.email ?? parsed.email ?? null;
  } catch {
    return null;
  }
}

/* ─────────────────────────── service scan ─────────────────────────── */

function factsFromEnv(
  overrides: {
    database?: boolean;
    auth?: boolean;
    storage?: boolean;
    ai?: boolean;
    jobs?: boolean;
  } = {},
): Omit<ServiceFacts, "connected" | "snapshot"> {
  const e = env();
  return {
    database: overrides.database ?? Boolean(e.DATABASE_URL),
    auth: overrides.auth ?? Boolean(e.AUTH_SECRET),
    storage: overrides.storage ?? Boolean(e.S3_ENDPOINT && e.S3_BUCKET),
    ai: overrides.ai ?? Boolean((e.AI_BASE_URL && e.AI_API_KEY) || e.ANTHROPIC_API_KEY),
    jobs: overrides.jobs ?? Boolean(e.JOBS_API_URL && e.JOBS_API_KEY),
    browserbase: Boolean(e.BROWSERBASE_API_KEY && e.BROWSERBASE_PROJECT_ID),
    stripe: Boolean(e.STRIPE_SECRET_KEY),
    google: Boolean(e.GOOGLE_CLIENT_ID && e.GOOGLE_CLIENT_SECRET),
  };
}

function servicesSnapshot(rows: ServiceRow[]): Record<string, { status: ServiceStatus; checkedAt: string }> {
  const now = new Date().toISOString();
  return Object.fromEntries(
    rows.map((row) => [row.id, { status: row.status, checkedAt: now }]),
  );
}

export function factsFromConnection(
  connection: CloudHikeConnectionRow | null,
  envOverrides: { database?: boolean; auth?: boolean; storage?: boolean; ai?: boolean; jobs?: boolean } = {},
): ServiceFacts {
  const base = factsFromEnv(envOverrides);
  return {
    ...base,
    connected: Boolean(connection && connection.status === "active"),
    snapshot: connection?.services ?? null,
  };
}

export async function getConnectionRow(userId: string): Promise<CloudHikeConnectionRow | null> {
  const [row] = await getDb()
    .select()
    .from(connections)
    .where(and(eq(connections.userId, userId), eq(connections.provider, "cloudhike")))
    .limit(1);
  return row ?? null;
}

/** Masked/safe status for the API and dashboard — never includes tokens. */
export async function getConnectStatus(userId: string): Promise<ConnectStatusPayload> {
  const configured = isConnectConfigured();
  const connection = await getConnectionRow(userId);
  const connected = Boolean(connection && connection.status === "active");
  const facts = factsFromConnection(connection);
  const services = buildServiceRows(facts);

  return {
    configured,
    connected,
    projectName: connection?.projectName ?? null,
    projectId: connection?.projectId ?? null,
    accountEmail: connection?.accountEmail ?? null,
    connectedAt: connection?.connectedAt?.toISOString() ?? null,
    lastCheckedAt: connection?.lastCheckedAt?.toISOString() ?? null,
    services,
    overall: summarizeServices(services),
    byoUnlocked: connected,
    ...(configured
      ? {}
      : {
          message:
            "CloudHike Connect is not configured on this deployment. Ask the admin to set CLOUDHIKE_CLIENT_ID and CLOUDHIKE_CLIENT_SECRET.",
        }),
  };
}

/**
 * Exchanges an OAuth code, stores the encrypted token and scans the user's
 * workspace to resolve the project id/name and AI credentials.
 */
export async function completeConnection(userId: string, code: string): Promise<CloudHikeConnectionRow> {
  const token = await exchangeCode(code);
  const projects = await fetchProjects(token.accessToken, token.apiUrl);
  const project = projects[0] ?? null;
  const projectEnv = project ? await fetchProjectEnv(token.accessToken, token.apiUrl, project.id) : {};
  const accountEmail = await fetchAccountEmail(token.accessToken, token.apiUrl);

  const aiBaseUrl =
    AI_BASE_URL_KEYS.map((key) => projectEnv[key]).find((value) => Boolean(value)) ?? null;
  const aiApiKey =
    AI_KEY_KEYS.map((key) => projectEnv[key]).find((value) => Boolean(value)) ?? null;

  // Derive readiness from the user's own project .env rather than assuming a
  // created project already has every service deployed.
  const tempFact: ServiceFacts = {
    ...factsFromEnv({
      database: Boolean(projectEnv.DATABASE_URL),
      auth: Boolean(projectEnv.AUTH_SECRET),
      storage: Boolean(projectEnv.S3_ENDPOINT && projectEnv.S3_BUCKET),
      ai: Boolean(aiBaseUrl && aiApiKey),
      jobs: Boolean(projectEnv.JOBS_API_URL && projectEnv.JOBS_API_KEY),
    }),
    connected: true,
    snapshot: null,
  };
  const services = servicesSnapshot(buildServiceRows(tempFact));

  const db = getDb();
  const [existing] = await db
    .select()
    .from(connections)
    .where(and(eq(connections.userId, userId), eq(connections.provider, "cloudhike")))
    .limit(1);

  const row = {
    userId,
    provider: "cloudhike",
    accessTokenEnc: encryptToken(token.accessToken),
    projectId: project?.id ?? null,
    projectName: project?.name ?? null,
    accountEmail,
    aiBaseUrl,
    aiKeyEnc: aiApiKey ? encryptToken(aiApiKey) : null,
    services,
    status: "active",
    lastCheckedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(connections)
      .set(row)
      .where(eq(connections.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db
    .insert(connections)
    .values({ id: crypto.randomUUID(), ...row })
    .returning();
  return created;
}

/**
 * Re-reads the stored token (decrypted server-side only) and refreshes the
 * service snapshot. Used by `GET /api/connect/status?refresh=1` and "Test connection".
 */
export async function refreshConnection(
  userId: string,
): Promise<ConnectStatusPayload> {
  const connection = await getConnectionRow(userId);
  if (!connection || connection.status !== "active") {
    return getConnectStatus(userId);
  }

  let token: string;
  try {
    token = decryptToken(connection.accessTokenEnc);
  } catch {
    await markConnectionError(connection.id);
    return getConnectStatus(userId);
  }

  try {
    const apiUrl = env().CLOUDHIKE_API_URL.replace(/\/$/, "");
    const projects = await fetchProjects(token, apiUrl);
    const project =
      projects.find((item) => item.id === connection.projectId) ?? projects[0] ?? null;
    const projectEnv = project ? await fetchProjectEnv(token, apiUrl, project.id) : {};
    const aiBaseUrl =
      AI_BASE_URL_KEYS.map((key) => projectEnv[key]).find((value) => Boolean(value)) ??
      connection.aiBaseUrl;
    const aiApiKey = AI_KEY_KEYS.map((key) => projectEnv[key]).find((value) => Boolean(value));

    const facts: ServiceFacts = {
      ...factsFromEnv({
        database: Boolean(projectEnv.DATABASE_URL),
        auth: Boolean(projectEnv.AUTH_SECRET),
        storage: Boolean(projectEnv.S3_ENDPOINT && projectEnv.S3_BUCKET),
        ai: Boolean(aiBaseUrl && (aiApiKey || connection.aiKeyEnc)),
        jobs: Boolean(projectEnv.JOBS_API_URL && projectEnv.JOBS_API_KEY),
      }),
      connected: true,
      snapshot: connection.services,
    };
    const services = servicesSnapshot(buildServiceRows(facts));

    await getDb()
      .update(connections)
      .set({
        projectId: project?.id ?? connection.projectId,
        projectName: project?.name ?? connection.projectName,
        aiBaseUrl,
        ...(aiApiKey ? { aiKeyEnc: encryptToken(aiApiKey) } : {}),
        services,
        status: "active",
        lastCheckedAt: new Date(),
      })
      .where(eq(connections.id, connection.id));
  } catch (err) {
    log.warn("CloudHike connection refresh failed", {
      userId,
      error: err instanceof Error ? err.message : String(err),
    });
    await markConnectionError(connection.id);
  }

  return getConnectStatus(userId);
}

async function markConnectionError(connectionId: string): Promise<void> {
  await getDb()
    .update(connections)
    .set({ status: "error", lastCheckedAt: new Date() })
    .where(eq(connections.id, connectionId));
}

/** Revokes local access. The user should also revoke the app in CloudHike settings. */
export async function disconnectConnection(userId: string): Promise<void> {
  const connection = await getConnectionRow(userId);
  if (!connection) return;
  await getDb()
    .update(connections)
    .set({
      status: "revoked",
      accessTokenEnc: "",
      aiBaseUrl: null,
      aiKeyEnc: null,
      services: {},
      lastCheckedAt: new Date(),
    })
    .where(eq(connections.id, connection.id));
}

/**
 * Decrypts the user's own AI gateway credentials when a BYO connection is
 * active. Returns null when not connected — callers fall back to the platform
 * gateway. Never sends these values to the browser.
 */
export async function getUserAiCredentials(
  userId: string,
): Promise<{ baseUrl: string; apiKey: string } | null> {
  const connection = await getConnectionRow(userId);
  if (!connection || connection.status !== "active" || !connection.aiBaseUrl || !connection.aiKeyEnc) {
    return null;
  }
  try {
    return {
      baseUrl: connection.aiBaseUrl,
      apiKey: decryptToken(connection.aiKeyEnc),
    };
  } catch {
    return null;
  }
}

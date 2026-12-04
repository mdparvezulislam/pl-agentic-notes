import "server-only";
import { getEnv, type ServerEnv } from "@/lib/env";
import { log } from "@/lib/log";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface SendEmailResult {
  sent: boolean;
  /** Machine-readable reason when `sent` is false. Never shown raw to users. */
  error?: "EMAIL_NOT_CONFIGURED" | "PROVIDER_ERROR" | "NETWORK_ERROR";
}

/**
 * Transactional email is optional. Both CloudHike Email (`EMAIL_API_URL` +
 * `EMAIL_API_KEY`) and Resend (`RESEND_API_KEY`) speak the same JSON shape we
 * need, so one sender covers both without a new dependency.
 */
export function isEmailConfigured(env: ServerEnv = getEnv()): boolean {
  return Boolean((env.EMAIL_API_URL && env.EMAIL_API_KEY) || env.RESEND_API_KEY);
}

export function emailProviderLabel(env: ServerEnv = getEnv()): "cloudhike" | "resend" | null {
  if (env.EMAIL_API_URL && env.EMAIL_API_KEY) return "cloudhike";
  if (env.RESEND_API_KEY) return "resend";
  return null;
}

export function defaultEmailFrom(env: ServerEnv = getEnv()): string {
  return env.EMAIL_FROM ?? "PL Agentic Notebook <no-reply@localhost>";
}

export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const env = getEnv();
  const provider = emailProviderLabel(env);
  if (!provider) return { sent: false, error: "EMAIL_NOT_CONFIGURED" };

  const endpoint =
    provider === "resend" ? "https://api.resend.com/emails" : (env.EMAIL_API_URL as string);
  const apiKey = provider === "resend" ? (env.RESEND_API_KEY as string) : (env.EMAIL_API_KEY as string);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
        // CloudHike Email also accepts an x-api-key style header.
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        from: defaultEmailFrom(env),
        to: [input.to],
        subject: input.subject,
        html: input.html,
        ...(input.text ? { text: input.text } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      log.warn("Transactional email rejected", {
        provider,
        to: input.to,
        status: response.status,
      });
      return { sent: false, error: "PROVIDER_ERROR" };
    }
    return { sent: true };
  } catch (err) {
    log.warn("Transactional email failed", {
      provider,
      to: input.to,
      error: err instanceof Error ? err.message : String(err),
    });
    return { sent: false, error: "NETWORK_ERROR" };
  }
}

/**
 * Email clients do not support CSS custom properties, so the inline colours in
 * this template mirror `src/styles/tokens.css` (paper / ink / accent / line).
 */
export function buildResetPasswordEmail(url: string): { subject: string; html: string; text: string } {
  const escaped = url.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return {
    subject: "Reset your PL Agentic Notebook password",
    text: [
      "We received a request to reset your PL Agentic Notebook password.",
      `Reset within the next hour: ${url}`,
      "If you did not request this you can safely ignore this email.",
    ].join("\n"),
    html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#fbf7ee;padding:24px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1b1712;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6ddce;border-radius:16px;">
      <tr>
        <td style="padding:24px;">
          <p style="margin:0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#7a7064;">PL Agentic Notebook</p>
          <h1 style="margin:12px 0 0;font-size:20px;line-height:1.35;">Reset your password</h1>
          <p style="margin:12px 0 0;font-size:14px;line-height:1.7;color:#4a4239;">We received a request to reset your password. This link is valid for one hour.</p>
          <p style="margin:20px 0 0;">
            <a href="${escaped}" style="display:inline-block;background:#d98324;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 20px;border-radius:10px;">Choose a new password</a>
          </p>
          <p style="margin:20px 0 0;font-size:12px;line-height:1.7;color:#7a7064;">If the button does not work, copy this link:<br /><span style="word-break:break-all;color:#4a4239;">${escaped}</span></p>
          <p style="margin:16px 0 0;font-size:12px;line-height:1.7;color:#7a7064;">If you did not request this, you can safely ignore this email.</p>
        </td>
      </tr>
    </table>
  </body>
</html>`,
  };
}

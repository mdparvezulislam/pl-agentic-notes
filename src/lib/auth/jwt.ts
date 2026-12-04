import { SignJWT, jwtVerify } from "jose";

export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days
export const SESSION_COOKIE = "pln_session";

export type SessionClaims = {
  /** Local user id (same as the CloudHike user id). */
  uid: string;
  /** CloudHike bearer token, kept inside the signed cookie only. */
  ch: string;
};

function encodeSecret(secret: string): Uint8Array {
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be at least 16 characters.");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(
  claims: SessionClaims,
  secret: string,
): Promise<string> {
  return new SignJWT({ uid: claims.uid, ch: claims.ch })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(encodeSecret(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, encodeSecret(secret), {
      algorithms: ["HS256"],
    });
    const uid = payload.uid;
    const ch = payload.ch;
    if (typeof uid !== "string" || typeof ch !== "string" || !uid || !ch) {
      return null;
    }
    return { uid, ch };
  } catch {
    return null;
  }
}

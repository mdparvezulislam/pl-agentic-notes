import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getEnv } from "@/lib/env";

export type StorageProvider = "s3" | "r2";

type ResolvedStorage = {
  provider: StorageProvider;
  client: S3Client;
  bucket: string;
  publicBaseUrl?: string;
};

let cached: ResolvedStorage | null | undefined;

function resolveStorage(): ResolvedStorage | null {
  if (cached !== undefined) return cached;

  const env = getEnv();

  if (
    env.S3_ENDPOINT &&
    env.S3_BUCKET &&
    env.S3_ACCESS_KEY_ID &&
    env.S3_SECRET_ACCESS_KEY
  ) {
    cached = {
      provider: "s3",
      bucket: env.S3_BUCKET,
      client: new S3Client({
        endpoint: env.S3_ENDPOINT,
        region: env.S3_REGION,
        forcePathStyle: true,
        // Presigned browser uploads fail when a checksum is signed into the URL.
        requestChecksumCalculation: "WHEN_REQUIRED",
        credentials: {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        },
      }),
    };
    return cached;
  }

  if (
    env.R2_ACCOUNT_ID &&
    env.R2_BUCKET_NAME &&
    env.R2_ACCESS_KEY_ID &&
    env.R2_SECRET_ACCESS_KEY
  ) {
    cached = {
      provider: "r2",
      bucket: env.R2_BUCKET_NAME,
      publicBaseUrl: env.NEXT_PUBLIC_R2_PUBLIC_URL,
      client: new S3Client({
        region: "auto",
        endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
        forcePathStyle: true,
        requestChecksumCalculation: "WHEN_REQUIRED",
        credentials: {
          accessKeyId: env.R2_ACCESS_KEY_ID,
          secretAccessKey: env.R2_SECRET_ACCESS_KEY,
        },
      }),
    };
    return cached;
  }

  cached = null;
  return null;
}

export function isStorageConfigured(): boolean {
  return resolveStorage() !== null;
}

export function getStorageProvider(): StorageProvider | null {
  return resolveStorage()?.provider ?? null;
}

export async function putObject(params: {
  key: string;
  body: Uint8Array;
  contentType: string;
}): Promise<{ key: string; provider: StorageProvider }> {
  const storage = resolveStorage();
  if (!storage) throw new Error("Object storage is not configured.");

  await storage.client.send(
    new PutObjectCommand({
      Bucket: storage.bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
    }),
  );

  return { key: params.key, provider: storage.provider };
}

export async function getObjectBytes(key: string): Promise<{
  bytes: Uint8Array;
  contentType?: string;
}> {
  const storage = resolveStorage();
  if (!storage) throw new Error("Object storage is not configured.");

  const result = await storage.client.send(
    new GetObjectCommand({ Bucket: storage.bucket, Key: key }),
  );
  if (!result.Body) throw new Error("Object has no body.");

  const bytes = await result.Body.transformToByteArray();
  return { bytes, contentType: result.ContentType };
}

export async function deleteObject(key: string): Promise<void> {
  const storage = resolveStorage();
  if (!storage) return;
  await storage.client.send(
    new DeleteObjectCommand({ Bucket: storage.bucket, Key: key }),
  );
}

/** For direct browser uploads later (Phase 3+). Server-side uploads use putObject. */
export async function presignUpload(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const storage = resolveStorage();
  if (!storage) throw new Error("Object storage is not configured.");

  return getSignedUrl(
    storage.client,
    new PutObjectCommand({
      Bucket: storage.bucket,
      Key: params.key,
      ContentType: params.contentType,
    }),
    { expiresIn: params.expiresInSeconds ?? 900 },
  );
}

export async function presignDownload(
  key: string,
  expiresInSeconds = 3600,
): Promise<string> {
  const storage = resolveStorage();
  if (!storage) throw new Error("Object storage is not configured.");

  return getSignedUrl(
    storage.client,
    new GetObjectCommand({ Bucket: storage.bucket, Key: key }),
    { expiresIn: expiresInSeconds },
  );
}

export function publicObjectUrl(key: string): string | null {
  const storage = resolveStorage();
  if (!storage?.publicBaseUrl) return null;
  return `${storage.publicBaseUrl.replace(/\/+$/, "")}/${key}`;
}

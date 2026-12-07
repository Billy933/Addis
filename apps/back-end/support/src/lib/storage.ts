import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { HTTPException } from 'hono/http-exception';
import { env } from '../config/env';

export const s3 = new S3Client({
  requestHandler: { connectionTimeout: 5000, requestTimeout: 30000 },
  maxAttempts: 2,
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT || undefined,
  forcePathStyle: Boolean(env.S3_ENDPOINT),
  credentials:
    env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
      ? {
          accessKeyId: env.S3_ACCESS_KEY_ID,
          secretAccessKey: env.S3_SECRET_ACCESS_KEY,
        }
      : undefined,
});

export function requireStorage() {
  if (!env.S3_BUCKET || !env.SCAN_URL) {
    throw new HTTPException(503, {
      message:
        'Attachments are unavailable until private storage and scanning are configured',
    });
  }
}

export async function uploadUrl(key: string, contentType: string) {
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: 300 },
  );
}

export async function inspectObject(key: string) {
  return s3.send(new HeadObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

export async function downloadUrl(
  key: string,
  filename: string,
  contentType: string,
) {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      ResponseContentType: contentType,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
    }),
    { expiresIn: 60 },
  );
}

export async function readObject(key: string) {
  return s3.send(new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

export async function deleteObject(key: string) {
  return s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }));
}

export async function storeClean(
  key: string,
  bytes: Uint8Array,
  contentType: string,
) {
  return s3.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: bytes,
      ContentType: contentType,
    }),
  );
}

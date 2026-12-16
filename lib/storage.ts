import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { randomBytes } from "node:crypto";

const globalForS3 = globalThis as typeof globalThis & {
  kreasiWargaS3?: S3Client;
};

function s3Client(): S3Client {
  if (globalForS3.kreasiWargaS3) {
    return globalForS3.kreasiWargaS3;
  }

  const region = process.env.AWS_DEFAULT_REGION;
  if (!region) {
    throw new Error("AWS_DEFAULT_REGION is required for uploaded media.");
  }

  const client = new S3Client({
    region,
    endpoint: process.env.AWS_ENDPOINT || undefined,
    forcePathStyle: process.env.AWS_USE_PATH_STYLE_ENDPOINT !== "false",
    credentials:
      process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
          }
        : undefined,
  });

  globalForS3.kreasiWargaS3 = client;
  return client;
}

function bucketName(): string {
  const bucket = process.env.AWS_BUCKET;
  if (!bucket) {
    throw new Error("AWS_BUCKET is required for uploaded media.");
  }

  return bucket;
}

export function isManagedUploadPath(path: string): boolean {
  return /^(poster|foto|cover)\/(?:[a-f0-9]{32}|[a-f0-9-]{36})\.(jpg|jpeg|png|webp)$/i.test(path);
}

export async function storeUpload(
  file: File,
  folder: "poster" | "foto" | "cover",
): Promise<string> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !["jpg", "jpeg", "png", "webp"].includes(extension)) {
    throw new Error("Format berkas tidak didukung.");
  }

  const key = `${folder}/${randomBytes(16).toString("hex")}.${extension}`;
  await s3Client().send(
    new PutObjectCommand({
      Bucket: bucketName(),
      Key: key,
      Body: Buffer.from(await file.arrayBuffer()),
      ContentLength: file.size,
      ContentType: file.type || "application/octet-stream",
      CacheControl: "private, max-age=3600",
    }),
  );

  return key;
}

export async function readUpload(key: string): Promise<{
  body: Uint8Array;
  contentType: string;
}> {
  if (!isManagedUploadPath(key)) {
    throw new Error("Invalid upload path.");
  }

  const result = await s3Client().send(
    new GetObjectCommand({ Bucket: bucketName(), Key: key }),
  );
  if (!result.Body) {
    throw new Error("The requested upload has no content.");
  }

  return {
    body: await result.Body.transformToByteArray(),
    contentType: result.ContentType ?? "application/octet-stream",
  };
}

export async function deleteUpload(key: string): Promise<void> {
  if (!isManagedUploadPath(key)) {
    throw new Error("Invalid upload path.");
  }

  await s3Client().send(
    new DeleteObjectCommand({ Bucket: bucketName(), Key: key }),
  );
}

export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) {
    return null;
  }

  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  if (isManagedUploadPath(path)) {
    return `/media/${path.split("/").map(encodeURIComponent).join("/")}`;
  }

  return `/${path.replace(/^\/+/, "")}`;
}

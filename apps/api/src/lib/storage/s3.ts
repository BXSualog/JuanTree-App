import type { StorageSaveInput } from "./index";

export async function saveToS3Storage(input: StorageSaveInput): Promise<string> {
  const bucket = process.env.S3_BUCKET;
  const region = process.env.S3_REGION ?? "auto";
  const endpoint = process.env.S3_ENDPOINT;
  const publicBaseUrl = process.env.S3_PUBLIC_BASE_URL;

  if (!bucket) {
    throw new Error("S3_BUCKET is not configured");
  }

  const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");

  const client = new S3Client({
    region,
    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
    credentials: process.env.S3_ACCESS_KEY_ID
      ? {
          accessKeyId: process.env.S3_ACCESS_KEY_ID,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY ?? "",
        }
      : undefined,
  });

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: input.key,
      Body: input.buffer,
      ContentType: input.contentType,
    }),
  );

  if (publicBaseUrl) {
    return `${publicBaseUrl.replace(/\/$/, "")}/${input.key}`;
  }

  if (endpoint) {
    return `${endpoint.replace(/\/$/, "")}/${bucket}/${input.key}`;
  }

  return `https://${bucket}.s3.${region}.amazonaws.com/${input.key}`;
}

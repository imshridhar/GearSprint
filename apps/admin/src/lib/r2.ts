import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import fs from "node:fs";
import path from "node:path";

export interface R2UploadResult {
  url: string;
  key: string;
  storage: "cloudflare_r2" | "local";
  size: number;
  contentType: string;
}

/**
 * Returns an S3Client instance configured for Cloudflare R2 if environment variables are set.
 */
function getR2Client(): { client: S3Client; bucket: string; publicUrl: string } | null {
  const accountId = process.env.R2_ACCOUNT_ID || process.env.CLOUDFLARE_R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;
  const bucket = process.env.R2_BUCKET_NAME || process.env.CLOUDFLARE_R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL || process.env.CLOUDFLARE_R2_PUBLIC_URL || "";

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null;
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return { client, bucket, publicUrl };
}

/**
 * Uploads an image buffer either to Cloudflare R2 or to local public fallback.
 */
export async function uploadImageToR2(
  buffer: Buffer,
  originalFilename: string,
  contentType = "image/jpeg",
  folder = "events/winners"
): Promise<R2UploadResult> {
  const sanitizedName = originalFilename
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const uniqueKey = `${folder}/${Date.now()}-${Math.random().toString(36).substring(2, 8)}-${sanitizedName}`;

  const r2Config = getR2Client();

  if (r2Config) {
    // Upload to Cloudflare R2
    const command = new PutObjectCommand({
      Bucket: r2Config.bucket,
      Key: uniqueKey,
      Body: buffer,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    });

    await r2Config.client.send(command);

    let finalUrl = "";
    if (r2Config.publicUrl) {
      finalUrl = `${r2Config.publicUrl.replace(/\/$/, "")}/${uniqueKey}`;
    } else {
      // Fallback public R2 bucket domain or path
      finalUrl = `https://${r2Config.bucket}.${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${uniqueKey}`;
    }

    return {
      url: finalUrl,
      key: uniqueKey,
      storage: "cloudflare_r2",
      size: buffer.length,
      contentType,
    };
  }

  // Fallback to local storage (e.g. apps/admin/public/uploads/winners and apps/web/public/uploads/winners)
  const localRelative = `uploads/winners/${Date.now()}-${sanitizedName}`;
  const adminUploadDir = path.join(process.cwd(), "public", "uploads", "winners");
  if (!fs.existsSync(adminUploadDir)) {
    fs.mkdirSync(adminUploadDir, { recursive: true });
  }
  const adminFilePath = path.join(process.cwd(), "public", localRelative);
  fs.writeFileSync(adminFilePath, buffer);

  // Also copy to web app public dir so the public site can serve it during local dev
  try {
    const webPublicDir = path.resolve(process.cwd(), "..", "web", "public", "uploads", "winners");
    if (!fs.existsSync(webPublicDir)) {
      fs.mkdirSync(webPublicDir, { recursive: true });
    }
    const webFilePath = path.join(webPublicDir, path.basename(adminFilePath));
    fs.writeFileSync(webFilePath, buffer);
  } catch {
    // Ignore cross-app sync if running in container or isolated directory
  }

  return {
    url: `/${localRelative}`,
    key: uniqueKey,
    storage: "local",
    size: buffer.length,
    contentType,
  };
}

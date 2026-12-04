import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { canWrite } from "@/lib/permissions";
import { uploadImageToR2, type R2UploadResult } from "@/lib/r2";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB per image

function hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  switch (mimeType) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    case "image/gif": {
      const header = buffer.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!canWrite(session)) {
      return NextResponse.json(
        { error: "Forbidden: Write permission required to upload images." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    // Gather all files from 'files' or 'file' field
    const files: File[] = [];
    const filesEntries = formData.getAll("files");
    const fileEntries = formData.getAll("file");

    for (const entry of [...filesEntries, ...fileEntries]) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }

    if (files.length === 0) {
      return NextResponse.json(
        { error: "No image files provided in request." },
        { status: 400 }
      );
    }

    const uploadResults: R2UploadResult[] = [];
    const errors: string[] = [];

    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        errors.push(`File "${file.name}" has unsupported type (${file.type}). Allowed: JPG, PNG, WebP, GIF.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`File "${file.name}" exceeds maximum allowed size of 10MB.`);
        continue;
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (!hasValidImageMagicBytes(buffer, file.type)) {
        errors.push(`File "${file.name}" failed image signature verification.`);
        continue;
      }

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "image";
      const result = await uploadImageToR2(buffer, safeName, file.type, "events/winners");
      uploadResults.push(result);
    }

    if (uploadResults.length === 0) {
      return NextResponse.json(
        { error: "Failed to upload files.", details: errors },
        { status: 400 }
      );
    }

    const urls = uploadResults.map((r) => r.url);
    const storage = uploadResults[0]?.storage || "local";

    return NextResponse.json({
      success: true,
      urls,
      url: urls[0], // convenient for single file callers
      storage,
      results: uploadResults,
      warnings: errors.length > 0 ? errors : undefined,
    });
  } catch (error: any) {
    console.error("[POST /api/upload] Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process image upload." },
      { status: 500 }
    );
  }
}

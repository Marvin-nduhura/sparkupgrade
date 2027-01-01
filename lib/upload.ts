import path from "path";
import fs from "fs/promises";
import { v4 as uuidv4 } from "uuid";

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/bmp"];
const ALLOWED_DOC_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
];
const MAX_SIZE_MB = 10;
const MAX_IMAGE_BASE64_MB = 4;

/**
 * Storage strategy:
 *
 * Fly.io:   Persistent volume at /data — files live forever, served via /api/files
 * Render paid: public/uploads — files live forever
 * Render free: /tmp — files wiped on restart → use base64 in DB for images
 * Local dev: public/uploads — served statically
 */
function getStorageMode(): "volume" | "public" | "tmp_base64" {
  // Fly.io: volume mounted at /data
  if (process.env.FLY_APP_NAME) return "volume";
  // Render paid or any platform with PERSISTENT_DISK=true
  if (process.env.PERSISTENT_DISK === "true") return "public";
  // Production without persistent disk (Render free) → base64 for images
  if (process.env.NODE_ENV === "production") return "tmp_base64";
  // Local dev
  return "public";
}

function getUploadBase(): string {
  const mode = getStorageMode();
  if (mode === "volume") return "/data/uploads";
  if (mode === "tmp_base64") return "/tmp/buildspark-uploads";
  return path.join(process.cwd(), "public", "uploads");
}

function getPublicUrl(subDir: string, filename: string): string {
  const mode = getStorageMode();
  if (mode === "volume" || mode === "tmp_base64") {
    return `/api/files/${subDir}/${filename}`;
  }
  return `/uploads/${subDir}/${filename}`;
}

export async function saveUploadedFile(
  file: File,
  subDir: string,
  allowedTypes: string[] = ALLOWED_DOC_TYPES
): Promise<string> {
  const isAllowed =
    allowedTypes.includes(file.type) ||
    file.type.startsWith("image/") ||
    file.type === "application/octet-stream";

  if (!isAllowed) throw new Error(`File type "${file.type}" is not allowed.`);

  const sizeInMB = file.size / (1024 * 1024);
  if (sizeInMB > MAX_SIZE_MB) {
    throw new Error(`File size ${sizeInMB.toFixed(1)} MB exceeds the ${MAX_SIZE_MB} MB limit.`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const mode = getStorageMode();

  // Render free tier — store small images as base64 in the DB to survive restarts
  if (mode === "tmp_base64" && file.type.startsWith("image/")) {
    if (sizeInMB > MAX_IMAGE_BASE64_MB) {
      throw new Error(`Image size ${sizeInMB.toFixed(1)} MB too large. Max ${MAX_IMAGE_BASE64_MB} MB.`);
    }
    return `data:${file.type};base64,${buffer.toString("base64")}`;
  }

  // Fly.io (volume) or local dev or Render paid — save to disk
  const uploadDir = path.join(getUploadBase(), subDir);
  await fs.mkdir(uploadDir, { recursive: true });

  const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
  const filename = `${uuidv4()}.${ext}`;
  await fs.writeFile(path.join(uploadDir, filename), buffer);

  return getPublicUrl(subDir, filename);
}

export async function deleteUploadedFile(fileUrl: string): Promise<void> {
  try {
    if (!fileUrl || fileUrl.startsWith("data:")) return;
    let filePath: string;
    if (fileUrl.startsWith("/api/files/")) {
      const mode = getStorageMode();
      const base = mode === "volume" ? "/data/uploads" : "/tmp/buildspark-uploads";
      filePath = path.join(base, fileUrl.replace("/api/files/", ""));
    } else if (fileUrl.startsWith("/uploads/")) {
      filePath = path.join(process.cwd(), "public", fileUrl);
    } else {
      return;
    }
    await fs.unlink(filePath);
  } catch {
    // Ignore — file may already be gone
  }
}

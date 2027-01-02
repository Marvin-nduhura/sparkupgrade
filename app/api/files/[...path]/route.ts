export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import fs from "fs/promises";
import path from "path";

function getUploadBase(): string {
  if (process.env.FLY_APP_NAME) return "/data/uploads";
  if (process.env.RENDER === "true" && process.env.PERSISTENT_DISK !== "true") {
    return "/tmp/buildspark-uploads";
  }
  if (process.env.NODE_ENV === "production" && process.env.PERSISTENT_DISK !== "true") {
    return "/tmp/buildspark-uploads";
  }
  return path.join(process.cwd(), "public", "uploads");
}

export async function GET(
  req: NextRequest,
  { params }: { params: { path: string[] } }
) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const filePath = params.path.join("/");

    if (filePath.includes("..") || filePath.includes("~")) {
      return NextResponse.json({ error: "Invalid path" }, { status: 400 });
    }

    const fullPath = path.join(getUploadBase(), filePath);
    const buffer = await fs.readFile(fullPath);

    const ext = filePath.split(".").pop()?.toLowerCase() || "";
    const contentTypes: Record<string, string> = {
      jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png",
      webp: "image/webp", gif: "image/gif", bmp: "image/bmp",
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
    const contentType = contentTypes[ext] || "application/octet-stream";
    const download = req.nextUrl.searchParams.get("download") === "1";
    const filename = path.basename(filePath).replace(/"/g, "");

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=3600",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    if (err.code === "ENOENT") {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

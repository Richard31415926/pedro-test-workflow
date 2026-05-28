import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { AdminRole } from "@prisma/client";

import { handleApiError, requireAdminRoleWriteApi } from "@/lib/api";
import { getAppSettings, updateAppSettings } from "@/lib/app-settings";

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

function extensionForMimeType(mimeType: string) {
  if (mimeType === "image/png") return ".png";
  if (mimeType === "image/jpeg") return ".jpg";
  if (mimeType === "image/webp") return ".webp";
  if (mimeType === "image/svg+xml") return ".svg";
  return null;
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdminRoleWriteApi(request, AdminRole.SUPER_ADMIN);
    if (admin instanceof Response) return admin;

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "Logo file is required." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return new Response(JSON.stringify({ error: "Upload a PNG, JPG, WEBP, or SVG logo." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const extension = extensionForMimeType(file.type);
    if (!extension) {
      return new Response(JSON.stringify({ error: "Unsupported logo file type." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (file.size > MAX_LOGO_BYTES) {
      return new Response(JSON.stringify({ error: "Logo must be 2 MB or smaller." }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const directory = path.join(process.cwd(), "public", "email-assets");
    await fs.mkdir(directory, { recursive: true });

    const fileName = `${Date.now()}-${randomUUID()}${extension}`;
    const outputPath = path.join(directory, fileName);
    const bytes = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(outputPath, bytes);

    const settings = await getAppSettings();
    settings.email.signature.logoPath = `/email-assets/${fileName}`;
    await updateAppSettings(settings, admin.id);

    return new Response(
      JSON.stringify({
        logoPath: settings.email.signature.logoPath,
      }),
      {
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    return handleApiError(error);
  }
}

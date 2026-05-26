import "server-only";

import fs from "node:fs/promises";
import path from "node:path";

import { getEmailSignatureSettings } from "@/lib/app-settings";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function renderPedroEmailHtml(params: {
  eyebrow: string;
  subject: string;
  body: string;
  footerNote?: string;
}) {
  const signature = await getEmailSignatureSettings();
  const footerNote = params.footerNote?.trim() ? escapeHtml(params.footerNote.trim()) : null;
  const signatureLines = signature.textBlock
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const logoDataUri = await readLogoDataUri(signature.logoPath);

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f3f7fc;font-family:Arial,sans-serif;color:#15314d;">
    <div style="max-width:680px;margin:24px auto;padding:24px;background:#ffffff;border:1px solid rgba(21,49,77,0.12);border-radius:16px;">
      <div style="margin-bottom:20px;">
        <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(242,101,34,0.12);font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#f26522;font-weight:700;">${escapeHtml(params.eyebrow)}</div>
        <h1 style="margin:14px 0 0;font-size:24px;line-height:1.25;">${escapeHtml(params.subject)}</h1>
      </div>
      <div style="white-space:pre-wrap;line-height:1.7;font-size:15px;">${escapeHtml(params.body)}</div>
      <div style="margin-top:28px;padding-top:18px;border-top:1px solid rgba(21,49,77,0.12);">
        ${footerNote ? `<div style="margin-bottom:14px;font-size:13px;line-height:1.6;color:#5c6d7e;">${footerNote}</div>` : ""}
        <div style="font-size:14px;line-height:1.65;color:#15314d;font-weight:700;white-space:pre-wrap;">${escapeHtml(signatureLines.join("\n"))}</div>
        ${logoDataUri ? `<div style="margin-top:18px;"><img src="${logoDataUri}" alt="${escapeHtml(signature.logoAltText)}" style="max-width:280px;height:auto;display:block;border:none;" /></div>` : ""}
      </div>
    </div>
  </body>
</html>`;
}

function mimeTypeForExtension(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();

  if (extension === ".png") return "image/png";
  if (extension === ".jpg" || extension === ".jpeg") return "image/jpeg";
  if (extension === ".webp") return "image/webp";
  if (extension === ".svg") return "image/svg+xml";

  return null;
}

async function readLogoDataUri(logoPath: string) {
  const trimmed = logoPath.trim();
  if (!trimmed) {
    return null;
  }

  const normalizedPath = trimmed.startsWith("/")
    ? path.join(process.cwd(), "public", trimmed.replace(/^\/+/, ""))
    : path.join(process.cwd(), trimmed);
  const mimeType = mimeTypeForExtension(normalizedPath);

  if (!mimeType) {
    return null;
  }

  try {
    const bytes = await fs.readFile(normalizedPath);
    return `data:${mimeType};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

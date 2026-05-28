import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminWriteApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

const MAX_REFERENCE_PDF_BYTES = 15 * 1024 * 1024;

function sanitizeFilename(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminWriteApi(request);
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const paper = await prisma.testPaper.findUniqueOrThrow({
      where: { id },
      select: {
        id: true,
        testVersionId: true,
      },
    });

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new Error("A PDF file is required.");
    }

    if (file.size > MAX_REFERENCE_PDF_BYTES) {
      throw new Error("PDF files must be 15 MB or smaller.");
    }

    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
      throw new Error("Only PDF files can be uploaded.");
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    const safeName = sanitizeFilename(file.name) || "article.pdf";
    const filename = `${Date.now()}-${safeName}`;
    const relativePath = path.posix.join(
      "reference-materials",
      "uploaded",
      paper.testVersionId,
      paper.id,
      filename,
    );
    const absolutePath = path.join(process.cwd(), "public", relativePath);

    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, bytes);

    const referenceUrl = `/${relativePath}`;

    await prisma.testPaper.update({
      where: { id: paper.id },
      data: { referenceUrl },
    });

    return jsonResponse({ referenceUrl });
  } catch (error) {
    return handleApiError(error);
  }
}

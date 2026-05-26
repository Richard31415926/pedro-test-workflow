import fs from "node:fs/promises";

import { handleApiError, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    const { id } = await params;

    const certificate = await prisma.certificate.findUniqueOrThrow({
      where: { id },
    });

    const file = await fs.readFile(certificate.filePath);
    return new Response(file, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${certificate.certificateNumber ?? certificate.id}.pdf"`,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

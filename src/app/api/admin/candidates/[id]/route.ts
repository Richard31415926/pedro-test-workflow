import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      include: {
        attempts: true,
        emails: true,
        certificates: true,
        workflowEvents: true,
      },
    });

    return jsonResponse(candidate);
  } catch (error) {
    return handleApiError(error);
  }
}

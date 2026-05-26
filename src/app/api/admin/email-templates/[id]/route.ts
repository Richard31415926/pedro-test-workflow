import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { emailTemplateUpdateSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    const { id } = await params;
    return jsonResponse(await prisma.emailTemplate.findUnique({ where: { id } }));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    const { id } = await params;
    const body = emailTemplateUpdateSchema.parse(await request.json());

    return jsonResponse(
      await prisma.emailTemplate.update({
        where: { id },
        data: body,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextRequest } from "next/server";

import { createInvitation } from "@/lib/services/attempts";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { invitationCreateSchema } from "@/lib/validation";
import { buildTestVersionAccessUrl } from "@/lib/workflow-links";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const body = invitationCreateSchema.parse(await request.json());
    const invitation = await createInvitation({
      fullName: body.fullName,
      email: body.email,
      testVersionId: body.testVersionId,
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      createdByAdminId: admin.id,
    });

    return jsonResponse(
      {
        ...invitation,
        publicLink: buildTestVersionAccessUrl({
          id: invitation.testVersion.id,
          attemptType: invitation.testVersion.attemptType,
        }),
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET() {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const invitations = await prisma.invitation.findMany({
      include: {
        candidate: true,
        testVersion: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return jsonResponse(invitations);
  } catch (error) {
    return handleApiError(error);
  }
}

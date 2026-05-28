import { AdminRole } from "@prisma/client";

import { handleApiError, jsonResponse, requireAdminRoleWriteApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { adminStatusUpdateSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdminRoleWriteApi(request, AdminRole.SUPER_ADMIN);
    if (actor instanceof Response) return actor;

    const { id } = await params;
    const body = adminStatusUpdateSchema.parse(await request.json());

    if (actor.id === id && body.isActive === false) {
      throw new Error("You cannot deactivate your own admin account.");
    }

    const updated = await prisma.admin.update({
      where: { id },
      data: { isActive: body.isActive },
      select: {
        id: true,
        email: true,
        isActive: true,
      },
    });

    await logWorkflowEvent({
      eventType: "admin.status_updated",
      actorType: "ADMIN",
      actorId: actor.id,
      eventPayload: {
        adminId: updated.id,
        email: updated.email,
        isActive: updated.isActive,
      },
    });

    return jsonResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

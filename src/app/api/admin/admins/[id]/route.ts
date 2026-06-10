import { AdminRole } from "@prisma/client";

import { handleApiError, jsonResponse, requireAdminRoleWriteApi } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { adminUpdateSchema } from "@/lib/validation";

async function assertAnotherActiveFullAdminExists(targetId: string) {
  const remainingCount = await prisma.admin.count({
    where: {
      role: AdminRole.SUPER_ADMIN,
      isActive: true,
      id: { not: targetId },
    },
  });

  if (remainingCount === 0) {
    throw new Error("At least one active Full admin account must remain.");
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireAdminRoleWriteApi(request, AdminRole.SUPER_ADMIN);
    if (actor instanceof Response) return actor;

    const { id } = await params;
    const body = adminUpdateSchema.parse(await request.json());
    const existing = await prisma.admin.findUnique({ where: { id } });

    if (!existing) {
      throw new Error("Admin account not found.");
    }

    if (actor.id === id && existing.role === AdminRole.SUPER_ADMIN && body.role !== AdminRole.SUPER_ADMIN) {
      throw new Error("You cannot remove Full admin access from your own account.");
    }

    if (existing.role === AdminRole.SUPER_ADMIN && body.role !== AdminRole.SUPER_ADMIN) {
      await assertAnotherActiveFullAdminExists(id);
    }

    const normalizedEmail = body.email.trim().toLowerCase();
    const emailConflict = await prisma.admin.findFirst({
      where: {
        email: normalizedEmail,
        id: { not: id },
      },
      select: { id: true },
    });

    if (emailConflict) {
      throw new Error("An admin account with that email already exists.");
    }

    const updated = await prisma.admin.update({
      where: { id },
      data: {
        fullName: body.fullName.trim(),
        email: normalizedEmail,
        role: body.role,
        passwordHash: body.password ? await hashPassword(body.password) : undefined,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    await logWorkflowEvent({
      eventType: "admin.updated",
      actorType: "ADMIN",
      actorId: actor.id,
      eventPayload: {
        adminId: updated.id,
        email: updated.email,
        role: updated.role,
        passwordResetByAdmin: Boolean(body.password),
      },
    });

    return jsonResponse(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

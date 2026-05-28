import { handleApiError, jsonResponse, requireAdminRoleWriteApi } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { adminCreateSchema } from "@/lib/validation";
import { AdminRole } from "@prisma/client";

export async function POST(request: Request) {
  try {
    const admin = await requireAdminRoleWriteApi(request, AdminRole.SUPER_ADMIN);
    if (admin instanceof Response) return admin;

    const body = adminCreateSchema.parse(await request.json());
    const email = body.email.trim().toLowerCase();
    const existing = await prisma.admin.findUnique({ where: { email } });
    if (existing) {
      throw new Error("An admin account with that email already exists.");
    }

    const passwordHash = await hashPassword(body.password);
    const created = await prisma.admin.create({
      data: {
        fullName: body.fullName.trim(),
        email,
        passwordHash,
        role: body.role,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await logWorkflowEvent({
      eventType: "admin.created",
      actorType: "ADMIN",
      actorId: admin.id,
      eventPayload: {
        adminId: created.id,
        email: created.email,
        role: created.role,
      },
    });

    return jsonResponse(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

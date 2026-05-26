import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const invitation = await prisma.invitation.findUnique({
      where: { id },
      include: {
        candidate: true,
        testVersion: true,
      },
    });

    return jsonResponse(invitation);
  } catch (error) {
    return handleApiError(error);
  }
}

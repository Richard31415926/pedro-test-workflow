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
    return jsonResponse(
      await prisma.emailMessage.findUnique({
        where: { id },
        include: {
          candidate: true,
          template: true,
          testAttempt: true,
        },
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

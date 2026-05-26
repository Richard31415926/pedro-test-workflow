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

    const followUp = await prisma.followUpRequest.findUnique({
      where: { id },
      include: {
        testAttempt: {
          include: {
            candidate: true,
          },
        },
        responses: {
          include: {
            attemptAnswer: {
              include: {
                testPaper: true,
              },
            },
          },
        },
      },
    });

    return jsonResponse(followUp);
  } catch (error) {
    return handleApiError(error);
  }
}

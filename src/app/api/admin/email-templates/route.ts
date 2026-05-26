import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    return jsonResponse(
      await prisma.emailTemplate.findMany({
        orderBy: { templateKey: "asc" },
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

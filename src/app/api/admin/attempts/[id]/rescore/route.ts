import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { rescoreAttempt } from "@/lib/services/attempts";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    return jsonResponse(await rescoreAttempt(id, admin.id));
  } catch (error) {
    return handleApiError(error);
  }
}

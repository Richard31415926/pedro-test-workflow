import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { getAttemptDetail } from "@/lib/services/attempts";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    return jsonResponse(await getAttemptDetail(id));
  } catch (error) {
    return handleApiError(error);
  }
}

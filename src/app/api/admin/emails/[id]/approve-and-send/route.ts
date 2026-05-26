import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { approveAndSendEmail } from "@/lib/services/email";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    const { id } = await params;
    return jsonResponse(await approveAndSendEmail(id, admin.id));
  } catch (error) {
    return handleApiError(error);
  }
}

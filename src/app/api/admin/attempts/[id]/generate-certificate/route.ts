import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { generateCertificateForAttempt } from "@/lib/services/certificate";
import { createEmailDraftForAttempt } from "@/lib/services/email";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const certificate = await generateCertificateForAttempt(id, admin.id);
    await createEmailDraftForAttempt(id, admin.id, undefined, false);
    return jsonResponse(certificate);
  } catch (error) {
    return handleApiError(error);
  }
}

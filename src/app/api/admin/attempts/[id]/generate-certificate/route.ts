import { enqueuePassOutcomeProcessing } from "@/lib/background-jobs";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const job = await enqueuePassOutcomeProcessing({
      attemptId: id,
      actorId: admin.id,
    });
    return jsonResponse({ status: "queued", jobId: job.id });
  } catch (error) {
    return handleApiError(error);
  }
}

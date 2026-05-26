import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { createEmailDraftForAttempt } from "@/lib/services/email";
import { generateEmailSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const body = request.headers.get("content-type")?.includes("application/json")
      ? generateEmailSchema.parse(await request.json())
      : { templateKey: undefined };

    return jsonResponse(await createEmailDraftForAttempt(id, admin.id, body.templateKey));
  } catch (error) {
    return handleApiError(error);
  }
}

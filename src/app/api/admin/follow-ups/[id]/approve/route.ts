import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { reviewFollowUp } from "@/lib/services/attempts";
import { followUpReviewSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;
    const { id } = await params;
    const body = followUpReviewSchema.parse(await request.json());

    return jsonResponse(
      await reviewFollowUp({
        id,
        action: "approve",
        adminId: admin.id,
        adminNotes: body.adminNotes,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

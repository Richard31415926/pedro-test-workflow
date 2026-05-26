import { NextRequest } from "next/server";

import { createPaperForVersion } from "@/lib/services/test-versions";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { testPaperInputSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const body = testPaperInputSchema.parse(await request.json());
    const paper = await createPaperForVersion(id, body);
    return jsonResponse(paper, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

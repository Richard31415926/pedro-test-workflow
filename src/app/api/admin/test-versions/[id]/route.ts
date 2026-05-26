import { NextRequest } from "next/server";

import { getTestVersionDetail, updateTestVersion } from "@/lib/services/test-versions";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { testVersionUpdateSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    return jsonResponse(await getTestVersionDetail(id));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const body = testVersionUpdateSchema.parse(await request.json());
    return jsonResponse(await updateTestVersion(id, body));
  } catch (error) {
    return handleApiError(error);
  }
}

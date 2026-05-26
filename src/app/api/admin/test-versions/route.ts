import { NextRequest } from "next/server";

import { createTestVersion, listTestVersions } from "@/lib/services/test-versions";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { testVersionCreateSchema } from "@/lib/validation";

export async function GET() {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    return jsonResponse(await listTestVersions());
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const body = testVersionCreateSchema.parse(await request.json());
    const version = await createTestVersion(body, admin.id);
    return jsonResponse({ id: version.id }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

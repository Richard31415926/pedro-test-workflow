import { NextRequest } from "next/server";

import { bulkUpsertItems } from "@/lib/services/test-versions";
import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { bulkItemsSchema } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const body = bulkItemsSchema.parse(await request.json());
    return jsonResponse(await bulkUpsertItems(id, body.items));
  } catch (error) {
    return handleApiError(error);
  }
}

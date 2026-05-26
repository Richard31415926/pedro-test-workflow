import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { listAttempts } from "@/lib/services/attempts";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const status = request.nextUrl.searchParams.get("status") ?? undefined;
    const resultBand = request.nextUrl.searchParams.get("band") ?? undefined;
    const search = request.nextUrl.searchParams.get("q") ?? undefined;

    return jsonResponse(
      await listAttempts({
        status: status as never,
        resultBand: resultBand as never,
        search,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

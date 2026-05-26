import { NextRequest } from "next/server";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { generateAdminTestingScenario } from "@/lib/services/testing";
import { adminTestingScenarioSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const body = adminTestingScenarioSchema.parse(await request.json());

    return jsonResponse(
      await generateAdminTestingScenario({
        scenarioKey: body.scenario,
        language: body.language,
        adminId: admin.id,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

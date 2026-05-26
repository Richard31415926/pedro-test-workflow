import { NextRequest } from "next/server";

import { authenticateAdmin, createSessionToken, setSessionCookie } from "@/lib/auth";
import { handleApiError, jsonResponse } from "@/lib/api";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { loginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = loginSchema.parse(await request.json());
    const admin = await authenticateAdmin(body.email, body.password);
    const token = await createSessionToken(admin);
    await setSessionCookie(token);
    await logWorkflowEvent({
      eventType: "auth.login",
      actorType: "ADMIN",
      actorId: admin.id,
      eventPayload: {
        email: admin.email,
      },
    });

    return jsonResponse({
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

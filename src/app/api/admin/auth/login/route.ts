import { NextRequest } from "next/server";

import {
  assertAdminLoginAllowed,
  authenticateAdmin,
  clearAdminLoginThrottle,
  getClientIpAddress,
  getRequestUserAgent,
  issueAdminSession,
  registerFailedAdminLogin,
} from "@/lib/auth";
import { handleApiError, jsonResponse } from "@/lib/api";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { loginSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  const ipAddress = getClientIpAddress(request.headers);
  const userAgent = getRequestUserAgent(request.headers);
  let attemptedEmail: string | null = null;

  try {
    const rawBody = await request.json();
    const body = loginSchema.parse(rawBody);
    attemptedEmail = body.email;
    await assertAdminLoginAllowed(body.email, ipAddress);
    const admin = await authenticateAdmin(body.email, body.password);
    await clearAdminLoginThrottle(body.email, ipAddress);
    await issueAdminSession({
      admin,
      ipAddress,
      userAgent,
    });
    await logWorkflowEvent({
      eventType: "auth.login",
      actorType: "ADMIN",
      actorId: admin.id,
      eventPayload: {
        email: admin.email,
        ipAddress,
      },
    });

    return jsonResponse({
      id: admin.id,
      email: admin.email,
      fullName: admin.fullName,
    });
  } catch (error) {
    if (attemptedEmail) {
      try {
        await registerFailedAdminLogin(attemptedEmail, ipAddress);
      } catch {
        // Ignore logging failures during auth throttling.
      }
    }
    return handleApiError(error);
  }
}

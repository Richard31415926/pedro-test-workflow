import { NextRequest } from "next/server";
import { cookies } from "next/headers";

import { assertCsrfTokenPair, clearSessionCookie, getCurrentAdmin, revokeSessionToken } from "@/lib/auth";
import { CSRF_COOKIE_NAME, CSRF_FIELD_NAME, SESSION_COOKIE_NAME } from "@/lib/constants";
import { logWorkflowEvent } from "@/lib/services/workflow";

export async function POST(request: NextRequest) {
  const formData = await request.formData();
  assertCsrfTokenPair(
    request.cookies.get(CSRF_COOKIE_NAME)?.value,
    String(formData.get(CSRF_FIELD_NAME) ?? ""),
  );

  const admin = await getCurrentAdmin();
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  await revokeSessionToken(sessionToken);
  await clearSessionCookie();

  if (admin) {
    await logWorkflowEvent({
      eventType: "auth.logout",
      actorType: "ADMIN",
      actorId: admin.id,
      eventPayload: {
        email: admin.email,
      },
    });
  }

  return Response.redirect(new URL("/admin/login", process.env.APP_BASE_URL ?? "http://localhost:3002"));
}

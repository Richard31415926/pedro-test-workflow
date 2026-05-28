import { cookies } from "next/headers";

import { clearSessionCookie, getCurrentAdmin, revokeSessionToken } from "@/lib/auth";
import { SESSION_COOKIE_NAME } from "@/lib/constants";
import { logWorkflowEvent } from "@/lib/services/workflow";

export async function POST() {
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

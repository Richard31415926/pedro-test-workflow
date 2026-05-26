import { clearSessionCookie, getCurrentAdmin } from "@/lib/auth";
import { logWorkflowEvent } from "@/lib/services/workflow";

export async function POST() {
  const admin = await getCurrentAdmin();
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

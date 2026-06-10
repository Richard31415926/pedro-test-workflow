import { normalizeEmail, buildAppUrl } from "@/lib/utils";
import { prisma } from "@/lib/prisma";
import { createAdminPasswordResetToken, consumeAdminPasswordResetToken } from "@/lib/auth";
import { getMailConfig } from "@/lib/mail/config";
import { getMailProvider } from "@/lib/mail";
import { renderPedroEmailHtml } from "@/lib/mail/rendering";
import { logWorkflowEvent } from "@/lib/services/workflow";

function resetEmailBody(resetUrl: string) {
  return [
    "A request was received to reset your PEDro Test Workflow admin password.",
    "Use the link below to choose a new password.",
    resetUrl,
    "This link expires in 1 hour.",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n\n");
}

export async function requestAdminPasswordReset(email: string) {
  const normalizedEmail = normalizeEmail(email);
  const admin = await prisma.admin.findUnique({
    where: { email: normalizedEmail },
  });

  if (!admin || !admin.isActive) {
    return;
  }

  const { token, expiresAt } = await createAdminPasswordResetToken(admin.id);
  const resetUrl = buildAppUrl(`/admin/reset-password?token=${encodeURIComponent(token)}`);
  const subject = "PEDro Test Workflow admin password reset";
  const body = resetEmailBody(resetUrl);
  const html = await renderPedroEmailHtml({
    eyebrow: "PEDro admin",
    subject,
    body,
    footerNote: "Password reset request for a PEDro administrator account.",
  });

  try {
    const provider = getMailProvider();
    const config = getMailConfig();
    await provider.send({
      from: config.from,
      to: [admin.email],
      subject,
      text: body,
      html,
    });
  } catch (error) {
    await logWorkflowEvent({
      actorType: "SYSTEM",
      actorId: null,
      eventType: "auth.password_reset_email_failed",
      eventPayload: {
        adminId: admin.id,
        email: admin.email,
        error: error instanceof Error ? error.message : "Unknown error",
      },
    });
    return;
  }

  await logWorkflowEvent({
    actorType: "SYSTEM",
    actorId: null,
    eventType: "auth.password_reset_requested",
    eventPayload: {
      adminId: admin.id,
      email: admin.email,
      expiresAt: expiresAt.toISOString(),
    },
  });
}

export async function resetAdminPassword(token: string, password: string) {
  const admin = await consumeAdminPasswordResetToken(token, password);

  await logWorkflowEvent({
    actorType: "SYSTEM",
    actorId: admin.id,
    eventType: "auth.password_reset_completed",
    eventPayload: {
      adminId: admin.id,
      email: admin.email,
    },
  });

  return admin;
}

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";

import { getMailProvider } from "@/lib/mail";
import { getEmailDeliverySettings } from "@/lib/app-settings";
import { getMailConfig } from "@/lib/mail/config";
import { renderPedroEmailHtml } from "@/lib/mail/rendering";
import { enqueueAdminNotification } from "@/lib/background-jobs";
import { prisma } from "@/lib/prisma";
import { logWorkflowEvent } from "@/lib/services/workflow";

export type AdminNotificationInput = {
  subject: string;
  body: string;
  candidateId?: string | null;
  testAttemptId?: string | null;
  actorType?: "SYSTEM" | "ADMIN";
  actorId?: string | null;
  eventType: string;
  eventPayload?: Record<string, unknown>;
};

function parseRecipients(value: string) {
  return value
    .split(/[,\n;]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

async function getAdminRecipients() {
  const configured = (await getEmailDeliverySettings()).adminNotificationEmails.trim();
  if (configured) {
    return Array.from(new Set(parseRecipients(configured)));
  }

  const admins = await prisma.admin.findMany({
    where: { isActive: true },
    select: { email: true },
  });

  return Array.from(new Set(admins.map((admin) => admin.email.trim().toLowerCase()).filter(Boolean)));
}

async function renderHtml(subject: string, body: string) {
  return renderPedroEmailHtml({
    eyebrow: "PEDro Admin Reminder",
    subject,
    body,
    footerNote: "System-generated admin reminder from the PEDro Test Workflow.",
  });
}

async function writeArchive(params: {
  recipients: string[];
  subject: string;
  body: string;
  html: string;
}) {
  const directory = path.join(process.cwd(), "storage", "emails");
  await fs.mkdir(directory, { recursive: true });
  const outputPath = path.join(directory, `admin-notification-${randomUUID()}.txt`);
  const payload = [
    `To: ${params.recipients.join(", ")}`,
    `Subject: ${params.subject}`,
    "",
    params.body,
    "",
    "---- HTML ----",
    params.html,
  ].join("\n");

  await fs.writeFile(outputPath, payload, "utf8");
  return outputPath;
}

export async function deliverAdminNotificationNow(input: AdminNotificationInput) {
  const recipients = await getAdminRecipients();

  if (recipients.length === 0) {
    console.warn("Admin notification skipped because no recipients are configured.");
    return null;
  }

  const provider = getMailProvider();
  const config = getMailConfig();
  const html = await renderHtml(input.subject, input.body);

  try {
    const sendResult = await provider.send({
      from: config.from,
      to: recipients,
      subject: input.subject,
      text: input.body,
      html,
    });

    const archivePath = await writeArchive({
      recipients,
      subject: input.subject,
      body: input.body,
      html,
    });

    await logWorkflowEvent({
      candidateId: input.candidateId ?? null,
      testAttemptId: input.testAttemptId ?? null,
      eventType: input.eventType,
      actorType: input.actorType ?? "SYSTEM",
      actorId: input.actorId ?? null,
      eventPayload: {
        ...(input.eventPayload ?? {}),
        recipients,
        provider: sendResult.provider,
        providerMessageId: sendResult.messageId ?? null,
        archivePath,
      },
    });

    return {
      recipients,
      archivePath,
      provider: sendResult.provider,
      providerMessageId: sendResult.messageId ?? null,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    await logWorkflowEvent({
      candidateId: input.candidateId ?? null,
      testAttemptId: input.testAttemptId ?? null,
      eventType: `${input.eventType}.failed`,
      actorType: input.actorType ?? "SYSTEM",
      actorId: input.actorId ?? null,
      eventPayload: {
        ...(input.eventPayload ?? {}),
        recipients,
        error: errorMessage,
      },
    });

    console.error("Admin notification failed", {
      subject: input.subject,
      recipients,
      error: errorMessage,
    });

    return null;
  }
}

export async function sendAdminNotification(input: AdminNotificationInput) {
  return enqueueAdminNotification({
    subject: input.subject,
    body: input.body,
    candidateId: input.candidateId ?? null,
    testAttemptId: input.testAttemptId ?? null,
    actorType: input.actorType ?? "SYSTEM",
    actorId: input.actorId ?? null,
    eventType: input.eventType,
    eventPayload: input.eventPayload,
  });
}

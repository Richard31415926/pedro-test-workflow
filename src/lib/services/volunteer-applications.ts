import "server-only";

import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { FileMakerSyncStatus, Prisma, VolunteerInvitationStatus } from "@prisma/client";

import { getCandidateEmailDeliveryMode, getCandidateEmailForwardInbox } from "@/lib/email-delivery";
import { createFileMakerRecord, createFileMakerSession, logoutFileMakerSession } from "@/lib/filemaker/client";
import { getFileMakerConfig } from "@/lib/filemaker/config";
import { getMailProvider } from "@/lib/mail";
import { getMailConfig } from "@/lib/mail/config";
import { renderPedroEmailHtml } from "@/lib/mail/rendering";
import {
  formatAreaPreferences,
  RATER_AREA_OPTIONS,
  splitCandidateName,
  sortAreaPreferences,
} from "@/lib/rater-network";
import { prisma } from "@/lib/prisma";
import { sendAdminNotification } from "@/lib/services/admin-notifications";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { buildAppUrl, normalizeEmail } from "@/lib/utils";
import { buildVolunteerApplicationAccessUrl, buildVolunteerOptOutUrl } from "@/lib/workflow-links";

type VolunteerApplicationInput = {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  positionSelections: string[];
  positionOther?: string | null;
  discoverySelections: string[];
  discoveryOther?: string | null;
  articlesPerMonth: number;
  areaPreferences: Array<{ area: string; rank: number }>;
  areaOther?: string | null;
  trainingProgramLanguage: string;
  hasAdditionalLanguages: boolean;
  additionalLanguages?: string | null;
};

function token() {
  return randomBytes(24).toString("hex");
}

function toInputJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(
    JSON.stringify(value, (_key, nestedValue) => (nestedValue === undefined ? null : nestedValue)),
  ) as Prisma.InputJsonValue;
}

function uniqueTrimmed(values: string[]) {
  return Array.from(
    new Set(
      values
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

function appendVolunteerReminderBody(params: {
  candidateName: string;
  applicationUrl: string;
  optOutUrl: string;
}) {
  return [
    `Dear ${params.candidateName},`,
    "",
    "This is a reminder to complete your PEDro rater network application.",
    "",
    "Complete the application here:",
    params.applicationUrl,
    "",
    "If you do not want to join the PEDro rater network, you can opt out here:",
    params.optOutUrl,
    "",
    "Regards,",
    "PEDro Team",
  ].join("\n");
}

async function writeVolunteerReminderArchive(params: {
  invitationId: string;
  actualRecipients: string[];
  intendedRecipients: string[];
  subject: string;
  text: string;
  html: string;
}) {
  const directory = path.join(process.cwd(), "storage", "emails");
  await fs.mkdir(directory, { recursive: true });
  const outputPath = path.join(directory, `volunteer-reminder-${params.invitationId}.txt`);
  const payload = [
    `Actual delivery: ${params.actualRecipients.join(", ")}`,
    `Intended recipient(s): ${params.intendedRecipients.join(", ")}`,
    `Subject: ${params.subject}`,
    "",
    params.text,
    "",
    "---- HTML ----",
    params.html,
  ].join("\n");

  await fs.writeFile(outputPath, payload, "utf8");
  return outputPath;
}

function buildInternalPayload(params: {
  invitation: {
    id: string;
    token: string;
    sourceAttemptId: string | null;
  };
  candidate: {
    id: string;
    fullName: string;
  };
  input: VolunteerApplicationInput;
  submittedAt: Date;
}) {
  const sortedAreas = sortAreaPreferences(params.input.areaPreferences);

  return {
    candidate_id: params.candidate.id,
    candidate_full_name: params.candidate.fullName,
    source_attempt_id: params.invitation.sourceAttemptId ?? "",
    volunteer_invitation_id: params.invitation.id,
    volunteer_invitation_token: params.invitation.token,
    first_name: params.input.firstName.trim(),
    last_name: params.input.lastName.trim(),
    email: normalizeEmail(params.input.email),
    country: params.input.country.trim(),
    positions: uniqueTrimmed(params.input.positionSelections).join("; "),
    position_other: params.input.positionOther?.trim() ?? "",
    discovery_sources: uniqueTrimmed(params.input.discoverySelections).join("; "),
    discovery_other: params.input.discoveryOther?.trim() ?? "",
    articles_per_month: params.input.articlesPerMonth,
    area_preferences: formatAreaPreferences(sortedAreas),
    area_preferences_json: JSON.stringify(sortedAreas),
    area_other: params.input.areaOther?.trim() ?? "",
    training_program_language: params.input.trainingProgramLanguage,
    has_additional_languages: params.input.hasAdditionalLanguages ? "Yes" : "No",
    additional_languages: params.input.additionalLanguages?.trim() ?? "",
    submitted_at: params.submittedAt.toISOString(),
  };
}

function mapPayloadForFileMaker(
  payload: Record<string, string | number | boolean | null>,
  fieldMap: Record<string, string>,
) {
  const missingKeys = Object.keys(payload).filter((key) => !fieldMap[key]);

  if (missingKeys.length > 0) {
    throw new Error(
      `FILEMAKER_FIELD_MAP_JSON is missing mappings for: ${missingKeys.join(", ")}.`,
    );
  }

  return Object.fromEntries(
    Object.entries(payload).map(([key, value]) => [fieldMap[key], value]),
  );
}

export async function ensureVolunteerInvitation(input: {
  candidateId: string;
  sourceAttemptId?: string | null;
}) {
  const existing = await prisma.volunteerInvitation.findUnique({
    where: { candidateId: input.candidateId },
  });

  if (existing) {
    if (input.sourceAttemptId && existing.sourceAttemptId !== input.sourceAttemptId) {
      return prisma.volunteerInvitation.update({
        where: { id: existing.id },
        data: {
          sourceAttemptId: input.sourceAttemptId,
        },
      });
    }

    return existing;
  }

  const invitation = await prisma.volunteerInvitation.create({
    data: {
      candidateId: input.candidateId,
      sourceAttemptId: input.sourceAttemptId ?? null,
      token: token(),
      status: VolunteerInvitationStatus.ACTIVE,
    },
  });

  await logWorkflowEvent({
    candidateId: input.candidateId,
    testAttemptId: input.sourceAttemptId ?? null,
    eventType: "volunteer.invitation_created",
    actorType: "SYSTEM",
    eventPayload: {
      volunteerInvitationId: invitation.id,
    },
  });

  return invitation;
}

export async function getVolunteerInvitationByToken(tokenValue: string) {
  const invitation = await prisma.volunteerInvitation.findUnique({
    where: { token: tokenValue },
    include: {
      candidate: true,
      sourceAttempt: true,
      application: true,
    },
  });

  if (!invitation || invitation.status === VolunteerInvitationStatus.REVOKED || invitation.status === VolunteerInvitationStatus.EXPIRED) {
    throw new Error("Volunteer invitation was not found.");
  }

  return invitation;
}

export async function optOutVolunteerInvitationByToken(tokenValue: string) {
  const invitation = await prisma.volunteerInvitation.findUnique({
    where: { token: tokenValue },
    include: {
      candidate: true,
      application: true,
    },
  });

  if (!invitation) {
    throw new Error("Volunteer invitation was not found.");
  }

  if (invitation.application) {
    return invitation;
  }

  const optedOutAt = invitation.optedOutAt ?? new Date();
  const updated = await prisma.volunteerInvitation.update({
    where: { id: invitation.id },
    data: {
      status: VolunteerInvitationStatus.REVOKED,
      optedOutAt,
    },
    include: {
      candidate: true,
      application: true,
    },
  });

  await logWorkflowEvent({
    candidateId: invitation.candidateId,
    testAttemptId: invitation.sourceAttemptId ?? null,
    eventType: "volunteer.invitation_opted_out",
    actorType: "CANDIDATE",
    eventPayload: {
      volunteerInvitationId: invitation.id,
      candidateEmail: invitation.candidate.email,
    },
  });

  return updated;
}

async function sendVolunteerReminderEmail(invitation: {
  id: string;
  token: string;
  candidateId: string;
  sourceAttemptId: string | null;
  reminderCount: number;
  candidate: {
    fullName: string;
    email: string;
  };
}) {
  const deliveryMode = await getCandidateEmailDeliveryMode();
  const actualRecipients =
    deliveryMode === "admin_forward"
      ? [await getCandidateEmailForwardInbox()]
      : [invitation.candidate.email];
  const intendedRecipients = [invitation.candidate.email];
  const subject = "PEDro - Reminder to complete your rater network application";
  const applicationUrl = buildVolunteerApplicationAccessUrl(invitation);
  const optOutUrl = buildVolunteerOptOutUrl(invitation);
  const candidateBody = appendVolunteerReminderBody({
    candidateName: invitation.candidate.fullName,
    applicationUrl,
    optOutUrl,
  });
  const outboundSubject =
    deliveryMode === "admin_forward"
      ? `[PEDro manual forward] To: ${invitation.candidate.fullName} <${invitation.candidate.email}> | ${subject}`
      : subject;
  const outboundText =
    deliveryMode === "admin_forward"
      ? [
          "Manual forwarding required.",
          `Intended recipient: ${invitation.candidate.fullName} <${invitation.candidate.email}>`,
          `Candidate record: ${buildAppUrl(`/admin/candidates/${invitation.candidateId}`)}`,
          `Volunteer record: ${buildAppUrl(`/admin/volunteers`)}?q=${encodeURIComponent(invitation.candidate.email)}`,
          "",
          "Forward the following reminder to the candidate:",
          `Subject: ${subject}`,
          "",
          candidateBody,
        ].join("\n")
      : candidateBody;
  const html = await renderPedroEmailHtml({
    eyebrow: "PEDro",
    subject: outboundSubject,
    body: outboundText,
    footerNote: "Reminder generated by the PEDro Test Workflow.",
  });

  const provider = getMailProvider();
  const config = getMailConfig();
  const sendResult = await provider.send({
    from: config.from,
    to: actualRecipients,
    subject: outboundSubject,
    text: outboundText,
    html,
  });

  const archivePath = await writeVolunteerReminderArchive({
    invitationId: invitation.id,
    actualRecipients,
    intendedRecipients,
    subject: outboundSubject,
    text: outboundText,
    html,
  });

  const reminderSentAt = new Date();
  await prisma.volunteerInvitation.update({
    where: { id: invitation.id },
    data: {
      reminderSentAt,
      reminderCount: invitation.reminderCount + 1,
    },
  });

  await logWorkflowEvent({
    candidateId: invitation.candidateId,
    testAttemptId: invitation.sourceAttemptId ?? null,
    eventType: "volunteer.reminder_sent",
    actorType: "SYSTEM",
    eventPayload: {
      volunteerInvitationId: invitation.id,
      deliveryMode,
      actualRecipients,
      intendedRecipients,
      provider: sendResult.provider,
      providerMessageId: sendResult.messageId ?? null,
      archivePath,
    },
  });

  return {
    invitationId: invitation.id,
    provider: sendResult.provider,
    providerMessageId: sendResult.messageId ?? null,
  };
}

export async function processVolunteerInvitationReminders(options?: {
  olderThanDays?: number;
  limit?: number;
}) {
  const olderThanDays = options?.olderThanDays ?? 21;
  const limit = options?.limit ?? 25;
  const threshold = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);

  const invitations = await prisma.volunteerInvitation.findMany({
    where: {
      status: VolunteerInvitationStatus.ACTIVE,
      optedOutAt: null,
      reminderSentAt: null,
      application: { is: null },
    },
    include: {
      candidate: true,
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });

  const dueInvitations: typeof invitations = [];

  for (const invitation of invitations) {
    const sentEmail = await prisma.emailMessage.findFirst({
      where: {
        candidateId: invitation.candidateId,
        testAttemptId: invitation.sourceAttemptId ?? undefined,
        status: "SENT",
        template: {
          templateKey: {
            in: [
              "pass_direct",
              "pass_after_follow_up",
              "rater_invitation",
              "rater_invitation_free",
            ],
          },
        },
        sentAt: {
          lte: threshold,
        },
      },
      orderBy: { sentAt: "desc" },
      select: {
        sentAt: true,
      },
    });

    if (sentEmail?.sentAt) {
      dueInvitations.push(invitation);
    }
  }

  let sentCount = 0;
  let failedCount = 0;

  for (const invitation of dueInvitations) {
    try {
      await sendVolunteerReminderEmail(invitation);
      sentCount += 1;
    } catch (error) {
      failedCount += 1;

      await logWorkflowEvent({
        candidateId: invitation.candidateId,
        testAttemptId: invitation.sourceAttemptId ?? null,
        eventType: "volunteer.reminder_failed",
        actorType: "SYSTEM",
        eventPayload: {
          volunteerInvitationId: invitation.id,
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  }

  return {
    scannedCount: dueInvitations.length,
    sentCount,
    failedCount,
    threshold,
  };
}

async function updateFileMakerSyncStatus(params: {
  applicationId: string;
  status: FileMakerSyncStatus;
  payload: Record<string, unknown>;
  mappedPayload?: Record<string, unknown>;
  recordId?: string | null;
  error?: string | null;
}) {
  return prisma.volunteerApplication.update({
    where: { id: params.applicationId },
    data: {
      fileMakerSyncStatus: params.status,
      fileMakerRecordId: params.recordId ?? null,
      fileMakerError: params.error ?? null,
      fileMakerSyncedAt: params.status === FileMakerSyncStatus.SYNCED ? new Date() : null,
      fileMakerPayload: toInputJsonValue({
        internalPayload: params.payload,
        mappedPayload: params.mappedPayload ?? null,
      }),
    },
  });
}

export async function submitVolunteerApplicationByToken(params: {
  token: string;
  input: VolunteerApplicationInput;
}) {
  const invitation = await getVolunteerInvitationByToken(params.token);
  const submittedAt = new Date();

  let fileMakerConfigError: string | null = null;
  let fileMakerConfigured = false;

  try {
    fileMakerConfigured = !!getFileMakerConfig();
  } catch (error) {
    fileMakerConfigError = error instanceof Error ? error.message : String(error);
  }

  const initialSyncStatus = fileMakerConfigError
    ? FileMakerSyncStatus.FAILED
    : fileMakerConfigured
      ? FileMakerSyncStatus.PENDING
      : FileMakerSyncStatus.NOT_CONFIGURED;

  const sortedAreas = sortAreaPreferences(params.input.areaPreferences);
  const internalPayload = buildInternalPayload({
    invitation: {
      id: invitation.id,
      token: invitation.token,
      sourceAttemptId: invitation.sourceAttemptId,
    },
    candidate: {
      id: invitation.candidate.id,
      fullName: invitation.candidate.fullName,
    },
    input: {
      ...params.input,
      positionSelections: uniqueTrimmed(params.input.positionSelections),
      discoverySelections: uniqueTrimmed(params.input.discoverySelections),
      areaPreferences: sortedAreas,
    },
    submittedAt,
  });

  const application = await prisma.volunteerApplication.upsert({
    where: { volunteerInvitationId: invitation.id },
    update: {
      firstName: params.input.firstName.trim(),
      lastName: params.input.lastName.trim(),
      email: normalizeEmail(params.input.email),
      country: params.input.country.trim(),
      positionSelections: toInputJsonValue(uniqueTrimmed(params.input.positionSelections)),
      positionOther: params.input.positionOther?.trim() || null,
      discoverySelections: toInputJsonValue(uniqueTrimmed(params.input.discoverySelections)),
      discoveryOther: params.input.discoveryOther?.trim() || null,
      articlesPerMonth: params.input.articlesPerMonth,
      areaPreferences: toInputJsonValue(sortedAreas),
      areaOther: params.input.areaOther?.trim() || null,
      trainingProgramLanguage: params.input.trainingProgramLanguage,
      hasAdditionalLanguages: params.input.hasAdditionalLanguages,
      additionalLanguages: params.input.additionalLanguages?.trim() || null,
      fileMakerSyncStatus: initialSyncStatus,
      fileMakerRecordId: null,
      fileMakerPayload: toInputJsonValue({ internalPayload }),
      fileMakerError: fileMakerConfigError,
      fileMakerSyncedAt: null,
      submittedAt,
    },
    create: {
      volunteerInvitationId: invitation.id,
      candidateId: invitation.candidateId,
      firstName: params.input.firstName.trim(),
      lastName: params.input.lastName.trim(),
      email: normalizeEmail(params.input.email),
      country: params.input.country.trim(),
      positionSelections: toInputJsonValue(uniqueTrimmed(params.input.positionSelections)),
      positionOther: params.input.positionOther?.trim() || null,
      discoverySelections: toInputJsonValue(uniqueTrimmed(params.input.discoverySelections)),
      discoveryOther: params.input.discoveryOther?.trim() || null,
      articlesPerMonth: params.input.articlesPerMonth,
      areaPreferences: toInputJsonValue(sortedAreas),
      areaOther: params.input.areaOther?.trim() || null,
      trainingProgramLanguage: params.input.trainingProgramLanguage,
      hasAdditionalLanguages: params.input.hasAdditionalLanguages,
      additionalLanguages: params.input.additionalLanguages?.trim() || null,
      fileMakerSyncStatus: initialSyncStatus,
      fileMakerPayload: toInputJsonValue({ internalPayload }),
      fileMakerError: fileMakerConfigError,
      submittedAt,
    },
  });

  await prisma.volunteerInvitation.update({
    where: { id: invitation.id },
    data: {
      status: VolunteerInvitationStatus.SUBMITTED,
      submittedAt,
    },
  });

  await logWorkflowEvent({
    candidateId: invitation.candidateId,
    testAttemptId: invitation.sourceAttemptId ?? null,
    eventType: "volunteer.application_submitted",
    actorType: "CANDIDATE",
    eventPayload: {
      volunteerApplicationId: application.id,
      fileMakerSyncStatus: initialSyncStatus,
    },
  });

  let latestApplication = application;

  if (fileMakerConfigured && !fileMakerConfigError) {
    try {
      const config = getFileMakerConfig();

      if (!config) {
        throw new Error("FileMaker integration is not configured.");
      }

      const mappedPayload = mapPayloadForFileMaker(internalPayload, config.fieldMap);
      const sessionToken = await createFileMakerSession(config);

      try {
        const result = await createFileMakerRecord({
          config,
          token: sessionToken,
          fieldData: mappedPayload,
        });

        latestApplication = await updateFileMakerSyncStatus({
          applicationId: application.id,
          status: FileMakerSyncStatus.SYNCED,
          payload: internalPayload,
          mappedPayload,
          recordId: result.recordId,
        });

        await logWorkflowEvent({
          candidateId: invitation.candidateId,
          testAttemptId: invitation.sourceAttemptId ?? null,
          eventType: "volunteer.filemaker_sync_succeeded",
          actorType: "SYSTEM",
          eventPayload: {
            volunteerApplicationId: application.id,
            fileMakerRecordId: result.recordId,
          },
        });
      } finally {
        await logoutFileMakerSession(config, sessionToken);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);

      latestApplication = await updateFileMakerSyncStatus({
        applicationId: application.id,
        status: FileMakerSyncStatus.FAILED,
        payload: internalPayload,
        error: errorMessage,
      });

      await logWorkflowEvent({
        candidateId: invitation.candidateId,
        testAttemptId: invitation.sourceAttemptId ?? null,
        eventType: "volunteer.filemaker_sync_failed",
        actorType: "SYSTEM",
        eventPayload: {
          volunteerApplicationId: application.id,
          error: errorMessage,
        },
      });
    }
  } else if (fileMakerConfigError) {
    await logWorkflowEvent({
      candidateId: invitation.candidateId,
      testAttemptId: invitation.sourceAttemptId ?? null,
      eventType: "volunteer.filemaker_sync_skipped",
      actorType: "SYSTEM",
      eventPayload: {
        volunteerApplicationId: application.id,
        reason: fileMakerConfigError,
      },
    });
  }

  await sendAdminNotification({
    subject: `PEDro volunteer application submitted by ${invitation.candidate.fullName}`,
    body: [
      "A post-pass rater-network application was submitted in the PEDro workflow system.",
      `Candidate: ${invitation.candidate.fullName} <${normalizeEmail(params.input.email)}>`,
      `Source attempt: ${invitation.sourceAttemptId ?? "Not linked"}`,
      `FileMaker sync status: ${latestApplication.fileMakerSyncStatus}`,
      `Review application: ${buildAppUrl(`/admin/volunteers/${latestApplication.id}`)}`,
      latestApplication.fileMakerError ? `FileMaker error: ${latestApplication.fileMakerError}` : null,
    ]
      .filter(Boolean)
      .join("\n\n"),
    candidateId: invitation.candidateId,
    testAttemptId: invitation.sourceAttemptId ?? null,
    eventType: "admin_notification.volunteer_application_submitted",
    eventPayload: {
      volunteerApplicationId: latestApplication.id,
      fileMakerSyncStatus: latestApplication.fileMakerSyncStatus,
    },
  });

  return latestApplication;
}

export async function buildVolunteerApplicationDefaultsForCandidate(candidateId: string) {
  const candidate = await prisma.candidate.findUniqueOrThrow({
    where: { id: candidateId },
  });
  const parsedName = splitCandidateName(candidate.fullName);

  return {
    firstName: parsedName.firstName,
    lastName: parsedName.lastName,
    email: candidate.email,
    country: candidate.country ?? "",
  };
}

export { RATER_AREA_OPTIONS };

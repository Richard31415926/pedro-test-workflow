import {
  BackgroundJob,
  BackgroundJobStatus,
  BackgroundJobType,
  Prisma,
} from "@prisma/client";

import { prisma } from "@/lib/prisma";

export type ProcessPassOutcomePayload = {
  attemptId: string;
  actorId?: string | null;
  reason?: string | null;
};

export type SendEmailMessagePayload = {
  messageId: string;
  adminId: string;
};

export type SendAdminNotificationPayload = {
  subject: string;
  body: string;
  candidateId?: string | null;
  testAttemptId?: string | null;
  actorType?: "SYSTEM" | "ADMIN";
  actorId?: string | null;
  eventType: string;
  eventPayload?: Record<string, unknown>;
};

export type ProcessRemindersPayload = {
  triggeredBy?: "scheduler" | "manual";
};

type BackgroundJobPayloadMap = {
  PROCESS_PASS_OUTCOME: ProcessPassOutcomePayload;
  SEND_EMAIL_MESSAGE: SendEmailMessagePayload;
  SEND_ADMIN_NOTIFICATION: SendAdminNotificationPayload;
  PROCESS_REMINDERS: ProcessRemindersPayload;
};

type EnqueueInput<T extends BackgroundJobType> = {
  type: T;
  payload: BackgroundJobPayloadMap[T];
  priority?: number;
  maxAttempts?: number;
  availableAt?: Date;
  dedupeKey?: string;
};

function toInputJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(
    JSON.stringify(value, (_key, nestedValue) => (nestedValue === undefined ? null : nestedValue)),
  ) as Prisma.InputJsonValue;
}

export async function enqueueBackgroundJob<T extends BackgroundJobType>(
  input: EnqueueInput<T>,
) {
  if (input.dedupeKey) {
    const existing = await prisma.backgroundJob.findUnique({
      where: { dedupeKey: input.dedupeKey },
    });

    if (existing) {
      if (
        existing.status === BackgroundJobStatus.PENDING ||
        existing.status === BackgroundJobStatus.PROCESSING ||
        existing.status === BackgroundJobStatus.COMPLETED
      ) {
        return existing;
      }

      return prisma.backgroundJob.update({
        where: { id: existing.id },
        data: {
          status: BackgroundJobStatus.PENDING,
          payload: toInputJsonValue(input.payload),
          priority: input.priority ?? existing.priority,
          maxAttempts: input.maxAttempts ?? existing.maxAttempts,
          availableAt: input.availableAt ?? new Date(),
          lockedAt: null,
          lockedBy: null,
          lastError: null,
          failedAt: null,
          completedAt: null,
        },
      });
    }
  }

  return prisma.backgroundJob.create({
    data: {
      type: input.type,
      payload: toInputJsonValue(input.payload),
      priority: input.priority ?? 100,
      maxAttempts: input.maxAttempts ?? 5,
      availableAt: input.availableAt ?? new Date(),
      dedupeKey: input.dedupeKey,
    },
  });
}

type BackgroundJobRow = {
  id: string;
  type: BackgroundJobType;
  status: BackgroundJobStatus;
  priority: number;
  dedupe_key: string | null;
  payload: Prisma.JsonValue;
  available_at: Date;
  locked_at: Date | null;
  locked_by: string | null;
  attempts: number;
  max_attempts: number;
  last_started_at: Date | null;
  completed_at: Date | null;
  failed_at: Date | null;
  last_error: string | null;
  created_at: Date;
  updated_at: Date;
};

function mapRowToBackgroundJob(row: BackgroundJobRow): BackgroundJob {
  return {
    id: row.id,
    type: row.type,
    status: row.status,
    priority: row.priority,
    dedupeKey: row.dedupe_key,
    payload: row.payload,
    availableAt: row.available_at,
    lockedAt: row.locked_at,
    lockedBy: row.locked_by,
    attempts: row.attempts,
    maxAttempts: row.max_attempts,
    lastStartedAt: row.last_started_at,
    completedAt: row.completed_at,
    failedAt: row.failed_at,
    lastError: row.last_error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function claimNextBackgroundJob(workerId: string, leaseMs = 10 * 60 * 1000) {
  const staleBefore = new Date(Date.now() - leaseMs);
  const rows = await prisma.$queryRaw<BackgroundJobRow[]>`
    WITH next_job AS (
      SELECT id
      FROM background_jobs
      WHERE (
        (status = 'PENDING' AND available_at <= NOW())
        OR
        (status = 'PROCESSING' AND locked_at IS NOT NULL AND locked_at <= ${staleBefore})
      )
      AND attempts < max_attempts
      ORDER BY priority ASC, available_at ASC, created_at ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE background_jobs AS job
    SET
      status = 'PROCESSING',
      locked_at = NOW(),
      locked_by = ${workerId},
      attempts = job.attempts + 1,
      last_started_at = NOW(),
      last_error = NULL,
      failed_at = NULL
    FROM next_job
    WHERE job.id = next_job.id
    RETURNING job.*;
  `;

  if (rows.length === 0) {
    return null;
  }

  return mapRowToBackgroundJob(rows[0]);
}

export async function markBackgroundJobCompleted(id: string) {
  await prisma.backgroundJob.update({
    where: { id },
    data: {
      status: BackgroundJobStatus.COMPLETED,
      lockedAt: null,
      lockedBy: null,
      completedAt: new Date(),
      lastError: null,
    },
  });
}

export async function markBackgroundJobFailed(job: BackgroundJob, errorMessage: string) {
  const shouldRetry = job.attempts < job.maxAttempts;
  const delayMinutes = Math.min(30, Math.max(1, 2 ** Math.max(0, job.attempts - 1)));
  const nextAvailableAt = new Date(Date.now() + delayMinutes * 60 * 1000);

  await prisma.backgroundJob.update({
    where: { id: job.id },
    data: shouldRetry
      ? {
          status: BackgroundJobStatus.PENDING,
          lockedAt: null,
          lockedBy: null,
          availableAt: nextAvailableAt,
          lastError: errorMessage,
        }
      : {
          status: BackgroundJobStatus.FAILED,
          lockedAt: null,
          lockedBy: null,
          failedAt: new Date(),
          lastError: errorMessage,
        },
  });
}

export function parseBackgroundJobPayload<T extends BackgroundJobType>(
  job: BackgroundJob & { type: T },
) {
  return job.payload as BackgroundJobPayloadMap[T];
}

export async function enqueuePassOutcomeProcessing(input: ProcessPassOutcomePayload) {
  return enqueueBackgroundJob({
    type: BackgroundJobType.PROCESS_PASS_OUTCOME,
    payload: input,
    priority: 20,
    maxAttempts: 3,
    dedupeKey: `pass-outcome:${input.attemptId}`,
  });
}

export async function enqueueEmailSend(input: SendEmailMessagePayload) {
  return enqueueBackgroundJob({
    type: BackgroundJobType.SEND_EMAIL_MESSAGE,
    payload: input,
    priority: 40,
    maxAttempts: 5,
    dedupeKey: `send-email:${input.messageId}`,
  });
}

export async function enqueueAdminNotification(input: SendAdminNotificationPayload) {
  return enqueueBackgroundJob({
    type: BackgroundJobType.SEND_ADMIN_NOTIFICATION,
    payload: input,
    priority: 60,
    maxAttempts: 5,
  });
}

export async function enqueueReminderProcessing(triggeredBy: "scheduler" | "manual" = "scheduler") {
  const existing = await prisma.backgroundJob.findFirst({
    where: {
      type: BackgroundJobType.PROCESS_REMINDERS,
      status: {
        in: [BackgroundJobStatus.PENDING, BackgroundJobStatus.PROCESSING],
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (existing) {
    return existing;
  }

  return enqueueBackgroundJob({
    type: BackgroundJobType.PROCESS_REMINDERS,
    payload: { triggeredBy },
    priority: 80,
    maxAttempts: 3,
  });
}

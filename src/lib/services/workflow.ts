import "server-only";

import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

type LogWorkflowEventInput = {
  candidateId?: string | null;
  testAttemptId?: string | null;
  eventType: string;
  actorType: "SYSTEM" | "ADMIN" | "CANDIDATE";
  actorId?: string | null;
  eventPayload?: Prisma.InputJsonValue;
};

export async function logWorkflowEvent(input: LogWorkflowEventInput) {
  return prisma.workflowEvent.create({
    data: {
      candidateId: input.candidateId ?? null,
      testAttemptId: input.testAttemptId ?? null,
      eventType: input.eventType,
      actorType: input.actorType,
      actorId: input.actorId ?? null,
      eventPayload: input.eventPayload ?? undefined,
    },
  });
}

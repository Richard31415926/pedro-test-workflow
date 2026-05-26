import "server-only";

import { AttemptStatus, ResultBand, TestAttemptType } from "@prisma/client";
import { randomBytes } from "node:crypto";

import { MAX_TEST_ATTEMPTS } from "@/lib/constants";
import { EMAIL_TEMPLATE_KEYS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { sendAdminNotification } from "@/lib/services/admin-notifications";
import { generateCertificateForAttempt } from "@/lib/services/certificate";
import { createEmailDraftForAttempt } from "@/lib/services/email";
import { scoreSubmission, SubmissionAnswerInput } from "@/lib/services/scoring";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { buildAppUrl, normalizeEmail } from "@/lib/utils";

function generateToken() {
  return randomBytes(24).toString("hex");
}

function shouldPrepareSecondTestRequest(params: {
  attemptNumber: number;
  resultBand: ResultBand;
}) {
  return params.attemptNumber === 1 && params.resultBand === ResultBand.ELEVEN_PLUS;
}

async function loadInvitation(
  where: { id?: string; token?: string },
  expectedType?: TestAttemptType,
) {
  const invitation = await prisma.invitation.findFirst({
    where,
    include: {
      candidate: true,
      testVersion: {
        include: {
          papers: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { itemNumber: "asc" },
              },
            },
          },
        },
      },
    },
  });

  if (!invitation) {
    throw new Error("Invitation not found.");
  }

  if (invitation.status !== "ACTIVE") {
    throw new Error("This invitation is no longer active.");
  }

  if (invitation.expiresAt && invitation.expiresAt < new Date()) {
    throw new Error("This invitation has expired.");
  }

  if (expectedType && invitation.testVersion.attemptType !== expectedType) {
    throw new Error("Invitation type does not match this submission flow.");
  }

  return invitation;
}

export async function listAttempts(filters?: {
  status?: AttemptStatus;
  resultBand?: ResultBand;
  search?: string;
}) {
  return prisma.testAttempt.findMany({
    where: {
      status: filters?.status,
      resultBand: filters?.resultBand,
      candidate: filters?.search
        ? {
            OR: [
              { fullName: { contains: filters.search, mode: "insensitive" } },
              { email: { contains: filters.search, mode: "insensitive" } },
            ],
          }
        : undefined,
    },
    include: {
      candidate: true,
      testVersion: true,
      followUpRequests: true,
      issuedCertificate: true,
      emailMessages: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function getAttemptDetail(id: string) {
  return prisma.testAttempt.findUnique({
    where: { id },
    include: {
      candidate: true,
      testVersion: true,
      invitation: true,
      parentAttempt: true,
      childAttempts: true,
      issuedCertificate: true,
      answers: {
        include: {
          testPaper: true,
          followUpResponses: true,
        },
        orderBy: [{ testPaper: { sortOrder: "asc" } }, { itemNumber: "asc" }],
      },
      followUpRequests: {
        include: {
          responses: {
            include: {
              attemptAnswer: {
                include: {
                  testPaper: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      },
      emailMessages: {
        include: {
          template: true,
        },
        orderBy: { createdAt: "desc" },
      },
      workflowEvents: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

export async function getInvitationByToken(token: string, expectedType?: TestAttemptType) {
  return loadInvitation({ token }, expectedType);
}

export async function getInvitationById(id: string, expectedType?: TestAttemptType) {
  return loadInvitation({ id }, expectedType);
}

export async function createInvitation(params: {
  fullName: string;
  email: string;
  testVersionId: string;
  expiresAt?: Date | null;
  createdByAdminId: string;
}) {
  const testVersion = await prisma.testVersion.findUniqueOrThrow({
    where: { id: params.testVersionId },
  });

  const email = normalizeEmail(params.email);

  let candidate = await prisma.candidate.findUnique({
    where: { email },
  });

  if (!candidate) {
    candidate = await prisma.candidate.create({
      data: {
        fullName: params.fullName,
        email,
      },
    });
  } else if (candidate.fullName !== params.fullName) {
    candidate = await prisma.candidate.update({
      where: { id: candidate.id },
      data: {
        fullName: params.fullName,
      },
    });
  }

  const attemptNumber = testVersion.attemptType === "FIRST_TEST" ? 1 : 2;

  if (attemptNumber > MAX_TEST_ATTEMPTS) {
    throw new Error("Maximum attempts exceeded.");
  }

  const invitation = await prisma.invitation.create({
    data: {
      candidateId: candidate.id,
      testVersionId: testVersion.id,
      attemptNumber,
      token: generateToken(),
      status: "ACTIVE",
      expiresAt: params.expiresAt ?? null,
      createdByAdminId: params.createdByAdminId,
    },
    include: {
      candidate: true,
      testVersion: true,
    },
  });

  await logWorkflowEvent({
    candidateId: candidate.id,
    eventType: "invitation.created",
    actorType: "ADMIN",
    actorId: params.createdByAdminId,
    eventPayload: {
      invitationId: invitation.id,
      attemptNumber,
      testVersionId: testVersion.id,
    },
  });

  return invitation;
}

async function submitAttemptForInvitation(params: {
  invitation: Awaited<ReturnType<typeof getInvitationByToken>>;
  fullName: string;
  email: string;
  answers: SubmissionAnswerInput[];
}) {
  const { invitation } = params;

  const duplicateAttempt = await prisma.testAttempt.findUnique({
    where: {
      candidateId_attemptNumber: {
        candidateId: invitation.candidateId,
        attemptNumber: invitation.attemptNumber,
      },
    },
  });

  if (duplicateAttempt) {
    throw new Error("This invitation has already been used.");
  }

  const score = scoreSubmission(
    invitation.testVersion.papers.map((paper) => ({
      id: paper.id,
      paperCode: paper.paperCode,
      displayName: paper.displayName,
      items: paper.items.map((item) => ({
        itemNumber: item.itemNumber,
        correctAnswer: item.correctAnswer,
        justificationText: item.justificationText,
      })),
    })),
    params.answers,
  );

  const parentAttempt =
    invitation.attemptNumber === 2
      ? await prisma.testAttempt.findUnique({
          where: {
            candidateId_attemptNumber: {
              candidateId: invitation.candidateId,
              attemptNumber: 1,
            },
          },
        })
      : null;

  const updatedAttempt = await prisma.$transaction(async (tx) => {
    await tx.candidate.update({
      where: { id: invitation.candidateId },
      data: {
        fullName: params.fullName,
        email: normalizeEmail(params.email),
      },
    });

    const attempt = await tx.testAttempt.create({
      data: {
        candidateId: invitation.candidateId,
        testVersionId: invitation.testVersionId,
        invitationId: invitation.id,
        parentAttemptId: parentAttempt?.id ?? null,
        attemptNumber: invitation.attemptNumber,
        status:
          score.resultBand === ResultBand.ZERO_TO_FIVE
            ? "READY_FOR_CERTIFICATE"
            : score.resultBand === ResultBand.SIX_TO_TEN
              ? "FOLLOW_UP_PENDING"
              : "FAILED",
        submittedAt: new Date(),
        scoredAt: new Date(),
        totalErrors: score.totalErrors,
        resultBand: score.resultBand,
        followUpRequired: score.resultBand === ResultBand.SIX_TO_TEN,
        secondTestRequestToken: shouldPrepareSecondTestRequest({
          attemptNumber: invitation.attemptNumber,
          resultBand: score.resultBand,
        })
          ? generateToken()
          : null,
      },
    });

    await tx.attemptAnswer.createMany({
      data: score.scoredAnswers.map((answer) => ({
        testAttemptId: attempt.id,
        testPaperId: answer.paperId,
        itemNumber: answer.itemNumber,
        submittedAnswer: answer.submittedAnswer,
        correctAnswer: answer.correctAnswer,
        isCorrect: answer.isCorrect,
        justificationText: answer.justificationText,
      })),
    });

    if (score.resultBand === ResultBand.SIX_TO_TEN) {
      await tx.followUpRequest.create({
        data: {
          testAttemptId: attempt.id,
          token: generateToken(),
          status: "PENDING",
        },
      });
    }

    await tx.invitation.update({
      where: { id: invitation.id },
      data: {
        status: "USED",
        sentAt: invitation.sentAt ?? new Date(),
      },
    });

    return attempt;
  });

  await logWorkflowEvent({
    candidateId: invitation.candidateId,
    testAttemptId: updatedAttempt.id,
    eventType: "attempt.submitted",
    actorType: "CANDIDATE",
    eventPayload: {
      invitationId: invitation.id,
      attemptNumber: invitation.attemptNumber,
    },
  });

  await logWorkflowEvent({
    candidateId: invitation.candidateId,
    testAttemptId: updatedAttempt.id,
    eventType: "attempt.scored",
    actorType: "SYSTEM",
    eventPayload: {
      totalErrors: score.totalErrors,
      resultBand: score.resultBand,
    },
  });

  if (score.resultBand === ResultBand.ZERO_TO_FIVE) {
    await generateCertificateForAttempt(updatedAttempt.id);
  }

  await createEmailDraftForAttempt(updatedAttempt.id);

  return prisma.testAttempt.findUniqueOrThrow({
    where: { id: updatedAttempt.id },
    include: {
      candidate: true,
      issuedCertificate: true,
      followUpRequests: true,
    },
  });
}

export async function submitAttemptByToken(params: {
  token: string;
  fullName: string;
  email: string;
  answers: SubmissionAnswerInput[];
  expectedType: TestAttemptType;
}) {
  const invitation = await getInvitationByToken(params.token, params.expectedType);

  return submitAttemptForInvitation({
    invitation,
    fullName: params.fullName,
    email: params.email,
    answers: params.answers,
  });
}

export async function submitAttemptByInvitationId(params: {
  invitationId: string;
  fullName: string;
  email: string;
  answers: SubmissionAnswerInput[];
  expectedType: TestAttemptType;
}) {
  const invitation = await getInvitationById(params.invitationId, params.expectedType);

  return submitAttemptForInvitation({
    invitation,
    fullName: params.fullName,
    email: params.email,
    answers: params.answers,
  });
}

export async function getPublicTestVersion(id: string, expectedType: TestAttemptType) {
  const testVersion = await prisma.testVersion.findUnique({
    where: { id },
    include: {
      papers: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            orderBy: { itemNumber: "asc" },
          },
        },
      },
    },
  });

  if (!testVersion || !testVersion.isActive) {
    throw new Error("Test version not found.");
  }

  if (testVersion.attemptType !== expectedType) {
    throw new Error("Test version type does not match this submission flow.");
  }

  return testVersion;
}

export async function submitAttemptByTestVersionId(params: {
  testVersionId: string;
  fullName: string;
  email: string;
  answers: SubmissionAnswerInput[];
  expectedType: TestAttemptType;
}) {
  const testVersion = await getPublicTestVersion(params.testVersionId, params.expectedType);
  const email = normalizeEmail(params.email);
  const attemptNumber = params.expectedType === TestAttemptType.FIRST_TEST ? 1 : 2;

  let candidate = await prisma.candidate.findUnique({
    where: { email },
  });

  const existingAttempt =
    candidate
      ? await prisma.testAttempt.findUnique({
          where: {
            candidateId_attemptNumber: {
              candidateId: candidate.id,
              attemptNumber,
            },
          },
        })
      : null;

  if (existingAttempt) {
    throw new Error(
      attemptNumber === 1
        ? "This candidate has already submitted the first accuracy test."
        : "This candidate has already submitted the second accuracy test.",
    );
  }

  let parentAttempt = null;

  if (attemptNumber === 2) {
    if (!candidate) {
      throw new Error(
        "The second accuracy test is only available after a first test has been recorded for this email address.",
      );
    }

    parentAttempt = await prisma.testAttempt.findUnique({
      where: {
        candidateId_attemptNumber: {
          candidateId: candidate.id,
          attemptNumber: 1,
        },
      },
    });

    if (!parentAttempt) {
      throw new Error("A completed first accuracy test is required before the second test.");
    }

    if (parentAttempt.resultBand !== ResultBand.ELEVEN_PLUS) {
      throw new Error("This candidate is not eligible to sit the second accuracy test.");
    }
  }

  if (!candidate) {
    candidate = await prisma.candidate.create({
      data: {
        fullName: params.fullName,
        email,
      },
    });
  } else if (candidate.fullName !== params.fullName) {
    candidate = await prisma.candidate.update({
      where: { id: candidate.id },
      data: {
        fullName: params.fullName,
      },
    });
  }

  const score = scoreSubmission(
    testVersion.papers.map((paper) => ({
      id: paper.id,
      paperCode: paper.paperCode,
      displayName: paper.displayName,
      items: paper.items.map((item) => ({
        itemNumber: item.itemNumber,
        correctAnswer: item.correctAnswer,
        justificationText: item.justificationText,
      })),
    })),
    params.answers,
  );

  const updatedAttempt = await prisma.$transaction(async (tx) => {
    await tx.candidate.update({
      where: { id: candidate.id },
      data: {
        fullName: params.fullName,
        email,
      },
    });

    const attempt = await tx.testAttempt.create({
      data: {
        candidateId: candidate.id,
        testVersionId: testVersion.id,
        invitationId: null,
        parentAttemptId: parentAttempt?.id ?? null,
        attemptNumber,
        status:
          score.resultBand === ResultBand.ZERO_TO_FIVE
            ? "READY_FOR_CERTIFICATE"
            : score.resultBand === ResultBand.SIX_TO_TEN
              ? "FOLLOW_UP_PENDING"
              : "FAILED",
        submittedAt: new Date(),
        scoredAt: new Date(),
        totalErrors: score.totalErrors,
        resultBand: score.resultBand,
        followUpRequired: score.resultBand === ResultBand.SIX_TO_TEN,
        secondTestRequestToken: shouldPrepareSecondTestRequest({
          attemptNumber,
          resultBand: score.resultBand,
        })
          ? generateToken()
          : null,
      },
    });

    await tx.attemptAnswer.createMany({
      data: score.scoredAnswers.map((answer) => ({
        testAttemptId: attempt.id,
        testPaperId: answer.paperId,
        itemNumber: answer.itemNumber,
        submittedAnswer: answer.submittedAnswer,
        correctAnswer: answer.correctAnswer,
        isCorrect: answer.isCorrect,
        justificationText: answer.justificationText,
      })),
    });

    if (score.resultBand === ResultBand.SIX_TO_TEN) {
      await tx.followUpRequest.create({
        data: {
          testAttemptId: attempt.id,
          token: generateToken(),
          status: "PENDING",
        },
      });
    }

    return attempt;
  });

  await logWorkflowEvent({
    candidateId: candidate.id,
    testAttemptId: updatedAttempt.id,
    eventType: "attempt.submitted",
    actorType: "CANDIDATE",
    eventPayload: {
      attemptNumber,
      testVersionId: testVersion.id,
      accessMode: "public_test_version_link",
    },
  });

  await logWorkflowEvent({
    candidateId: candidate.id,
    testAttemptId: updatedAttempt.id,
    eventType: "attempt.scored",
    actorType: "SYSTEM",
    eventPayload: {
      totalErrors: score.totalErrors,
      resultBand: score.resultBand,
    },
  });

  if (score.resultBand === ResultBand.ZERO_TO_FIVE) {
    await generateCertificateForAttempt(updatedAttempt.id);
  }

  await createEmailDraftForAttempt(updatedAttempt.id);

  return prisma.testAttempt.findUniqueOrThrow({
    where: { id: updatedAttempt.id },
    include: {
      candidate: true,
      issuedCertificate: true,
      followUpRequests: true,
    },
  });
}

export async function rescoreAttempt(id: string, actorId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id },
    include: {
      testVersion: {
        include: {
          papers: {
            orderBy: { sortOrder: "asc" },
            include: {
              items: {
                orderBy: { itemNumber: "asc" },
              },
            },
          },
        },
      },
      answers: {
        include: {
          testPaper: true,
        },
      },
      followUpRequests: true,
    },
  });

  const score = scoreSubmission(
    attempt.testVersion.papers.map((paper) => ({
      id: paper.id,
      paperCode: paper.paperCode,
      displayName: paper.displayName,
      items: paper.items.map((item) => ({
        itemNumber: item.itemNumber,
        correctAnswer: item.correctAnswer,
        justificationText: item.justificationText,
      })),
    })),
    attempt.answers.map((answer) => ({
      paperCode: answer.testPaper.paperCode,
      itemNumber: answer.itemNumber,
      submittedAnswer: answer.submittedAnswer,
    })),
  );

  await prisma.$transaction(async (tx) => {
    for (const answer of score.scoredAnswers) {
      await tx.attemptAnswer.update({
        where: {
          testAttemptId_testPaperId_itemNumber: {
            testAttemptId: id,
            testPaperId: answer.paperId,
            itemNumber: answer.itemNumber,
          },
        },
        data: {
          correctAnswer: answer.correctAnswer,
          isCorrect: answer.isCorrect,
          justificationText: answer.justificationText,
        },
      });
    }

    await tx.testAttempt.update({
      where: { id },
      data: {
        scoredAt: new Date(),
        totalErrors: score.totalErrors,
        resultBand: score.resultBand,
        followUpRequired: score.resultBand === ResultBand.SIX_TO_TEN,
        secondTestRequestToken:
          attempt.attemptNumber === 1 && score.resultBand === ResultBand.ELEVEN_PLUS
            ? attempt.secondTestRequestToken ?? generateToken()
            : null,
        secondTestRequestedAt:
          attempt.attemptNumber === 1 && score.resultBand === ResultBand.ELEVEN_PLUS
            ? attempt.secondTestRequestedAt
            : null,
        status:
          score.resultBand === ResultBand.ZERO_TO_FIVE
            ? attempt.certificateIssued
              ? "PASSED"
              : "READY_FOR_CERTIFICATE"
            : score.resultBand === ResultBand.SIX_TO_TEN
              ? attempt.followUpRequests.some((request) => request.status === "SUBMITTED")
                ? "FOLLOW_UP_SUBMITTED"
                : "FOLLOW_UP_PENDING"
              : "FAILED",
      },
    });
  });

  await logWorkflowEvent({
    candidateId: attempt.candidateId,
    testAttemptId: attempt.id,
    eventType: "attempt.rescored",
    actorType: "ADMIN",
    actorId,
    eventPayload: {
      totalErrors: score.totalErrors,
      resultBand: score.resultBand,
    },
  });

  return getAttemptDetail(id);
}

export async function createFollowUpRequestForAttempt(attemptId: string, adminId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      followUpRequests: true,
    },
  });

  if (attempt.resultBand !== ResultBand.SIX_TO_TEN) {
    throw new Error("Only 6-10 error attempts can receive follow-up requests.");
  }

  const existing = attempt.followUpRequests.find((request) =>
    ["PENDING", "SUBMITTED"].includes(request.status),
  );

  if (existing) {
    return existing;
  }

  const request = await prisma.followUpRequest.create({
    data: {
      testAttemptId: attemptId,
      token: generateToken(),
      status: "PENDING",
    },
  });

  await prisma.testAttempt.update({
    where: { id: attemptId },
    data: {
      followUpRequired: true,
      status: "FOLLOW_UP_PENDING",
    },
  });

  await logWorkflowEvent({
    candidateId: attempt.candidateId,
    testAttemptId: attemptId,
    eventType: "follow_up.request_created",
    actorType: "ADMIN",
    actorId: adminId,
    eventPayload: {
      followUpRequestId: request.id,
    },
  });

  await createEmailDraftForAttempt(attemptId, adminId, EMAIL_TEMPLATE_KEYS.followUpRequired, true);

  return request;
}

async function loadFollowUp(where: { id?: string; token?: string }) {
  const request = await prisma.followUpRequest.findFirst({
    where,
    include: {
      testAttempt: {
        include: {
          candidate: true,
          testVersion: true,
          answers: {
            where: { isCorrect: false },
            include: {
              testPaper: true,
            },
            orderBy: [{ testPaper: { sortOrder: "asc" } }, { itemNumber: "asc" }],
          },
        },
      },
      responses: true,
    },
  });

  if (!request) {
    throw new Error("Follow-up request not found.");
  }

  return request;
}

export async function getFollowUpByToken(token: string) {
  return loadFollowUp({ token });
}

export async function getFollowUpById(id: string) {
  return loadFollowUp({ id });
}

async function submitFollowUpRequest(params: {
  request: Awaited<ReturnType<typeof getFollowUpByToken>>;
  responses: Array<{
    paperCode: string;
    itemNumber: number;
    responseText?: string | null;
    acknowledged: boolean;
  }>;
}) {
  const { request } = params;

  if (request.status === "APPROVED") {
    throw new Error("This follow-up request has already been approved.");
  }

  if (request.status === "REJECTED") {
    throw new Error("This follow-up request has already been reviewed.");
  }

  const answerMap = new Map(
    request.testAttempt.answers.map((answer) => [
      `${answer.testPaper.paperCode}:${answer.itemNumber}`,
      answer,
    ]),
  );
  const submittedKeys = new Set(params.responses.map((response) => `${response.paperCode}:${response.itemNumber}`));

  if (submittedKeys.size !== answerMap.size || !Array.from(answerMap.keys()).every((key) => submittedKeys.has(key))) {
    throw new Error("Please submit a response for every incorrect item.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.followUpResponse.deleteMany({
      where: { followUpRequestId: request.id },
    });

    for (const response of params.responses) {
      const answer = answerMap.get(`${response.paperCode}:${response.itemNumber}`);
      if (!answer) {
        throw new Error(`Unknown follow-up item ${response.paperCode} item ${response.itemNumber}.`);
      }

      const responseText = response.responseText?.trim() ?? "";
      if (!responseText) {
        throw new Error(`Please provide feedback for ${response.paperCode} item ${response.itemNumber}.`);
      }

      await tx.followUpResponse.create({
        data: {
          followUpRequestId: request.id,
          attemptAnswerId: answer.id,
          responseText,
          acknowledged: true,
        },
      });
    }

    await tx.followUpRequest.update({
      where: { id: request.id },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
      },
    });

    await tx.testAttempt.update({
      where: { id: request.testAttemptId },
      data: {
        status: "FOLLOW_UP_SUBMITTED",
      },
    });
  });

  await logWorkflowEvent({
    candidateId: request.testAttempt.candidateId,
    testAttemptId: request.testAttemptId,
    eventType: "follow_up.submitted",
    actorType: "CANDIDATE",
    eventPayload: {
      followUpRequestId: request.id,
    },
  });

  await sendAdminNotification({
    subject: `PEDro admin action required: follow-up review for ${request.testAttempt.candidate.fullName}`,
    body: [
      "A candidate has submitted item-by-item follow-up responses for a 6-10 error attempt.",
      `Candidate: ${request.testAttempt.candidate.fullName} <${request.testAttempt.candidate.email}>`,
      `Attempt number: ${request.testAttempt.attemptNumber}`,
      `Open follow-up review: ${buildAppUrl(`/admin/follow-ups/${request.id}`)}`,
    ].join("\n\n"),
    candidateId: request.testAttempt.candidateId,
    testAttemptId: request.testAttemptId,
    eventType: "admin_notification.follow_up_review_required",
    eventPayload: {
      followUpRequestId: request.id,
    },
  });

  return getFollowUpById(request.id);
}

export async function submitFollowUpByToken(params: {
  token: string;
  responses: Array<{
    paperCode: string;
    itemNumber: number;
    responseText?: string | null;
    acknowledged: boolean;
  }>;
}) {
  const request = await getFollowUpByToken(params.token);
  return submitFollowUpRequest({
    request,
    responses: params.responses,
  });
}

export async function submitFollowUpById(params: {
  followUpRequestId: string;
  responses: Array<{
    paperCode: string;
    itemNumber: number;
    responseText?: string | null;
    acknowledged: boolean;
  }>;
}) {
  const request = await getFollowUpById(params.followUpRequestId);
  return submitFollowUpRequest({
    request,
    responses: params.responses,
  });
}

export async function reviewFollowUp(params: {
  id: string;
  action: "approve" | "reject";
  adminId: string;
  adminNotes?: string | null;
}) {
  const request = await prisma.followUpRequest.findUniqueOrThrow({
    where: { id: params.id },
    include: {
      testAttempt: {
        include: {
          candidate: true,
        },
      },
    },
  });

  const approved = params.action === "approve";

  await prisma.$transaction(async (tx) => {
    await tx.followUpRequest.update({
      where: { id: params.id },
      data: {
        status: approved ? "APPROVED" : "REJECTED",
        reviewedAt: new Date(),
        reviewedByAdminId: params.adminId,
        adminNotes: params.adminNotes ?? null,
      },
    });

    await tx.testAttempt.update({
      where: { id: request.testAttemptId },
      data: {
        status: approved ? "READY_FOR_CERTIFICATE" : "FOLLOW_UP_REJECTED",
      },
    });
  });

  await logWorkflowEvent({
    candidateId: request.testAttempt.candidateId,
    testAttemptId: request.testAttemptId,
    eventType: approved ? "follow_up.approved" : "follow_up.rejected",
    actorType: "ADMIN",
    actorId: params.adminId,
    eventPayload: {
      followUpRequestId: request.id,
      adminNotes: params.adminNotes ?? null,
    },
  });

  if (approved) {
    await generateCertificateForAttempt(request.testAttemptId, params.adminId);
    await createEmailDraftForAttempt(
      request.testAttemptId,
      params.adminId,
      EMAIL_TEMPLATE_KEYS.passDirect,
      true,
    );
  }

  return prisma.followUpRequest.findUniqueOrThrow({
    where: { id: params.id },
    include: {
      testAttempt: {
        include: {
          candidate: true,
        },
      },
      responses: {
        include: {
          attemptAnswer: {
            include: {
              testPaper: true,
            },
          },
        },
      },
    },
  });
}

export async function createSecondTestInvitation(attemptId: string, adminId: string) {
  const attempt = await prisma.testAttempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: {
      candidate: true,
      testVersion: true,
    },
  });

  if (attempt.attemptNumber >= MAX_TEST_ATTEMPTS) {
    throw new Error("No more test attempts are available.");
  }

  if (attempt.resultBand !== ResultBand.ELEVEN_PLUS) {
    throw new Error("Only 11+ error attempts can move to a second test.");
  }

  const existingAttempt = await prisma.testAttempt.findUnique({
    where: {
      candidateId_attemptNumber: {
        candidateId: attempt.candidateId,
        attemptNumber: 2,
      },
    },
  });

  if (existingAttempt) {
    throw new Error("A second attempt already exists for this candidate.");
  }

  const secondVersion = await prisma.testVersion.findFirst({
    where: {
      attemptType: "SECOND_TEST",
      language: attempt.testVersion.language,
      isActive: true,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!secondVersion) {
    throw new Error("No active second-test version is available for this language.");
  }

  const existingInvitation = await prisma.invitation.findFirst({
    where: {
      candidateId: attempt.candidateId,
      attemptNumber: 2,
      status: "ACTIVE",
    },
  });

  const invitation =
    existingInvitation ??
    (await prisma.invitation.create({
      data: {
        candidateId: attempt.candidateId,
        testVersionId: secondVersion.id,
        attemptNumber: 2,
        token: generateToken(),
        status: "ACTIVE",
        createdByAdminId: adminId,
      },
    }));

  await logWorkflowEvent({
    candidateId: attempt.candidateId,
    testAttemptId: attempt.id,
    eventType: "second_test.invitation_created",
    actorType: "ADMIN",
    actorId: adminId,
    eventPayload: {
      invitationId: invitation.id,
      testVersionId: secondVersion.id,
    },
  });

  await createEmailDraftForAttempt(attempt.id, adminId, "second_test_invitation", true);

  return invitation;
}

export async function getSecondTestRequestByToken(token: string) {
  const attempt = await prisma.testAttempt.findFirst({
    where: {
      secondTestRequestToken: token,
      attemptNumber: 1,
      resultBand: ResultBand.ELEVEN_PLUS,
    },
    include: {
      candidate: {
        include: {
          profile: true,
        },
      },
      childAttempts: true,
      emailMessages: {
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

  if (!attempt) {
    throw new Error("Second-test request link was not found.");
  }

  return attempt;
}

export async function submitSecondTestRequestByToken(token: string) {
  const attempt = await getSecondTestRequestByToken(token);

  if (attempt.childAttempts.length > 0) {
    throw new Error("A second test has already been recorded for this candidate.");
  }

  if (attempt.secondTestRequestedAt) {
    return attempt;
  }

  const updatedAttempt = await prisma.testAttempt.update({
    where: { id: attempt.id },
    data: {
      secondTestRequestedAt: new Date(),
    },
    include: {
      candidate: {
        include: {
          profile: true,
        },
      },
      childAttempts: true,
    },
  });

  await logWorkflowEvent({
    candidateId: updatedAttempt.candidateId,
    testAttemptId: updatedAttempt.id,
    eventType: "second_test.requested_by_candidate",
    actorType: "CANDIDATE",
    eventPayload: {
      secondTestRequestToken: token,
    },
  });

  await sendAdminNotification({
    subject: `PEDro admin action required: second test requested by ${updatedAttempt.candidate.fullName}`,
    body: [
      "A candidate with 11+ errors has confirmed that they are ready to sit the second accuracy test.",
      `Candidate: ${updatedAttempt.candidate.fullName} <${updatedAttempt.candidate.email}>`,
      `Free PEDro training self-report: ${
        updatedAttempt.candidate.profile?.selfReportedFreeTraining ? "Yes" : "No"
      }`,
      `Open attempt: ${buildAppUrl(`/admin/attempts/${updatedAttempt.id}`)}`,
      `Create the second-test invitation from the attempt actions panel.`,
    ].join("\n\n"),
    candidateId: updatedAttempt.candidateId,
    testAttemptId: updatedAttempt.id,
    eventType: "admin_notification.second_test_requested",
    eventPayload: {
      attemptId: updatedAttempt.id,
    },
  });

  return updatedAttempt;
}

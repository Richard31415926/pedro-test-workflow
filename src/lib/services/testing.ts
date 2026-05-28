import { randomBytes } from "node:crypto";

import { TestAttemptType, YesNoAnswer } from "@prisma/client";

import {
  AdminTestingLanguage,
  AdminTestingScenarioKey,
  AdminTestingScenarioResult,
  getAdminTestingScenarioDefinition,
  isAdminTestingEnabled,
} from "@/lib/testing-tools";
import { prisma } from "@/lib/prisma";
import { registerCandidateProfile } from "@/lib/services/registration";
import {
  createSecondTestInvitation,
  submitAttemptByTestVersionId,
} from "@/lib/services/attempts";
import { generateCertificateForAttempt } from "@/lib/services/certificate";
import { createEmailDraftForAttempt } from "@/lib/services/email";
import { logWorkflowEvent } from "@/lib/services/workflow";
import { slugify } from "@/lib/utils";
import {
  buildFollowUpAccessPath,
  buildTestVersionAccessPath,
} from "@/lib/workflow-links";

function getScenarioIdentity(label: string) {
  const stamp = new Date().toISOString().replaceAll(/[-:TZ.]/g, "").slice(0, 14);
  const nonce = randomBytes(3).toString("hex");
  const slug = slugify(`${label}-${stamp}-${nonce}`);

  return {
    fullName: `Scenario ${label} ${stamp}`,
    email: `scenario+${slug}@example.com`,
  };
}

function invertAnswer(value: YesNoAnswer) {
  return value === YesNoAnswer.YES ? YesNoAnswer.NO : YesNoAnswer.YES;
}

async function registerScenarioCandidate(params: {
  fullName: string;
  email: string;
  preferredLanguage: string;
}) {
  return registerCandidateProfile({
    fullName: params.fullName,
    email: params.email,
    preferredLanguage: params.preferredLanguage,
    country: "Australia",
    organisation: "PEDro QA Sandbox",
    roleTitle: "Scenario Tester",
    wantsToVolunteer: true,
    consentToContact: true,
    notes: "Automatically generated testing scenario candidate.",
  });
}

async function getActiveVersion(attemptType: TestAttemptType, language?: string) {
  const include = {
    papers: {
      orderBy: { sortOrder: "asc" as const },
      include: {
        items: {
          orderBy: { itemNumber: "asc" as const },
        },
      },
    },
  };

  const version =
    (language
      ? await prisma.testVersion.findFirst({
          where: {
            attemptType,
            language,
            isActive: true,
          },
          include,
          orderBy: { createdAt: "desc" },
        })
      : await prisma.testVersion.findFirst({
          where: {
            attemptType,
            language: "English",
            isActive: true,
          },
          include,
          orderBy: { createdAt: "desc" },
        })) ??
    (language
      ? null
      : await prisma.testVersion.findFirst({
          where: {
            attemptType,
            isActive: true,
          },
          include,
          orderBy: { createdAt: "desc" },
        }));

  if (!version) {
    throw new Error(
      language
        ? `No active ${attemptType === "FIRST_TEST" ? "first" : "second"} test version is available for ${language}.`
        : `No active ${attemptType === "FIRST_TEST" ? "first" : "second"} test version is available.`,
    );
  }

  return version;
}

function buildAnswersForErrorCount(
  version: Awaited<ReturnType<typeof getActiveVersion>>,
  errorCount: number,
) {
  const answers = version.papers.flatMap((paper) =>
    paper.items.map((item) => ({
      paperCode: paper.paperCode,
      itemNumber: item.itemNumber,
      submittedAnswer: item.correctAnswer,
    })),
  );

  if (errorCount > answers.length) {
    throw new Error(`Requested ${errorCount} errors but the test only has ${answers.length} items.`);
  }

  return answers.map((answer, index) => ({
    ...answer,
    submittedAnswer:
      index < errorCount ? invertAnswer(answer.submittedAnswer) : answer.submittedAnswer,
  }));
}

async function seedSubmittedFollowUpState(followUpRequestId: string, adminId: string) {
  const request = await prisma.followUpRequest.findUniqueOrThrow({
    where: { id: followUpRequestId },
    include: {
      testAttempt: {
        include: {
          candidate: true,
          answers: {
            where: { isCorrect: false },
            include: {
              testPaper: true,
            },
            orderBy: [{ testPaper: { sortOrder: "asc" } }, { itemNumber: "asc" }],
          },
        },
      },
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.followUpResponse.deleteMany({
      where: { followUpRequestId },
    });

    for (const answer of request.testAttempt.answers) {
      await tx.followUpResponse.create({
        data: {
          followUpRequestId,
          attemptAnswerId: answer.id,
          responseText: `Scenario response for ${answer.testPaper.displayName} item ${answer.itemNumber}.`,
          acknowledged: true,
        },
      });
    }

    await tx.followUpRequest.update({
      where: { id: followUpRequestId },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        reviewedAt: null,
        reviewedByAdminId: null,
        adminNotes: null,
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
    eventType: "testing.follow_up_seeded_as_submitted",
    actorType: "ADMIN",
    actorId: adminId,
    eventPayload: {
      followUpRequestId,
      suppressedAdminNotification: true,
    },
  });
}

async function finalizePassScenario(attemptId: string, adminId: string) {
  await generateCertificateForAttempt(attemptId, adminId);
  await createEmailDraftForAttempt(attemptId, adminId);
}

async function buildScenarioResult(params: {
  scenarioKey: AdminTestingScenarioKey;
  candidateId: string;
  firstVersionId?: string | null;
  secondVersionId?: string | null;
  note?: string;
}) {
  const definition = getAdminTestingScenarioDefinition(params.scenarioKey);
  if (!definition) {
    throw new Error("Unknown testing scenario.");
  }

  const candidate = await prisma.candidate.findUniqueOrThrow({
    where: { id: params.candidateId },
    include: {
      attempts: {
        include: {
          testVersion: true,
          followUpRequests: {
            orderBy: { createdAt: "desc" },
          },
          issuedCertificate: true,
        },
        orderBy: { attemptNumber: "asc" },
      },
      emails: {
        include: {
          template: true,
        },
        orderBy: { createdAt: "desc" },
        take: 5,
      },
    },
  });

  const links = new Map<string, string>();
  links.set("Candidate detail", `/admin/candidates/${candidate.id}`);

  if (params.firstVersionId) {
    links.set(
      "First test fixed link",
      buildTestVersionAccessPath({
        id: params.firstVersionId,
        attemptType: TestAttemptType.FIRST_TEST,
      }),
    );
  }

  if (params.secondVersionId) {
    links.set(
      "Second test fixed link",
      buildTestVersionAccessPath({
        id: params.secondVersionId,
        attemptType: TestAttemptType.SECOND_TEST,
      }),
    );
  }

  for (const attempt of candidate.attempts) {
    links.set(`Attempt ${attempt.attemptNumber} detail`, `/admin/attempts/${attempt.id}`);

    const request = attempt.followUpRequests[0];
    if (request) {
      links.set(`Attempt ${attempt.attemptNumber} follow-up review`, `/admin/follow-ups/${request.id}`);
      links.set(
        `Attempt ${attempt.attemptNumber} follow-up public link`,
        buildFollowUpAccessPath({ id: request.id, token: request.token }, "SECURE"),
      );
    }

    if (attempt.issuedCertificate) {
      links.set(
        `Attempt ${attempt.attemptNumber} certificate PDF`,
        `/api/admin/certificates/${attempt.issuedCertificate.id}/download`,
      );
    }
  }

  for (const email of candidate.emails.slice(0, 3)) {
    links.set(
      `Email draft: ${email.template?.name ?? email.subjectRendered}`,
      `/admin/emails/${email.id}`,
    );
  }

  return {
    scenarioKey: params.scenarioKey,
    scenarioLabel: definition.label,
    note: params.note,
    candidate: {
      id: candidate.id,
      fullName: candidate.fullName,
      email: candidate.email,
    },
    attempts: candidate.attempts.map((attempt) => ({
      id: attempt.id,
      attemptNumber: attempt.attemptNumber,
      versionName: attempt.testVersion.name,
      status: attempt.status,
      resultBand: attempt.resultBand,
      totalErrors: attempt.totalErrors,
    })),
    emails: candidate.emails.map((email) => ({
      id: email.id,
      status: email.status,
      templateName: email.template?.name ?? "Manual draft",
      subject: email.subjectRendered,
    })),
    links: Array.from(links.entries()).map(([label, href]) => ({ label, href })),
  } satisfies AdminTestingScenarioResult;
}

export async function generateAdminTestingScenario(params: {
  scenarioKey: AdminTestingScenarioKey;
  language: AdminTestingLanguage;
  adminId: string;
}) {
  if (!isAdminTestingEnabled()) {
    throw new Error("Admin testing tools are disabled in this environment.");
  }

  switch (params.scenarioKey) {
    case "first_pass": {
      const version = await getActiveVersion(TestAttemptType.FIRST_TEST, params.language);
      const identity = getScenarioIdentity("first-pass");
      await registerScenarioCandidate({
        fullName: identity.fullName,
        email: identity.email,
        preferredLanguage: version.language,
      });
      const attempt = await submitAttemptByTestVersionId({
        testVersionId: version.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(version, 3),
        expectedType: TestAttemptType.FIRST_TEST,
      });

      await finalizePassScenario(attempt.id, params.adminId);

      await logWorkflowEvent({
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        eventType: "testing.scenario_generated",
        actorType: "ADMIN",
        actorId: params.adminId,
        eventPayload: {
          scenarioKey: params.scenarioKey,
        },
      });

      return buildScenarioResult({
        scenarioKey: params.scenarioKey,
        candidateId: attempt.candidateId,
        firstVersionId: version.id,
      });
    }

    case "follow_up_pending": {
      const version = await getActiveVersion(TestAttemptType.FIRST_TEST, params.language);
      const identity = getScenarioIdentity("follow-up-pending");
      await registerScenarioCandidate({
        fullName: identity.fullName,
        email: identity.email,
        preferredLanguage: version.language,
      });
      const attempt = await submitAttemptByTestVersionId({
        testVersionId: version.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(version, 8),
        expectedType: TestAttemptType.FIRST_TEST,
      });

      await logWorkflowEvent({
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        eventType: "testing.scenario_generated",
        actorType: "ADMIN",
        actorId: params.adminId,
        eventPayload: {
          scenarioKey: params.scenarioKey,
        },
      });

      return buildScenarioResult({
        scenarioKey: params.scenarioKey,
        candidateId: attempt.candidateId,
        firstVersionId: version.id,
      });
    }

    case "follow_up_submitted": {
      const version = await getActiveVersion(TestAttemptType.FIRST_TEST, params.language);
      const identity = getScenarioIdentity("follow-up-submitted");
      await registerScenarioCandidate({
        fullName: identity.fullName,
        email: identity.email,
        preferredLanguage: version.language,
      });
      const attempt = await submitAttemptByTestVersionId({
        testVersionId: version.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(version, 8),
        expectedType: TestAttemptType.FIRST_TEST,
      });

      const followUpRequestId = attempt.followUpRequests[0]?.id;
      if (!followUpRequestId) {
        throw new Error("Failed to create a follow-up request for the scenario candidate.");
      }

      await seedSubmittedFollowUpState(followUpRequestId, params.adminId);

      await logWorkflowEvent({
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        eventType: "testing.scenario_generated",
        actorType: "ADMIN",
        actorId: params.adminId,
        eventPayload: {
          scenarioKey: params.scenarioKey,
          followUpRequestId,
        },
      });

      return buildScenarioResult({
        scenarioKey: params.scenarioKey,
        candidateId: attempt.candidateId,
        firstVersionId: version.id,
        note: "Admin reminder emails are intentionally suppressed for this seeded follow-up state.",
      });
    }

    case "second_test_invitation": {
      const version = await getActiveVersion(TestAttemptType.FIRST_TEST, params.language);
      const identity = getScenarioIdentity("second-test-invitation");
      await registerScenarioCandidate({
        fullName: identity.fullName,
        email: identity.email,
        preferredLanguage: version.language,
      });
      const attempt = await submitAttemptByTestVersionId({
        testVersionId: version.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(version, 12),
        expectedType: TestAttemptType.FIRST_TEST,
      });

      const invitation = await createSecondTestInvitation(attempt.id, params.adminId);

      await logWorkflowEvent({
        candidateId: attempt.candidateId,
        testAttemptId: attempt.id,
        eventType: "testing.scenario_generated",
        actorType: "ADMIN",
        actorId: params.adminId,
        eventPayload: {
          scenarioKey: params.scenarioKey,
          secondInvitationId: invitation.id,
        },
      });

      return buildScenarioResult({
        scenarioKey: params.scenarioKey,
        candidateId: attempt.candidateId,
        firstVersionId: version.id,
        secondVersionId: invitation.testVersionId,
      });
    }

    case "second_test_pass": {
      const firstVersion = await getActiveVersion(TestAttemptType.FIRST_TEST, params.language);
      const secondVersion = await getActiveVersion(
        TestAttemptType.SECOND_TEST,
        firstVersion.language,
      );
      const identity = getScenarioIdentity("second-test-pass");
      await registerScenarioCandidate({
        fullName: identity.fullName,
        email: identity.email,
        preferredLanguage: firstVersion.language,
      });
      const firstAttempt = await submitAttemptByTestVersionId({
        testVersionId: firstVersion.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(firstVersion, 12),
        expectedType: TestAttemptType.FIRST_TEST,
      });

      const secondAttempt = await submitAttemptByTestVersionId({
        testVersionId: secondVersion.id,
        fullName: identity.fullName,
        email: identity.email,
        answers: buildAnswersForErrorCount(secondVersion, 3),
        expectedType: TestAttemptType.SECOND_TEST,
      });

      await finalizePassScenario(secondAttempt.id, params.adminId);

      await logWorkflowEvent({
        candidateId: firstAttempt.candidateId,
        testAttemptId: secondAttempt.id,
        eventType: "testing.scenario_generated",
        actorType: "ADMIN",
        actorId: params.adminId,
        eventPayload: {
          scenarioKey: params.scenarioKey,
          firstAttemptId: firstAttempt.id,
          secondAttemptId: secondAttempt.id,
        },
      });

      return buildScenarioResult({
        scenarioKey: params.scenarioKey,
        candidateId: firstAttempt.candidateId,
        firstVersionId: firstVersion.id,
        secondVersionId: secondVersion.id,
      });
    }
  }
}

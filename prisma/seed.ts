import "dotenv/config";

import { randomBytes } from "node:crypto";
import { TestAttemptType } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/passwords";
import { EMAIL_TEMPLATE_KEYS } from "@/lib/constants";
import { loadSeedVersionsFromWorkbook } from "@/lib/workbook-import";
import { createTestVersion } from "@/lib/services/test-versions";

function token() {
  return randomBytes(24).toString("hex");
}

async function seedAdmin() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const passwordHash = await hashPassword(process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!");

  return prisma.admin.upsert({
    where: { email },
    update: {
      passwordHash,
      fullName: process.env.SEED_ADMIN_NAME ?? "PEDro Admin",
      isActive: true,
    },
    create: {
      email,
      passwordHash,
      fullName: process.env.SEED_ADMIN_NAME ?? "PEDro Admin",
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });
}

async function seedEmailTemplates(adminId: string) {
  const templates = [
    {
      templateKey: EMAIL_TEMPLATE_KEYS.passDirect,
      name: "0-5 errors pass",
      subjectTemplate: "PEDro - Accuracy test result",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for participating in the training and testing program for the PEDro rating scale. I am pleased to advise you that you have satisfied the accuracy criterion we have set to use the scale.

You made {{error_count}} errors in the test papers.

Your certificate is attached and was issued on {{certificate_date}}.

If you would like to join the network of PEDro raters and rate some trials on a volunteer basis, please let us know or complete the PEDro rater application here:
{{rater_survey_link}}

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.followUpRequired,
      name: "6-10 errors follow-up required",
      subjectTemplate: "PEDro - Accuracy test follow-up required",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for undertaking the PEDro scale training program and completing the accuracy test.

In the accuracy test you made {{error_count}} errors. Your test result is higher than the 5 error cut-off, so we need you to review the relevant justifications before we can issue your certificate.

Please review the items below and submit a separate response for each incorrect item here:
{{follow_up_link}}

Incorrect items:
{{incorrect_items}}

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.passAfterFollowUp,
      name: "6-10 errors approved after follow-up",
      subjectTemplate: "PEDro - Certificate issued after follow-up",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for your response acknowledging the justifications for the items from your PEDro accuracy test.

Congratulations, you have completed the PEDro scale training program and passed the accuracy test.

Your certificate is attached and was issued on {{certificate_date}}.

If you would like to join the network of PEDro raters and rate some trials on a volunteer basis, please complete the PEDro rater application:
{{rater_survey_link}}

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.retryOffered,
      name: "11+ errors first attempt",
      subjectTemplate: "PEDro - Accuracy test result",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for participating in the training and testing program for the PEDro rating scale.

Unfortunately your test result is above the PEDro cut-off of 10 errors. You made {{error_count}} errors in the test papers.

Please review the scale carefully, especially the items listed below:
{{incorrect_items}}

Please study the PEDro scale carefully before attempting the second test.

When you are ready, confirm this here:
{{second_test_request_link}}

Please note that there are only 2 accuracy tests in total.

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.secondTestInvitation,
      name: "Second test invitation",
      subjectTemplate: "PEDro - Second accuracy test",
      bodyTemplate: `Dear {{candidate_name}},

The second accuracy test for the PEDro scale training program is now available.

Please note that this is the last accuracy test that you can sit for the PEDro scale training program. It is important that you review the PEDro scale items carefully before sitting the test.

Access the second test here:
{{second_test_link}}

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.secondTestFailed,
      name: "Second test failed",
      subjectTemplate: "PEDro - Second accuracy test result",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for sitting the second accuracy test for the PEDro scale training program.

Unfortunately your test result is above the 10 error cut-off. You made {{error_count}} errors.

There are only 2 accuracy tests for the PEDro scale training program, so we cannot offer another test.

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.certificateIssued,
      name: "Certificate issued",
      subjectTemplate: "PEDro - Certificate issued",
      bodyTemplate: `Dear {{candidate_name}},

Your PEDro certificate has been issued on {{certificate_date}}.

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.raterInvitation,
      name: "Rater network invitation",
      subjectTemplate: "PEDro - PEDro rater network invitation",
      bodyTemplate: `Dear {{candidate_name}},

Thank you for offering to rate trials for PEDro as a volunteer. PEDro raters make an important contribution to PEDro.

Please complete this form so that we can set up your preferences in the rating system:
{{rater_survey_link}}

Regards,
PEDro Team`,
    },
    {
      templateKey: EMAIL_TEMPLATE_KEYS.raterInvitationFree,
      name: "Rater network invitation - free training",
      subjectTemplate: "PEDro - PEDro rater network invitation",
      bodyTemplate: `Dear {{candidate_name}},

Congratulations on completing the PEDro scale training program.

To continue, please complete the PEDro rater application form here:
{{rater_survey_link}}

This will allow us to set up your preferences in the rating system.

Regards,
PEDro Team`,
    },
  ];

  for (const template of templates) {
    await prisma.emailTemplate.upsert({
      where: { templateKey: template.templateKey },
      update: {
        name: template.name,
        subjectTemplate: template.subjectTemplate,
        bodyTemplate: template.bodyTemplate,
        isActive: true,
      },
      create: {
        ...template,
        isActive: true,
        createdByAdminId: adminId,
      },
    });
  }
}

async function seedTestVersions(adminId: string) {
  const versions = loadSeedVersionsFromWorkbook(process.cwd());

  for (const version of versions) {
    const existing = await prisma.testVersion.findFirst({
      where: {
        name: version.name,
        attemptType: version.attemptType,
      },
    });

    const persistedVersion = existing
      ? await prisma.testVersion.update({
          where: { id: existing.id },
          data: {
            language: version.language,
            description: version.description,
            isActive: true,
          },
        })
      : await prisma.testVersion.create({
          data: {
            name: version.name,
            language: version.language,
            attemptType: version.attemptType,
            description: version.description,
            isActive: true,
            createdByAdminId: adminId,
          },
        });

    for (const paper of version.papers) {
      const existingPaper = await prisma.testPaper.findUnique({
        where: {
          testVersionId_paperCode: {
            testVersionId: persistedVersion.id,
            paperCode: paper.paperCode,
          },
        },
      });

      const persistedPaper = existingPaper
        ? await prisma.testPaper.update({
            where: { id: existingPaper.id },
            data: {
              displayName: paper.displayName,
              referenceUrl: paper.referenceUrl ?? null,
              sortOrder: paper.sortOrder,
            },
          })
        : await prisma.testPaper.create({
            data: {
              testVersionId: persistedVersion.id,
              paperCode: paper.paperCode,
              displayName: paper.displayName,
              referenceUrl: paper.referenceUrl ?? null,
              sortOrder: paper.sortOrder,
            },
          });

      for (const item of paper.items) {
        const existingItem = await prisma.testItem.findUnique({
          where: {
            testPaperId_itemNumber: {
              testPaperId: persistedPaper.id,
              itemNumber: item.itemNumber,
            },
          },
        });

        if (existingItem) {
          await prisma.testItem.update({
            where: { id: existingItem.id },
            data: {
              testVersionId: persistedVersion.id,
              correctAnswer: item.correctAnswer,
              justificationText: item.justificationText,
            },
          });
          continue;
        }

        await prisma.testItem.create({
          data: {
            testVersionId: persistedVersion.id,
            testPaperId: persistedPaper.id,
            itemNumber: item.itemNumber,
            correctAnswer: item.correctAnswer,
            justificationText: item.justificationText,
          },
        });
      }
    }
  }
}

async function seedSampleInvitation(adminId: string) {
  const firstVersion = await prisma.testVersion.findFirst({
    where: {
      attemptType: "FIRST_TEST",
      isActive: true,
    },
    orderBy: { createdAt: "asc" },
  });

  if (!firstVersion) return;

  const sampleEmail = "richardyi271314@gmail.com";
  const candidate = await prisma.candidate.upsert({
    where: { email: sampleEmail },
    update: {
      fullName: "Richard Test Candidate",
    },
    create: {
      fullName: "Richard Test Candidate",
      email: sampleEmail,
    },
  });

  const existing = await prisma.invitation.findFirst({
    where: {
      candidateId: candidate.id,
      testVersionId: firstVersion.id,
      attemptNumber: 1,
      status: "ACTIVE",
    },
  });

  if (existing) return;

  await prisma.invitation.create({
    data: {
      candidateId: candidate.id,
      testVersionId: firstVersion.id,
      attemptNumber: 1,
      token: token(),
      status: "ACTIVE",
      createdByAdminId: adminId,
    },
  });
}

async function seedDemoTestVersions(adminId: string) {
  for (const language of ["English", "Portuguese"]) {
    for (const attemptType of [TestAttemptType.FIRST_TEST, TestAttemptType.SECOND_TEST]) {
      const testNumber = attemptType === TestAttemptType.FIRST_TEST ? 1 : 2;
      const name = `${language} Demo Test ${testNumber}`;
      const existing = await prisma.testVersion.findFirst({ where: { name, attemptType } });
      if (!existing) {
        await createTestVersion({
          name,
          language,
          attemptType,
          description: "Synthetic questions and answers for the hosted workflow demonstration.",
          isActive: true,
        }, adminId);
      }
    }
  }
}

async function main() {
  const demo = process.argv.includes("--demo");
  if (demo && (!process.env.SEED_ADMIN_EMAIL || !process.env.SEED_ADMIN_PASSWORD)) {
    throw new Error("The hosted demo requires explicit admin credentials.");
  }
  const admin = await seedAdmin();
  await seedEmailTemplates(admin.id);
  if (demo) {
    await seedDemoTestVersions(admin.id);
    return;
  }
  await seedTestVersions(admin.id);
  await seedSampleInvitation(admin.id);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

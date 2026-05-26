import "server-only";

import { Prisma, TestAttemptType, YesNoAnswer } from "@prisma/client";

import { ITEMS_PER_PAPER, PAPERS_PER_TEST } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

type VersionPaperInput = {
  paperCode: string;
  displayName: string;
  referenceUrl?: string | null;
  sortOrder: number;
  items: Array<{
    itemNumber: number;
    correctAnswer: YesNoAnswer;
    justificationText: string;
  }>;
};

type VersionUpsertInput = {
  name: string;
  language: string;
  attemptType: TestAttemptType;
  description?: string | null;
  isActive?: boolean;
  papers?: VersionPaperInput[];
};

function buildBlankPapers(): VersionPaperInput[] {
  return Array.from({ length: PAPERS_PER_TEST }, (_, paperIndex) => ({
    paperCode: `PAPER_${paperIndex + 1}`,
    displayName: `Paper ${paperIndex + 1}`,
    referenceUrl: null,
    sortOrder: paperIndex + 1,
    items: Array.from({ length: ITEMS_PER_PAPER }, (_, itemIndex) => ({
      itemNumber: itemIndex + 1,
      correctAnswer: YesNoAnswer.YES,
      justificationText: `Item ${itemIndex + 1} justification`,
    })),
  }));
}

export async function listTestVersions() {
  return prisma.testVersion.findMany({
    include: {
      _count: {
        select: {
          attempts: true,
          invitations: true,
          items: true,
        },
      },
    },
    orderBy: [{ createdAt: "desc" }],
  });
}

export async function getTestVersionDetail(id: string) {
  return prisma.testVersion.findUnique({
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
      _count: {
        select: {
          attempts: true,
          invitations: true,
        },
      },
    },
  });
}

export async function createTestVersion(input: VersionUpsertInput, adminId: string) {
  const papers = input.papers?.length ? input.papers : buildBlankPapers();

  return prisma.$transaction(async (tx) => {
    const version = await tx.testVersion.create({
      data: {
        name: input.name,
        language: input.language,
        attemptType: input.attemptType,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
        createdByAdminId: adminId,
      },
    });

    for (const paperInput of papers) {
      const paper = await tx.testPaper.create({
        data: {
          testVersionId: version.id,
          paperCode: paperInput.paperCode,
          displayName: paperInput.displayName,
          referenceUrl: paperInput.referenceUrl ?? null,
          sortOrder: paperInput.sortOrder,
        },
      });

      if (paperInput.items.length) {
        await tx.testItem.createMany({
          data: paperInput.items.map((item) => ({
            testVersionId: version.id,
            testPaperId: paper.id,
            itemNumber: item.itemNumber,
            correctAnswer: item.correctAnswer,
            justificationText: item.justificationText,
          })),
        });
      }
    }

    return version;
  });
}

export async function updateTestVersion(id: string, input: VersionUpsertInput) {
  return prisma.$transaction(async (tx) => {
    await tx.testVersion.update({
      where: { id },
      data: {
        name: input.name,
        language: input.language,
        attemptType: input.attemptType,
        description: input.description ?? null,
        isActive: input.isActive ?? true,
      },
    });

    for (const paperInput of input.papers ?? []) {
      const paper = await tx.testPaper.upsert({
        where: {
          testVersionId_paperCode: {
            testVersionId: id,
            paperCode: paperInput.paperCode,
          },
        },
        update: {
          displayName: paperInput.displayName,
          referenceUrl: paperInput.referenceUrl ?? null,
          sortOrder: paperInput.sortOrder,
        },
        create: {
          testVersionId: id,
          paperCode: paperInput.paperCode,
          displayName: paperInput.displayName,
          referenceUrl: paperInput.referenceUrl ?? null,
          sortOrder: paperInput.sortOrder,
        },
      });

      for (const itemInput of paperInput.items) {
        await tx.testItem.upsert({
          where: {
            testPaperId_itemNumber: {
              testPaperId: paper.id,
              itemNumber: itemInput.itemNumber,
            },
          },
          update: {
            testVersionId: id,
            correctAnswer: itemInput.correctAnswer,
            justificationText: itemInput.justificationText,
          },
          create: {
            testVersionId: id,
            testPaperId: paper.id,
            itemNumber: itemInput.itemNumber,
            correctAnswer: itemInput.correctAnswer,
            justificationText: itemInput.justificationText,
          },
        });
      }
    }

    return tx.testVersion.findUniqueOrThrow({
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
  });
}

export async function createPaperForVersion(
  versionId: string,
  input: Pick<VersionPaperInput, "paperCode" | "displayName" | "referenceUrl" | "sortOrder">,
) {
  return prisma.testPaper.upsert({
    where: {
      testVersionId_paperCode: {
        testVersionId: versionId,
        paperCode: input.paperCode,
      },
    },
    update: {
      displayName: input.displayName,
      referenceUrl: input.referenceUrl ?? null,
      sortOrder: input.sortOrder,
    },
    create: {
      testVersionId: versionId,
      paperCode: input.paperCode,
      displayName: input.displayName,
      referenceUrl: input.referenceUrl ?? null,
      sortOrder: input.sortOrder,
    },
  });
}

export async function bulkUpsertItems(
  versionId: string,
  items: Array<{
    paperCode: string;
    itemNumber: number;
    correctAnswer: YesNoAnswer;
    justificationText: string;
  }>,
) {
  return prisma.$transaction(async (tx) => {
    const papers = await tx.testPaper.findMany({
      where: { testVersionId: versionId },
    });

    const paperMap = new Map(papers.map((paper) => [paper.paperCode, paper]));

    for (const item of items) {
      const paper = paperMap.get(item.paperCode);

      if (!paper) {
        throw new Error(`Paper ${item.paperCode} does not exist for this version.`);
      }

      await tx.testItem.upsert({
        where: {
          testPaperId_itemNumber: {
            testPaperId: paper.id,
            itemNumber: item.itemNumber,
          },
        },
        update: {
          testVersionId: versionId,
          correctAnswer: item.correctAnswer,
          justificationText: item.justificationText,
        },
        create: {
          testVersionId: versionId,
          testPaperId: paper.id,
          itemNumber: item.itemNumber,
          correctAnswer: item.correctAnswer,
          justificationText: item.justificationText,
        },
      });
    }

    return tx.testVersion.findUniqueOrThrow({
      where: { id: versionId },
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
  });
}

export const attemptListInclude = Prisma.validator<Prisma.TestAttemptInclude>()({
  candidate: true,
  testVersion: true,
  followUpRequests: true,
  issuedCertificate: true,
  emailMessages: {
    orderBy: { createdAt: "desc" },
    take: 3,
  },
});

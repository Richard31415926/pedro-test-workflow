import path from "node:path";

import { TestAttemptType, YesNoAnswer } from "@prisma/client";
import * as XLSX from "@e965/xlsx";

import { ITEMS_PER_PAPER } from "@/lib/constants";
import { getPaperReferenceUrl } from "@/lib/reference-materials";

export type SeedVersionInput = {
  name: string;
  language: string;
  attemptType: TestAttemptType;
  description: string;
  papers: Array<{
    paperCode: string;
    displayName: string;
    referenceUrl?: string | null;
    sortOrder: number;
    items: Array<{
      itemNumber: number;
      correctAnswer: YesNoAnswer;
      justificationText: string;
    }>;
  }>;
};

type SheetConfig = {
  workbookFile: string;
  sheetName: string;
  attemptType: TestAttemptType;
  name: string;
  language: string;
};

const WORKBOOKS_DIR = path.join("resources", "workbooks");

const SHEET_CONFIGS: SheetConfig[] = [
  {
    workbookFile: path.join(WORKBOOKS_DIR, "File to check PEDro accuracy tests_English.xlsx"),
    sheetName: "English test 1",
    attemptType: TestAttemptType.FIRST_TEST,
    name: "English Accuracy Test 1",
    language: "English",
  },
  {
    workbookFile: path.join(WORKBOOKS_DIR, "File to check PEDro accuracy tests_English.xlsx"),
    sheetName: "English test 2",
    attemptType: TestAttemptType.SECOND_TEST,
    name: "English Accuracy Test 2",
    language: "English",
  },
  {
    workbookFile: path.join(WORKBOOKS_DIR, "File to check PEDro accuracy tests_Portuguese.xlsx"),
    sheetName: "Portuguese test 1",
    attemptType: TestAttemptType.FIRST_TEST,
    name: "Portuguese Accuracy Test 1",
    language: "Portuguese",
  },
  {
    workbookFile: path.join(WORKBOOKS_DIR, "File to check PEDro accuracy tests_Portuguese.xlsx"),
    sheetName: "Portuguese test 2",
    attemptType: TestAttemptType.SECOND_TEST,
    name: "Portuguese Accuracy Test 2",
    language: "Portuguese",
  },
];

const YES_VALUES = new Set(["yes", "y", "sim", "s", "ja"]);
const NO_VALUES = new Set(["no", "n", "nao", "não", "nein"]);

function normalizeAnswerValue(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}+/gu, "");
}

function toAnswer(value: unknown): YesNoAnswer {
  const normalized = normalizeAnswerValue(value);

  if (YES_VALUES.has(normalized)) {
    return YesNoAnswer.YES;
  }

  if (NO_VALUES.has(normalized)) {
    return YesNoAnswer.NO;
  }

  throw new Error(`Unrecognized answer value "${String(value)}" in workbook import.`);
}

function cleanCell(value: unknown) {
  return String(value ?? "").trim();
}

function buildPaperCode(displayName: string, index: number) {
  const safe = displayName.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "");
  return safe || `PAPER_${index + 1}`;
}

export function loadSeedVersionsFromWorkbook(basePath = process.cwd()): SeedVersionInput[] {
  const workbooks = new Map<string, XLSX.WorkBook>();

  return SHEET_CONFIGS.map((config) => {
    const workbook =
      workbooks.get(config.workbookFile) ?? XLSX.readFile(path.join(basePath, config.workbookFile));

    workbooks.set(config.workbookFile, workbook);

    const sheet = workbook.Sheets[config.sheetName];

    if (!sheet) {
      throw new Error(`Missing sheet "${config.sheetName}" in workbook "${config.workbookFile}".`);
    }

    const rows = XLSX.utils.sheet_to_json<(string | number | null)[]>(sheet, {
      header: 1,
      defval: "",
      raw: false,
    });

    const answerRows = rows.slice(1, 6);
    const justificationRows = rows.slice(13, 18);

    const papers = answerRows.map((answerRow, paperIndex) => {
      const displayName = cleanCell(answerRow[0]) || `Paper ${paperIndex + 1}`;
      const justificationRow = justificationRows[paperIndex] ?? [];

      return {
        paperCode: buildPaperCode(displayName, paperIndex),
        displayName,
        referenceUrl: getPaperReferenceUrl({
          language: config.language,
          attemptType: config.attemptType,
          displayName,
        }),
        sortOrder: paperIndex + 1,
        items: Array.from({ length: ITEMS_PER_PAPER }, (_, itemIndex) => ({
          itemNumber: itemIndex + 1,
          correctAnswer: toAnswer(answerRow[itemIndex + 3]),
          justificationText:
            cleanCell(justificationRow[itemIndex + 3]) ||
            `${displayName} item ${itemIndex + 1} should be ${answerRow[itemIndex + 3]}`,
        })),
      };
    });

    return {
      name: config.name,
      language: config.language,
      attemptType: config.attemptType,
      description: `Seeded from ${config.sheetName} in ${config.workbookFile}.`,
      papers,
    };
  });
}

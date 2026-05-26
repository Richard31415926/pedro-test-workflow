import "server-only";

import { ResultBand, YesNoAnswer } from "@prisma/client";

import { assert } from "@/lib/utils";

export type SubmissionAnswerInput = {
  paperCode: string;
  itemNumber: number;
  submittedAnswer: YesNoAnswer;
};

export type ScoreablePaper = {
  id: string;
  paperCode: string;
  displayName: string;
  items: Array<{
    itemNumber: number;
    correctAnswer: YesNoAnswer;
    justificationText: string;
  }>;
};

export function classifyResultBand(totalErrors: number): ResultBand {
  if (totalErrors <= 5) {
    return ResultBand.ZERO_TO_FIVE;
  }

  if (totalErrors <= 10) {
    return ResultBand.SIX_TO_TEN;
  }

  return ResultBand.ELEVEN_PLUS;
}

export function scoreSubmission(papers: ScoreablePaper[], answers: SubmissionAnswerInput[]) {
  const paperMap = new Map(
    papers.map((paper) => [
      paper.paperCode,
      {
        id: paper.id,
        displayName: paper.displayName,
        items: new Map(paper.items.map((item) => [item.itemNumber, item])),
      },
    ]),
  );

  const seen = new Set<string>();
  const scoredAnswers = answers.map((answer) => {
    const paper = paperMap.get(answer.paperCode);
    assert(paper, `Unknown paper code ${answer.paperCode}.`);

    const item = paper.items.get(answer.itemNumber);
    assert(item, `Unknown item ${answer.itemNumber} for paper ${answer.paperCode}.`);

    const compositeKey = `${answer.paperCode}:${answer.itemNumber}`;
    assert(!seen.has(compositeKey), `Duplicate answer for ${compositeKey}.`);
    seen.add(compositeKey);

    const isCorrect = answer.submittedAnswer === item.correctAnswer;

    return {
      paperId: paper.id,
      paperCode: answer.paperCode,
      paperDisplayName: paper.displayName,
      itemNumber: answer.itemNumber,
      submittedAnswer: answer.submittedAnswer,
      correctAnswer: item.correctAnswer,
      isCorrect,
      justificationText: isCorrect ? null : item.justificationText,
    };
  });

  const expectedCount = papers.reduce((sum, paper) => sum + paper.items.length, 0);
  assert(
    scoredAnswers.length === expectedCount,
    `Expected ${expectedCount} answers but received ${scoredAnswers.length}.`,
  );

  const totalErrors = scoredAnswers.filter((answer) => !answer.isCorrect).length;

  return {
    scoredAnswers,
    totalErrors,
    resultBand: classifyResultBand(totalErrors),
  };
}

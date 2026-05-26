import { NextRequest } from "next/server";
import { TestAttemptType } from "@prisma/client";

import { handleApiError, jsonResponse } from "@/lib/api";
import { getPublicTestVersion, submitAttemptByTestVersionId } from "@/lib/services/attempts";
import { submissionSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const testVersion = await getPublicTestVersion(id, TestAttemptType.SECOND_TEST);

    return jsonResponse({
      testVersion: {
        id: testVersion.id,
        name: testVersion.name,
        papers: testVersion.papers.map((paper) => ({
          paperCode: paper.paperCode,
          displayName: paper.displayName,
          items: paper.items.map((item) => ({
            itemNumber: item.itemNumber,
          })),
        })),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = submissionSchema.parse(await request.json());
    const attempt = await submitAttemptByTestVersionId({
      testVersionId: id,
      fullName: body.fullName,
      email: body.email,
      answers: body.answers,
      expectedType: TestAttemptType.SECOND_TEST,
    });

    return jsonResponse({
      id: attempt.id,
      resultBand: attempt.resultBand,
      totalErrors: attempt.totalErrors,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

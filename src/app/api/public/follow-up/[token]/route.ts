import { NextRequest } from "next/server";

import { handleApiError, jsonResponse } from "@/lib/api";
import { getFollowUpByToken, submitFollowUpByToken } from "@/lib/services/attempts";
import { followUpSubmissionSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const request = await getFollowUpByToken(token);
    return jsonResponse({
      id: request.id,
      status: request.status,
      candidate: {
        fullName: request.testAttempt.candidate.fullName,
      },
      items: request.testAttempt.answers.map((answer) => ({
        paperCode: answer.testPaper.paperCode,
        displayName: answer.testPaper.displayName,
        itemNumber: answer.itemNumber,
        justificationText: answer.justificationText,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const body = followUpSubmissionSchema.parse(await request.json());
    const followUp = await submitFollowUpByToken({
      token,
      responses: body.responses,
    });
    return jsonResponse({
      id: followUp.id,
      status: followUp.status,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

import { NextRequest } from "next/server";
import { TestAttemptType } from "@prisma/client";

import { handleApiError, jsonResponse } from "@/lib/api";
import { assertHumanSubmission, assertPublicRequestAllowed, getPublicClientIp } from "@/lib/public-security";
import { getInvitationByToken, submitAttemptByToken } from "@/lib/services/attempts";
import { submissionSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const invitation = await getInvitationByToken(token, TestAttemptType.SECOND_TEST);

    return jsonResponse({
      candidate: {
        fullName: invitation.candidate.fullName,
        email: invitation.candidate.email,
      },
      testVersion: {
        id: invitation.testVersion.id,
        name: invitation.testVersion.name,
        papers: invitation.testVersion.papers.map((paper) => ({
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
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const body = submissionSchema.parse(await request.json());
    await assertPublicRequestAllowed({
      routeKey: "second_test_token",
      ipAddress: getPublicClientIp(request.headers),
      maxRequests: 30,
    });
    assertHumanSubmission({ honeypot: body.website, startedAt: body.startedAt });
    const attempt = await submitAttemptByToken({
      token,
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

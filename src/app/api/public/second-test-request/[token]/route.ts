import { NextRequest } from "next/server";

import { handleApiError, jsonResponse } from "@/lib/api";
import { assertHumanSubmission, assertPublicRequestAllowed, getPublicClientIp } from "@/lib/public-security";
import {
  getSecondTestRequestByToken,
  submitSecondTestRequestByToken,
} from "@/lib/services/attempts";
import { secondTestRequestSubmissionSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const attempt = await getSecondTestRequestByToken(token);

    return jsonResponse({
      attemptId: attempt.id,
      candidate: {
        fullName: attempt.candidate.fullName,
        email: attempt.candidate.email,
      },
      status: attempt.status,
      secondTestRequestedAt: attempt.secondTestRequestedAt,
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
    const body = secondTestRequestSubmissionSchema.parse(await request.json());
    await assertPublicRequestAllowed({
      routeKey: "second_test_request",
      ipAddress: getPublicClientIp(request.headers),
      maxRequests: 20,
    });
    assertHumanSubmission({ honeypot: body.website, startedAt: body.startedAt });
    const attempt = await submitSecondTestRequestByToken(token);

    return jsonResponse({
      attemptId: attempt.id,
      secondTestRequestedAt: attempt.secondTestRequestedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

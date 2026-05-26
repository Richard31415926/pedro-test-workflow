import { NextRequest } from "next/server";

import { handleApiError, jsonResponse } from "@/lib/api";
import {
  getSecondTestRequestByToken,
  submitSecondTestRequestByToken,
} from "@/lib/services/attempts";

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
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const attempt = await submitSecondTestRequestByToken(token);

    return jsonResponse({
      attemptId: attempt.id,
      secondTestRequestedAt: attempt.secondTestRequestedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

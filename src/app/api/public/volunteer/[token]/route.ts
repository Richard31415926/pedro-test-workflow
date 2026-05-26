import { NextRequest } from "next/server";

import { handleApiError, jsonResponse } from "@/lib/api";
import { getVolunteerInvitationByToken, submitVolunteerApplicationByToken } from "@/lib/services/volunteer-applications";
import { volunteerApplicationSchema } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const invitation = await getVolunteerInvitationByToken(token);

    return jsonResponse({
      id: invitation.id,
      status: invitation.status,
      candidate: {
        fullName: invitation.candidate.fullName,
        email: invitation.candidate.email,
      },
      application: invitation.application,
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
    const body = volunteerApplicationSchema.parse(await request.json());
    const application = await submitVolunteerApplicationByToken({
      token,
      input: body,
    });

    return jsonResponse({
      id: application.id,
      fileMakerSyncStatus: application.fileMakerSyncStatus,
      submittedAt: application.submittedAt,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

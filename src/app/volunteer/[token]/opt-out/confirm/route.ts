import { NextResponse } from "next/server";

import { handleApiError } from "@/lib/api";
import { optOutVolunteerInvitationByToken } from "@/lib/services/volunteer-applications";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    await optOutVolunteerInvitationByToken(token);

    return NextResponse.redirect(new URL(`/volunteer/${token}/opt-out/success`, request.url));
  } catch (error) {
    return handleApiError(error);
  }
}

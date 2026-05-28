import { NextRequest } from "next/server";

import { handleApiError, jsonResponse } from "@/lib/api";
import { assertHumanSubmission, assertPublicRequestAllowed, getPublicClientIp } from "@/lib/public-security";
import { registerCandidateProfile } from "@/lib/services/registration";
import { candidateRegistrationSchema } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const body = candidateRegistrationSchema.parse(await request.json());
    await assertPublicRequestAllowed({
      routeKey: "registration",
      ipAddress: getPublicClientIp(request.headers),
      maxRequests: 20,
    });
    assertHumanSubmission({ honeypot: body.website, startedAt: body.startedAt });
    const registration = await registerCandidateProfile(body);

    return jsonResponse({
      candidate: {
        id: registration.candidate.id,
        fullName: registration.candidate.fullName,
        email: registration.candidate.email,
      },
      profile: {
        id: registration.profile.id,
        wantsToVolunteer: registration.profile.wantsToVolunteer,
        status: registration.profile.status,
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

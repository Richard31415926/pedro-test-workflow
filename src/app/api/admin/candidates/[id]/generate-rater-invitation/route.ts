import { NextRequest } from "next/server";
import { z } from "zod";

import { handleApiError, jsonResponse, requireAdminApi } from "@/lib/api";
import { EMAIL_TEMPLATE_KEYS } from "@/lib/constants";
import { createRaterInvitationEmailDraft } from "@/lib/services/email";

const schema = z.object({
  templateKey: z.enum([
    EMAIL_TEMPLATE_KEYS.raterInvitation,
    EMAIL_TEMPLATE_KEYS.raterInvitationFree,
  ]),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireAdminApi();
    if (admin instanceof Response) return admin;

    const { id } = await params;
    const body = schema.parse(await request.json());

    return jsonResponse(
      await createRaterInvitationEmailDraft({
        candidateId: id,
        templateKey: body.templateKey,
        actorId: admin.id,
      }),
    );
  } catch (error) {
    return handleApiError(error);
  }
}

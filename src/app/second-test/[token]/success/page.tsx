import { TestAttemptType } from "@prisma/client";
import { notFound } from "next/navigation";

import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getInvitationByToken } from "@/lib/services/attempts";

export default async function SecondTestSuccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const invitation = await getInvitationByToken(token, TestAttemptType.SECOND_TEST);
    const copy = await getResolvedPublicCopy(invitation.testVersion.language);

  return (
    <main className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>{copy.secondSubmissionSuccessHeading}</h2>
          <p>{copy.secondSubmissionSuccessBody}</p>
        </div>
      </div>
    </main>
  );
  } catch {
    notFound();
  }
}

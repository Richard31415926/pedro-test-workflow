import { TestAttemptType } from "@prisma/client";
import { notFound } from "next/navigation";

import { SubmissionForm } from "@/components/submission-form";
import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getTestHeading } from "@/lib/public-copy";
import { getPaperReferenceUrl } from "@/lib/reference-materials";
import { getInvitationByToken } from "@/lib/services/attempts";

export default async function SecondTestPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const invitation = await getInvitationByToken(token, TestAttemptType.SECOND_TEST);
    const copy = await getResolvedPublicCopy(invitation.testVersion.language);

    return (
      <SubmissionForm
        token={token}
        endpoint={`/api/public/second-test/${token}`}
        successPath={`/second-test/${token}/success`}
        defaultName={invitation.candidate.fullName}
        defaultEmail={invitation.candidate.email}
        defaultPreferredLanguage={invitation.candidate.preferredLanguage ?? invitation.testVersion.language}
        defaultCountry={invitation.candidate.country ?? ""}
        heading={getTestHeading(invitation.testVersion.language, invitation.testVersion.attemptType)}
        copy={copy}
        registrationMode="skip"
        papers={invitation.testVersion.papers.map((paper) => ({
          paperCode: paper.paperCode,
          displayName: paper.displayName,
          referenceUrl:
            paper.referenceUrl ??
            getPaperReferenceUrl({
              language: invitation.testVersion.language,
              attemptType: invitation.testVersion.attemptType,
              displayName: paper.displayName,
            }),
          items: paper.items.map((item) => ({
            itemNumber: item.itemNumber,
          })),
        }))}
      />
    );
  } catch {
    notFound();
  }
}

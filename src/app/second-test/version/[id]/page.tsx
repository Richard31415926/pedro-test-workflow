import { TestAttemptType } from "@prisma/client";
import { notFound } from "next/navigation";

import { SubmissionForm } from "@/components/submission-form";
import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getTestHeading } from "@/lib/public-copy";
import { getPaperReferenceUrl } from "@/lib/reference-materials";
import { getPublicTestVersion } from "@/lib/services/attempts";

export default async function SecondTestVersionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const testVersion = await getPublicTestVersion(id, TestAttemptType.SECOND_TEST);
    const copy = await getResolvedPublicCopy(testVersion.language);

    return (
      <SubmissionForm
        token={id}
        endpoint={`/api/public/second-test/version/${id}`}
        successPath={`/second-test/version/${id}/success`}
        defaultName=""
        defaultEmail=""
        defaultPreferredLanguage={testVersion.language}
        heading={getTestHeading(testVersion.language, TestAttemptType.SECOND_TEST)}
        copy={copy}
        registrationMode="identity"
        papers={testVersion.papers.map((paper) => ({
          paperCode: paper.paperCode,
          displayName: paper.displayName,
          referenceUrl:
            paper.referenceUrl ??
            getPaperReferenceUrl({
              language: testVersion.language,
              attemptType: TestAttemptType.SECOND_TEST,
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

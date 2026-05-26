import { TestAttemptType } from "@prisma/client";
import { notFound } from "next/navigation";

import { SubmissionForm } from "@/components/submission-form";
import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getTestHeading } from "@/lib/public-copy";
import { getPaperReferenceUrl } from "@/lib/reference-materials";
import { getPublicTestVersion } from "@/lib/services/attempts";

export default async function SubmissionVersionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const testVersion = await getPublicTestVersion(id, TestAttemptType.FIRST_TEST);
    const copy = await getResolvedPublicCopy(testVersion.language);

    return (
      <SubmissionForm
        token={id}
        endpoint={`/api/public/submission/version/${id}`}
        successPath={`/submission/version/${id}/success`}
        defaultName=""
        defaultEmail=""
        defaultPreferredLanguage={testVersion.language}
        heading={getTestHeading(testVersion.language, TestAttemptType.FIRST_TEST)}
        copy={copy}
        papers={testVersion.papers.map((paper) => ({
          paperCode: paper.paperCode,
          displayName: paper.displayName,
          referenceUrl:
            paper.referenceUrl ??
            getPaperReferenceUrl({
              language: testVersion.language,
              attemptType: TestAttemptType.FIRST_TEST,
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

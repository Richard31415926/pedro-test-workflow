import { TestAttemptType } from "@prisma/client";
import { notFound } from "next/navigation";

import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getPublicTestVersion } from "@/lib/services/attempts";

export default async function SecondTestVersionSuccessPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  try {
    const testVersion = await getPublicTestVersion(id, TestAttemptType.SECOND_TEST);
    const copy = await getResolvedPublicCopy(testVersion.language);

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

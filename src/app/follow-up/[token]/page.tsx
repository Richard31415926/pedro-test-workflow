import { notFound } from "next/navigation";

import { FollowUpForm } from "@/components/follow-up-form";
import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getFollowUpByToken } from "@/lib/services/attempts";

export default async function FollowUpPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const request = await getFollowUpByToken(token);
    const copy = await getResolvedPublicCopy(request.testAttempt.testVersion.language);

    return (
      <FollowUpForm
        endpoint={`/api/public/follow-up/${token}`}
        successPath={`/follow-up/${token}/success`}
        copy={copy}
        items={request.testAttempt.answers.map((answer) => ({
          paperCode: answer.testPaper.paperCode,
          displayName: answer.testPaper.displayName,
          itemNumber: answer.itemNumber,
          justificationText: answer.justificationText,
          responseText:
            request.responses.find((response) => response.attemptAnswerId === answer.id)?.responseText ?? "",
        }))}
      />
    );
  } catch {
    notFound();
  }
}

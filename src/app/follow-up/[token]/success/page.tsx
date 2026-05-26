import { notFound } from "next/navigation";

import { getResolvedPublicCopy } from "@/lib/app-settings";
import { getFollowUpByToken } from "@/lib/services/attempts";

export default async function FollowUpSuccessPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const request = await getFollowUpByToken(token);
    const copy = await getResolvedPublicCopy(request.testAttempt.testVersion.language);

  return (
    <main className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>{copy.followUpSuccessHeading}</h2>
          <p>{copy.followUpSuccessBody}</p>
        </div>
      </div>
    </main>
  );
  } catch {
    notFound();
  }
}

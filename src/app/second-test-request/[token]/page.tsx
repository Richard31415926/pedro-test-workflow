import { notFound } from "next/navigation";

import { SecondTestRequestForm } from "@/components/second-test-request-form";
import { getSecondTestRequestByToken } from "@/lib/services/attempts";

export default async function SecondTestRequestPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const attempt = await getSecondTestRequestByToken(token);
    const alreadyRequested = Boolean(attempt.secondTestRequestedAt);

    return (
      <main className="public-shell">
        <section className="hero-card surface stack">
          <div className="page-header">
            <div>
              <h2>Second test request</h2>
              <p>
                This page is for candidates who scored 11 or more errors in the first PEDro
                accuracy test.
              </p>
            </div>
          </div>

          <section className="surface section stack" style={{ background: "rgba(255,255,255,0.48)" }}>
            <div>
              <strong>Candidate</strong>
              <div className="muted">{attempt.candidate.fullName}</div>
            </div>
            <div>
              <strong>Email</strong>
              <div className="muted">{attempt.candidate.email}</div>
            </div>
            <div>
              <strong>Status</strong>
              <div className="muted">
                {alreadyRequested
                  ? "Request already submitted. PEDro staff will send the second-test link."
                  : "Ready when you are."}
              </div>
            </div>
          </section>

          {alreadyRequested ? (
            <div className="success-note">
              Your request has already been submitted. PEDro staff will contact you with the second
              test link.
            </div>
          ) : (
            <SecondTestRequestForm
              endpoint={`/api/public/second-test-request/${token}`}
              successPath={`/second-test-request/${token}/success`}
            />
          )}
        </section>
      </main>
    );
  } catch {
    notFound();
  }
}

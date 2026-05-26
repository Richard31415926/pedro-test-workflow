import Link from "next/link";
import { notFound } from "next/navigation";

import { getVolunteerInvitationByToken } from "@/lib/services/volunteer-applications";

export default async function VolunteerOptOutPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  try {
    const invitation = await getVolunteerInvitationByToken(token);

    return (
      <main className="page-shell">
        <div className="hero-card surface">
          <div className="page-header">
            <div>
              <h2>Opt out of PEDro rater invitations</h2>
              <p>
                If you do not want to join the PEDro rater network, confirm below and the system
                will stop sending future reminder messages for this invitation.
              </p>
            </div>
          </div>

          <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
            <p style={{ marginTop: 0 }}>
              Candidate: <strong>{invitation.candidate.fullName}</strong>
            </p>
            <p className="muted">
              This only stops reminders for the rater-network application. It does not remove your
              PEDro test history.
            </p>
            <form action={`/volunteer/${token}/opt-out/confirm`} method="post">
              <div className="actions" style={{ marginTop: 18 }}>
                <button className="button-secondary" type="submit">
                  Confirm opt-out
                </button>
                <Link className="button-secondary" href={`/volunteer/${token}`}>
                  Return to application
                </Link>
              </div>
            </form>
          </section>
        </div>
      </main>
    );
  } catch {
    notFound();
  }
}

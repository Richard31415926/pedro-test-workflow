import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";
import { readAreaPreferences, readStringArray } from "@/lib/volunteer-export";

export default async function VolunteerApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;

  const application = await prisma.volunteerApplication.findUnique({
    where: { id },
    include: {
      candidate: true,
      volunteerInvitation: {
        include: {
          sourceAttempt: true,
        },
      },
    },
  });

  if (!application) {
    notFound();
  }

  const positions = readStringArray(application.positionSelections);
  const discoverySelections = readStringArray(application.discoverySelections);
  const areaPreferences = readAreaPreferences(application.areaPreferences);
  const payload =
    application.fileMakerPayload && typeof application.fileMakerPayload === "object"
      ? JSON.stringify(application.fileMakerPayload, null, 2)
      : null;

  return (
    <AdminShell admin={admin} currentPath={`/admin/volunteers/${application.id}`}>
      <div className="page-header">
        <div>
          <h2>Rater application</h2>
          <p>
            <Link href={`/admin/candidates/${application.candidateId}`}>
              {application.candidate.fullName}
            </Link>
          </p>
        </div>
        <div className="actions">
          <a
            className="button-secondary"
            href={`/api/admin/volunteers/${application.id}/export`}
          >
            Download CSV
          </a>
        </div>
      </div>

      <div className="grid cols-2">
        <section className="surface section">
          <div className="stack">
            <div>
              <strong>Email</strong>
              <div className="muted">{application.email}</div>
            </div>
            <div>
              <strong>Country</strong>
              <div className="muted">{application.country}</div>
            </div>
            <div>
              <strong>Training program</strong>
              <div className="muted">{application.trainingProgramLanguage}</div>
            </div>
            <div>
              <strong>Articles per month</strong>
              <div className="muted">{application.articlesPerMonth}</div>
            </div>
            <div>
              <strong>FileMaker sync</strong>
              <div style={{ marginTop: 8 }}>
                <StatusBadge value={application.fileMakerSyncStatus} />
              </div>
            </div>
            <div>
              <strong>Submitted</strong>
              <div className="muted">{formatDateTime(application.submittedAt)}</div>
            </div>
            {application.fileMakerRecordId ? (
              <div>
                <strong>FileMaker record ID</strong>
                <div className="muted">{application.fileMakerRecordId}</div>
              </div>
            ) : null}
            {application.fileMakerError ? (
              <div>
                <strong>FileMaker error</strong>
                <div className="alert" style={{ marginTop: 8 }}>
                  {application.fileMakerError}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="surface section">
          <div className="stack">
            <div>
              <strong>Source attempt</strong>
              <div className="muted">
                {application.volunteerInvitation.sourceAttempt
                  ? `Attempt ${application.volunteerInvitation.sourceAttempt.attemptNumber}`
                  : "Not linked"}
              </div>
            </div>
            <div>
              <strong>Invitation status</strong>
              <div style={{ marginTop: 8 }}>
                <StatusBadge value={application.volunteerInvitation.status} />
              </div>
            </div>
            <div>
              <strong>Reminder status</strong>
              <div className="muted">
                {application.volunteerInvitation.reminderSentAt
                  ? `Sent ${application.volunteerInvitation.reminderCount} time(s), last on ${formatDateTime(application.volunteerInvitation.reminderSentAt)}`
                  : "No reminder has been sent"}
              </div>
            </div>
            <div>
              <strong>Opt-out</strong>
              <div className="muted">
                {application.volunteerInvitation.optedOutAt
                  ? `Opted out on ${formatDateTime(application.volunteerInvitation.optedOutAt)}`
                  : "No opt-out recorded"}
              </div>
            </div>
            <div>
              <strong>Additional languages</strong>
              <div className="muted">
                {application.hasAdditionalLanguages
                  ? application.additionalLanguages || "Yes"
                  : "No"}
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Role classifications</h3>
        <p>{positions.join(", ") || "—"}</p>
        {application.positionOther ? <p className="muted">Other: {application.positionOther}</p> : null}
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">How the candidate found PEDro</h3>
        <p>{discoverySelections.join(", ") || "—"}</p>
        {application.discoveryOther ? (
          <p className="muted">Other: {application.discoveryOther}</p>
        ) : null}
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Physiotherapy area preferences</h3>
        {areaPreferences.length > 0 ? (
          <div className="stack">
            {areaPreferences.map((item) => (
              <div key={`${item.area}-${item.rank}`}>
                <strong>{item.rank}.</strong> {item.area}
              </div>
            ))}
          </div>
        ) : (
          <p className="muted">No ranked areas captured.</p>
        )}
        {application.areaOther ? <p className="muted">Other: {application.areaOther}</p> : null}
      </section>

      {payload ? (
        <section className="surface section" style={{ marginTop: 18 }}>
          <h3 className="panel-title">Stored FileMaker payload</h3>
          <pre style={{ whiteSpace: "pre-wrap", overflowX: "auto" }}>{payload}</pre>
        </section>
      ) : null}
    </AdminShell>
  );
}

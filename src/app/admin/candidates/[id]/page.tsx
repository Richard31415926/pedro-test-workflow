import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { RaterInvitationActions } from "@/components/rater-invitation-actions";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { EMAIL_TEMPLATE_KEYS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { formatDate, formatDateTime } from "@/lib/utils";

export default async function CandidateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const candidate = await prisma.candidate.findUnique({
    where: { id },
    include: {
      profile: true,
      volunteerApps: {
        orderBy: { submittedAt: "desc" },
        take: 5,
      },
      attempts: {
        include: {
          testVersion: true,
          issuedCertificate: true,
        },
        orderBy: { createdAt: "desc" },
      },
      emails: {
        include: {
          template: true,
        },
        orderBy: { createdAt: "desc" },
      },
      certificates: {
        orderBy: { issuedDate: "desc" },
      },
      workflowEvents: {
        orderBy: { createdAt: "desc" },
        take: 20,
      },
    },
  });

  if (!candidate) {
    notFound();
  }

  return (
    <AdminShell admin={admin} currentPath={`/admin/candidates/${candidate.id}`}>
      <div className="page-header">
        <div>
          <h2>{candidate.fullName}</h2>
          <p>{candidate.email}</p>
        </div>
      </div>

      <section className="surface section" style={{ marginBottom: 18 }}>
        <h3 className="panel-title">Pre-test registration profile</h3>
        {candidate.profile ? (
        <div className="grid cols-2">
            <div className="stack">
              <div>
                <strong>Preferred language</strong>
                <div className="muted">{candidate.preferredLanguage ?? "—"}</div>
              </div>
              <div>
                <strong>Country</strong>
                <div className="muted">{candidate.country ?? "—"}</div>
              </div>
              <div>
                <strong>Organisation</strong>
                <div className="muted">{candidate.profile.organisation ?? "—"}</div>
              </div>
              <div>
                <strong>Role / profession</strong>
                <div className="muted">{candidate.profile.roleTitle ?? "—"}</div>
              </div>
              <div>
                <strong>Free PEDro training</strong>
                <div className="muted">{candidate.profile.selfReportedFreeTraining ? "Yes" : "No"}</div>
              </div>
            </div>
            <div className="stack">
              <div>
                <strong>Profile status</strong>
                <div style={{ marginTop: 8 }}>
                  <StatusBadge value={candidate.profile.status} />
                </div>
              </div>
              <div>
                <strong>Registered</strong>
                <div className="muted">{formatDateTime(candidate.profile.submittedAt)}</div>
              </div>
              <div>
                <strong>Attempt count</strong>
                <div className="muted">{candidate.attempts.length}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="muted">No registration profile has been saved for this candidate yet.</div>
        )}
      </section>

      <section className="surface section" style={{ marginBottom: 18 }}>
        <h3 className="panel-title">Rater applications</h3>
        <div className="stack" style={{ marginBottom: 18 }}>
          <div className="muted">
            Free PEDro training self-report:{" "}
            {candidate.profile ? (candidate.profile.selfReportedFreeTraining ? "Yes" : "No") : "—"}
          </div>
          <RaterInvitationActions
            candidateId={candidate.id}
            actions={[
              {
                label: "Generate paid rater invitation email",
                templateKey: EMAIL_TEMPLATE_KEYS.raterInvitation,
              },
              {
                label: "Generate free-training rater invitation email",
                templateKey: EMAIL_TEMPLATE_KEYS.raterInvitationFree,
              },
            ]}
          />
        </div>
        {candidate.volunteerApps.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Submitted</th>
                  <th>Training program</th>
                  <th>Articles / month</th>
                  <th>FileMaker sync</th>
                </tr>
              </thead>
              <tbody>
                {candidate.volunteerApps.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <Link href={`/admin/volunteers/${application.id}`}>
                        {formatDateTime(application.submittedAt)}
                      </Link>
                    </td>
                    <td>{application.trainingProgramLanguage}</td>
                    <td>{application.articlesPerMonth}</td>
                    <td>
                      <StatusBadge value={application.fileMakerSyncStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="muted">No rater applications have been submitted yet.</div>
        )}
      </section>

      <div className="grid cols-2">
        <section className="surface section">
          <h3 className="panel-title">Attempts</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Status</th>
                  <th>Band</th>
                  <th>Errors</th>
                </tr>
              </thead>
              <tbody>
                {candidate.attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <Link href={`/admin/attempts/${attempt.id}`}>{attempt.testVersion.name}</Link>
                    </td>
                    <td>
                      <StatusBadge value={attempt.status} />
                    </td>
                    <td>
                      <StatusBadge value={attempt.resultBand} />
                    </td>
                    <td>{attempt.totalErrors ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface section">
          <h3 className="panel-title">Certificates</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Issued date</th>
                  <th>Issued name</th>
                  <th>Download</th>
                </tr>
              </thead>
              <tbody>
                {candidate.certificates.map((certificate) => (
                  <tr key={certificate.id}>
                    <td>{formatDate(certificate.issuedDate)}</td>
                    <td>{certificate.issuedName}</td>
                    <td>
                      <Link href={`/api/admin/certificates/${certificate.id}/download`}>Download</Link>
                    </td>
                  </tr>
                ))}
                {candidate.certificates.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted">
                      No certificates yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Emails</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Subject</th>
                <th>Status</th>
                <th>Template</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {candidate.emails.map((email) => (
                <tr key={email.id}>
                  <td>
                    <Link href={`/admin/emails/${email.id}`}>{email.subjectRendered}</Link>
                  </td>
                  <td>
                    <StatusBadge value={email.status} />
                  </td>
                  <td>{email.template?.name ?? "Manual"}</td>
                  <td>{formatDateTime(email.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Workflow history</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Actor</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {candidate.workflowEvents.map((event) => (
                <tr key={event.id}>
                  <td>{event.eventType}</td>
                  <td>{event.actorType}</td>
                  <td>{formatDateTime(event.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

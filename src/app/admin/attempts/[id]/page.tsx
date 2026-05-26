import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultBand } from "@prisma/client";

import { AdminShell } from "@/components/admin-shell";
import { AttemptActions } from "@/components/attempt-actions";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { getAttemptDetail } from "@/lib/services/attempts";
import { formatDateTime } from "@/lib/utils";

export default async function AttemptDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const attempt = await getAttemptDetail(id);

  if (!attempt) {
    notFound();
  }

  const incorrectAnswers = attempt.answers.filter((answer) => !answer.isCorrect);
  const hasApprovedFollowUp = attempt.followUpRequests.some((request) => request.status === "APPROVED");
  const hasOpenFollowUp = attempt.followUpRequests.some((request) =>
    ["PENDING", "SUBMITTED"].includes(request.status),
  );

  const canGenerateCertificate =
    !attempt.certificateIssued &&
    (attempt.resultBand === ResultBand.ZERO_TO_FIVE ||
      (attempt.resultBand === ResultBand.SIX_TO_TEN && hasApprovedFollowUp));
  const canCreateFollowUp = attempt.resultBand === ResultBand.SIX_TO_TEN && !hasOpenFollowUp;
  const canCreateSecondTest =
    attempt.resultBand === ResultBand.ELEVEN_PLUS &&
    attempt.attemptNumber === 1 &&
    attempt.childAttempts.length === 0 &&
    Boolean(attempt.secondTestRequestedAt);

  return (
    <AdminShell admin={admin} currentPath={`/admin/attempts/${attempt.id}`}>
      <div className="page-header">
        <div>
          <h2>{attempt.candidate.fullName}</h2>
          <p>
            {attempt.testVersion.name} · Attempt {attempt.attemptNumber}
          </p>
        </div>
      </div>

      <div className="grid cols-3">
        <div className="surface stat-card">
          <span>Status</span>
          <strong style={{ fontSize: "1.15rem" }}>
            <StatusBadge value={attempt.status} />
          </strong>
        </div>
        <div className="surface stat-card">
          <span>Errors</span>
          <strong>{attempt.totalErrors ?? "—"}</strong>
        </div>
        <div className="surface stat-card">
          <span>Band</span>
          <strong style={{ fontSize: "1.15rem" }}>
            <StatusBadge value={attempt.resultBand} />
          </strong>
        </div>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Actions</h3>
        <AttemptActions
          attemptId={attempt.id}
          canGenerateCertificate={canGenerateCertificate}
          canCreateFollowUp={canCreateFollowUp}
          canCreateSecondTest={canCreateSecondTest}
        />
      </section>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <section className="surface section">
          <h3 className="panel-title">Attempt summary</h3>
          <div className="stack">
            <div>
              <strong>Submitted</strong>
              <div className="muted">{formatDateTime(attempt.submittedAt)}</div>
            </div>
            <div>
              <strong>Scored</strong>
              <div className="muted">{formatDateTime(attempt.scoredAt)}</div>
            </div>
            {attempt.resultBand === ResultBand.ELEVEN_PLUS && attempt.attemptNumber === 1 ? (
              <div>
                <strong>Second test request</strong>
                <div className="muted">
                  {attempt.secondTestRequestedAt
                    ? `Candidate requested on ${formatDateTime(attempt.secondTestRequestedAt)}`
                    : "Waiting for candidate to confirm readiness."}
                </div>
              </div>
            ) : null}
            <div>
              <strong>Candidate</strong>
              <div className="muted">
                <Link href={`/admin/candidates/${attempt.candidate.id}`}>{attempt.candidate.email}</Link>
              </div>
            </div>
            {attempt.issuedCertificate ? (
              <div>
                <strong>Certificate</strong>
                <div className="muted">
                  <Link href={`/api/admin/certificates/${attempt.issuedCertificate.id}/download`}>
                    Download issued certificate
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="surface section">
          <h3 className="panel-title">Follow-up and email</h3>
          <div className="stack">
            {attempt.followUpRequests.map((request) => (
              <div key={request.id}>
                <strong>
                  <Link href={`/admin/follow-ups/${request.id}`}>Follow-up request</Link>
                </strong>
                <div style={{ marginTop: 6 }}>
                  <StatusBadge value={request.status} />
                </div>
              </div>
            ))}
            {attempt.emailMessages.map((email) => (
              <div key={email.id}>
                <strong>
                  <Link href={`/admin/emails/${email.id}`}>{email.subjectRendered}</Link>
                </strong>
                <div style={{ marginTop: 6 }}>
                  <StatusBadge value={email.status} />
                </div>
              </div>
            ))}
            {attempt.emailMessages.length === 0 && attempt.followUpRequests.length === 0 ? (
              <div className="muted">No email or follow-up records yet.</div>
            ) : null}
          </div>
        </section>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Incorrect items and justifications</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Paper</th>
                <th>Item</th>
                <th>Submitted</th>
                <th>Correct</th>
                <th>Justification</th>
              </tr>
            </thead>
            <tbody>
              {incorrectAnswers.map((answer) => (
                <tr key={`${answer.testPaperId}-${answer.itemNumber}`}>
                  <td>{answer.testPaper.displayName}</td>
                  <td>{answer.itemNumber}</td>
                  <td>{answer.submittedAnswer}</td>
                  <td>{answer.correctAnswer}</td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{answer.justificationText}</td>
                </tr>
              ))}
              {incorrectAnswers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    No incorrect items. This attempt passed directly.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Submitted answers</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Paper</th>
                <th>Item</th>
                <th>Submitted</th>
                <th>Correct</th>
                <th>Outcome</th>
              </tr>
            </thead>
            <tbody>
              {attempt.answers.map((answer) => (
                <tr key={`${answer.testPaperId}-${answer.itemNumber}-submitted`}>
                  <td>{answer.testPaper.displayName}</td>
                  <td>{answer.itemNumber}</td>
                  <td>{answer.submittedAnswer}</td>
                  <td>{answer.correctAnswer}</td>
                  <td>
                    <StatusBadge value={answer.isCorrect ? "CORRECT" : "INCORRECT"} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {attempt.workflowEvents.length ? (
        <section className="surface section" style={{ marginTop: 18 }}>
          <h3 className="panel-title">Workflow events</h3>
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
                {attempt.workflowEvents.map((event) => (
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
      ) : null}
    </AdminShell>
  );
}

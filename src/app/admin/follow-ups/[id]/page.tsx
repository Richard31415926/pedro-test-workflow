import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { FollowUpReviewActions } from "@/components/follow-up-review-actions";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

export default async function FollowUpDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const request = await prisma.followUpRequest.findUnique({
    where: { id },
    include: {
      testAttempt: {
        include: {
          candidate: true,
          testVersion: true,
        },
      },
      responses: {
        include: {
          attemptAnswer: {
            include: {
              testPaper: true,
            },
          },
        },
      },
      reviewedByAdmin: true,
    },
  });

  if (!request) {
    notFound();
  }

  return (
    <AdminShell admin={admin} currentPath={`/admin/follow-ups/${request.id}`}>
      <div className="page-header">
        <div>
          <h2>Follow-up review</h2>
          <p>
            {request.testAttempt.candidate.fullName} · {request.testAttempt.testVersion.name}
          </p>
        </div>
      </div>

      <div className="grid cols-2">
        <section className="surface section">
          <div className="stack">
            <div>
              <strong>Status</strong>
              <div style={{ marginTop: 8 }}>
                <StatusBadge value={request.status} />
              </div>
            </div>
            <div>
              <strong>Submitted</strong>
              <div className="muted">{formatDateTime(request.submittedAt)}</div>
            </div>
            <div>
              <strong>Reviewed</strong>
              <div className="muted">{formatDateTime(request.reviewedAt)}</div>
            </div>
            {request.adminNotes ? (
              <div>
                <strong>Admin notes</strong>
                <div className="muted" style={{ whiteSpace: "pre-wrap" }}>
                  {request.adminNotes}
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="surface section">
          <h3 className="panel-title">Decision</h3>
          {["PENDING", "SUBMITTED"].includes(request.status) ? (
            <FollowUpReviewActions followUpId={request.id} />
          ) : (
            <div className="success-note">This follow-up has already been reviewed.</div>
          )}
        </section>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Candidate responses</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Paper</th>
                <th>Item</th>
                <th>Justification</th>
                <th>Response</th>
              </tr>
            </thead>
            <tbody>
              {request.responses.map((response) => (
                <tr key={response.id}>
                  <td>{response.attemptAnswer?.testPaper.displayName ?? "—"}</td>
                  <td>{response.attemptAnswer?.itemNumber ?? "—"}</td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{response.attemptAnswer?.justificationText ?? "—"}</td>
                  <td style={{ whiteSpace: "pre-wrap" }}>{response.responseText || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

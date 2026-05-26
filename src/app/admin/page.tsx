import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  processFollowUpReminders,
} from "@/lib/services/attempt-reminders";
import { processVolunteerInvitationReminders } from "@/lib/services/volunteer-applications";
import { formatDateTime } from "@/lib/utils";

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();
  const [volunteerReminderSummary, followUpReminderSummary] = await Promise.all([
    processVolunteerInvitationReminders(),
    processFollowUpReminders(),
  ]);

  const [attemptCount, candidateCount, pendingFollowUps, readyAttempts, recentAttempts, draftEmails] =
    await Promise.all([
      prisma.testAttempt.count(),
      prisma.candidate.count(),
      prisma.followUpRequest.findMany({
        where: { status: { in: ["PENDING", "SUBMITTED"] } },
        include: {
          testAttempt: {
            include: {
              candidate: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.testAttempt.findMany({
        where: {
          status: "READY_FOR_CERTIFICATE",
        },
        include: {
          candidate: true,
          testVersion: true,
        },
        orderBy: { scoredAt: "desc" },
        take: 8,
      }),
      prisma.testAttempt.findMany({
        include: {
          candidate: true,
          testVersion: true,
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
      prisma.emailMessage.findMany({
        where: { status: "DRAFT" },
        include: {
          candidate: true,
          template: true,
        },
        orderBy: { createdAt: "desc" },
        take: 8,
      }),
    ]);

  return (
    <AdminShell admin={admin} currentPath="/admin">
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>
          <p>
            Workflow visibility for test links, scoring outcomes, candidate responses, certificates,
            and review queues.
          </p>
        </div>
      </div>

      <div className="grid cols-3">
        <div className="surface stat-card">
          <span>Total attempts</span>
          <strong>{attemptCount}</strong>
        </div>
        <div className="surface stat-card">
          <span>Candidates</span>
          <strong>{candidateCount}</strong>
        </div>
      <div className="surface stat-card">
          <span>Draft emails</span>
          <strong>{draftEmails.length}</strong>
        </div>
      </div>
      <p className="muted" style={{ marginTop: 12 }}>
        Volunteer reminders: {volunteerReminderSummary.scannedCount} due checked,{" "}
        {volunteerReminderSummary.sentCount} sent, {volunteerReminderSummary.failedCount} failed.
      </p>
      <p className="muted">
        Follow-up reminders: {followUpReminderSummary.scannedCount} due checked,{" "}
        {followUpReminderSummary.sentCount} sent, {followUpReminderSummary.failedCount} failed.
      </p>
      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <section className="surface section">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Recent attempts</h2>
            </div>
            <Link className="button-secondary" href="/admin/attempts">
              View all
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Status</th>
                  <th>Errors</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {recentAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <Link href={`/admin/attempts/${attempt.id}`}>{attempt.candidate.fullName}</Link>
                      <div className="muted">{attempt.testVersion.name}</div>
                    </td>
                    <td>
                      <StatusBadge value={attempt.status} />
                    </td>
                    <td>{attempt.totalErrors ?? "—"}</td>
                    <td>{formatDateTime(attempt.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface section">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Pending candidate response</h2>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {pendingFollowUps.map((request) => (
                  <tr key={request.id}>
                    <td>
                      <Link href={`/admin/follow-ups/${request.id}`}>
                        {request.testAttempt.candidate.fullName}
                      </Link>
                    </td>
                    <td>
                      <StatusBadge value={request.status} />
                    </td>
                    <td>{formatDateTime(request.createdAt)}</td>
                  </tr>
                ))}
                {pendingFollowUps.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted">
                      No pending follow-ups.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        <section className="surface section">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Certificate-ready</h2>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Band</th>
                  <th>Scored</th>
                </tr>
              </thead>
              <tbody>
                {readyAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <Link href={`/admin/attempts/${attempt.id}`}>{attempt.candidate.fullName}</Link>
                      <div className="muted">{attempt.testVersion.name}</div>
                    </td>
                    <td>
                      <StatusBadge value={attempt.resultBand} />
                    </td>
                    <td>{formatDateTime(attempt.scoredAt)}</td>
                  </tr>
                ))}
                {readyAttempts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted">
                      No certificate-ready attempts.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>

        <section className="surface section">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Draft emails</h2>
            </div>
            <Link className="button-secondary" href="/admin/emails">
              Review queue
            </Link>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Template</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {draftEmails.map((email) => (
                  <tr key={email.id}>
                    <td>
                      <Link href={`/admin/emails/${email.id}`}>{email.candidate.fullName}</Link>
                    </td>
                    <td>{email.template?.name ?? "Manual draft"}</td>
                    <td>{formatDateTime(email.createdAt)}</td>
                  </tr>
                ))}
                {draftEmails.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="muted">
                      No draft emails need review.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

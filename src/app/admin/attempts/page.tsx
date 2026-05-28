import Link from "next/link";
import { AttemptStatus, ResultBand } from "@prisma/client";

import { AdminShell } from "@/components/admin-shell";
import { formatStatusValue, StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { listAttempts } from "@/lib/services/attempts";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

const ATTEMPT_STATUS_OPTIONS = [
  AttemptStatus.READY_FOR_CERTIFICATE,
  AttemptStatus.FOLLOW_UP_PENDING,
  AttemptStatus.FOLLOW_UP_SUBMITTED,
  AttemptStatus.FOLLOW_UP_REJECTED,
  AttemptStatus.PASSED,
  AttemptStatus.FAILED,
] as const;

const RESULT_BAND_OPTIONS = [
  ResultBand.ZERO_TO_FIVE,
  ResultBand.SIX_TO_TEN,
  ResultBand.ELEVEN_PLUS,
] as const;

function normalizeAttemptStatus(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toUpperCase();
  return ATTEMPT_STATUS_OPTIONS.includes(normalized as (typeof ATTEMPT_STATUS_OPTIONS)[number])
    ? (normalized as AttemptStatus)
    : undefined;
}

function normalizeResultBand(value: string | undefined) {
  if (!value) {
    return undefined;
  }

  const normalized = value.trim().toUpperCase();
  return RESULT_BAND_OPTIONS.includes(normalized as (typeof RESULT_BAND_OPTIONS)[number])
    ? (normalized as ResultBand)
    : undefined;
}

export default async function AttemptsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const status = normalizeAttemptStatus(typeof params.status === "string" ? params.status : undefined);
  const band = normalizeResultBand(typeof params.band === "string" ? params.band : undefined);
  const query = typeof params.q === "string" ? params.q : undefined;
  const reminderThreshold = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);
  const [attempts, dueFollowUpReminderCount] = await Promise.all([
    listAttempts({
      status,
      resultBand: band,
      search: query,
    }),
    prisma.followUpRequest.count({
      where: {
        status: "PENDING",
        submittedAt: null,
        reviewedAt: null,
        reminderSentAt: null,
        createdAt: { lte: reminderThreshold },
      },
    }),
  ]);

  return (
    <AdminShell admin={admin} currentPath="/admin/attempts">
      <div className="page-header">
        <div>
          <h2>Attempts</h2>
          <p>Review first and second test attempts, scores, result bands, and downstream actions.</p>
        </div>
      </div>

      <section className="surface section">
        <form className="actions" method="get">
          <input name="q" defaultValue={query} placeholder="Search candidate name or email" />
          <select name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {ATTEMPT_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatStatusValue(option)}
              </option>
            ))}
          </select>
          <select name="band" defaultValue={band}>
            <option value="">All bands</option>
            {RESULT_BAND_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {formatStatusValue(option)}
              </option>
            ))}
          </select>
          <button className="button-secondary" type="submit">
            Apply filters
          </button>
          {status || band || query ? (
            <Link className="button-secondary" href="/admin/attempts">
              Reset
            </Link>
          ) : null}
        </form>
        <p className="muted" style={{ marginTop: 12 }}>
          Showing {attempts.length} attempt{attempts.length === 1 ? "" : "s"}
          {status ? ` • Status: ${formatStatusValue(status)}` : ""}
          {band ? ` • Band: ${formatStatusValue(band)}` : ""}
          {query ? ` • Search: ${query}` : ""}
        </p>
        <p className="muted" style={{ marginTop: 8 }}>
          Follow-up reminders currently due: {dueFollowUpReminderCount}.
        </p>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Version</th>
                <th>Status</th>
                <th>Band</th>
                <th>Errors</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              {attempts.map((attempt) => (
                <tr key={attempt.id}>
                  <td>
                    <Link href={`/admin/attempts/${attempt.id}`}>{attempt.candidate.fullName}</Link>
                    <div className="muted">{attempt.candidate.email}</div>
                  </td>
                  <td>{attempt.testVersion.name}</td>
                  <td>
                    <StatusBadge value={attempt.status} />
                  </td>
                  <td>
                    <StatusBadge value={attempt.resultBand} />
                  </td>
                  <td>{attempt.totalErrors ?? "—"}</td>
                  <td>{formatDateTime(attempt.submittedAt)}</td>
                </tr>
              ))}
              {attempts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No attempts matched the current filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

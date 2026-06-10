import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

function parseIds(params: Record<string, string | string[] | undefined>) {
  const rawIds = params.ids;
  const values = Array.isArray(rawIds) ? rawIds : rawIds ? [rawIds] : [];

  return Array.from(
    new Set(
      values
        .flatMap((value) => value.split(","))
        .map((value) => value.trim())
        .filter(Boolean),
    ),
  );
}

export default async function SelectedCandidatesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const ids = parseIds(params);

  const candidates = ids.length
    ? await prisma.candidate.findMany({
        where: { id: { in: ids } },
        include: {
          profile: true,
          _count: {
            select: {
              attempts: true,
            },
          },
          emails: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
          attempts: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
        orderBy: { fullName: "asc" },
      })
    : [];

  return (
    <AdminShell admin={admin} currentPath="/admin/candidates">
      <div className="page-header">
        <div>
          <h2>Selected candidate summary</h2>
          <p>Review registration details and latest test status for the selected candidates.</p>
        </div>
        <Link className="button-secondary" href="/admin/candidates">
          Back to candidates
        </Link>
      </div>

      <section className="surface section">
        {candidates.length === 0 ? (
          <div className="muted">No candidates were selected.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Registered language</th>
                  <th>Free PEDro training</th>
                  <th>Attempt count</th>
                  <th>Latest test status</th>
                  <th>Latest band</th>
                  <th>Email status</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <Link href={`/admin/candidates/${candidate.id}`}>{candidate.fullName}</Link>
                    </td>
                    <td>{candidate.email}</td>
                    <td>{candidate.preferredLanguage ?? "—"}</td>
                    <td>
                      {candidate.profile
                        ? candidate.profile.selfReportedFreeTraining
                          ? "Yes"
                          : "No"
                        : "—"}
                    </td>
                    <td>{candidate._count.attempts}</td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.status ?? null} />
                    </td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.resultBand ?? null} />
                    </td>
                    <td>
                      <StatusBadge value={candidate.emails[0]?.status ?? null} />
                    </td>
                    <td>{candidate.profile ? formatDateTime(candidate.profile.submittedAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AdminShell>
  );
}

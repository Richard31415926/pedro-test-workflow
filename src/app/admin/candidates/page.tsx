import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const query = typeof params.q === "string" ? params.q : "";

  const candidates = await prisma.candidate.findMany({
    where: query
      ? {
          OR: [
            { fullName: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { preferredLanguage: { contains: query, mode: "insensitive" } },
            { country: { contains: query, mode: "insensitive" } },
            { profile: { is: { organisation: { contains: query, mode: "insensitive" } } } },
            { profile: { is: { roleTitle: { contains: query, mode: "insensitive" } } } },
          ],
        }
      : undefined,
    include: {
      profile: true,
      _count: {
        select: {
          attempts: true,
        },
      },
      attempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/candidates">
      <div className="page-header">
        <div>
          <h2>Candidates</h2>
          <p>Search PEDro candidates by name or email and review registration details, attempts, and certificates.</p>
        </div>
      </div>

      <section className="surface section">
        <form className="actions" method="get">
          <input
            name="q"
            defaultValue={query}
            placeholder="Search by name, email, language, country, organisation, or role"
            style={{ minWidth: 320 }}
          />
          <button className="button-secondary" type="submit">
            Search
          </button>
        </form>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <form action="/api/admin/candidates/export" method="get">
          <div className="actions" style={{ marginBottom: 12 }}>
            <button
              className="button-secondary"
              type="submit"
              formAction="/admin/candidates/selected"
              formMethod="get"
            >
              View selected summary
            </button>
            <button className="button-secondary" type="submit">
              Download selected CSV
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Registered language</th>
                  <th>Attempts</th>
                  <th>Free PEDro training</th>
                  <th>First registration</th>
                  <th>Latest test status</th>
                  <th>Latest band</th>
                  <th>Latest errors</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <input
                        aria-label={`Select ${candidate.fullName}`}
                        name="ids"
                        type="checkbox"
                        value={candidate.id}
                      />
                    </td>
                    <td>
                      <Link href={`/admin/candidates/${candidate.id}`}>{candidate.fullName}</Link>
                    </td>
                    <td>{candidate.email}</td>
                    <td>{candidate.preferredLanguage ?? "—"}</td>
                    <td>{candidate._count.attempts}</td>
                    <td>
                      {candidate.profile
                        ? candidate.profile.selfReportedFreeTraining
                          ? "Yes"
                          : "No"
                        : "—"}
                    </td>
                    <td>{candidate.profile ? formatDateTime(candidate.profile.submittedAt) : "—"}</td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.status ?? null} />
                    </td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.resultBand ?? null} />
                    </td>
                    <td>{candidate.attempts[0]?.totalErrors ?? "—"}</td>
                    <td>{formatDateTime(candidate.updatedAt)}</td>
                  </tr>
                ))}
                {candidates.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="muted">
                      No candidates matched the current search.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </form>
      </section>
    </AdminShell>
  );
}

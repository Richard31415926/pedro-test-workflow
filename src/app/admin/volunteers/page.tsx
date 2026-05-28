import Link from "next/link";

import { Prisma, VolunteerInvitationStatus } from "@prisma/client";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

export default async function VolunteerProfilesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  }) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const query = typeof params.q === "string" ? params.q : "";
  const reminderThreshold = new Date(Date.now() - 21 * 24 * 60 * 60 * 1000);

  const applicationFilter: Prisma.VolunteerApplicationWhereInput | undefined = query
    ? {
        OR: [
          { candidate: { fullName: { contains: query, mode: Prisma.QueryMode.insensitive } } },
          { candidate: { email: { contains: query, mode: Prisma.QueryMode.insensitive } } },
          { firstName: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { lastName: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { country: { contains: query, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : undefined;

  const profileFilter: Prisma.CandidateProfileWhereInput | undefined = query
    ? {
        OR: [
          { candidate: { fullName: { contains: query, mode: Prisma.QueryMode.insensitive } } },
          { candidate: { email: { contains: query, mode: Prisma.QueryMode.insensitive } } },
          { organisation: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { roleTitle: { contains: query, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : undefined;

  const [applications, profiles, dueVolunteerReminderCount] = await Promise.all([
    prisma.volunteerApplication.findMany({
      where: applicationFilter,
      include: {
        candidate: true,
        volunteerInvitation: {
          include: {
            sourceAttempt: true,
          },
        },
      },
      orderBy: [{ submittedAt: "desc" }],
    }),
    prisma.candidateProfile.findMany({
      where: profileFilter,
      include: {
        candidate: {
          include: {
            _count: {
              select: {
                attempts: true,
              },
            },
          },
        },
      },
      orderBy: [{ submittedAt: "desc" }],
    }),
    prisma.volunteerInvitation.count({
      where: {
        application: null,
        reminderSentAt: null,
        optedOutAt: null,
        status: VolunteerInvitationStatus.ACTIVE,
        createdAt: { lte: reminderThreshold },
      },
    }),
  ]);

  return (
    <AdminShell admin={admin} currentPath="/admin/volunteers">
      <div className="page-header">
        <div>
          <h2>Raters</h2>
          <p>
            Post-pass rater applications are listed first. Pre-test registration records remain
            below as a separate data collection flow.
          </p>
        </div>
      </div>

      <section className="surface section">
        <form className="actions" method="get">
          <input
            name="q"
            defaultValue={query}
            placeholder="Search by name, email, country, organisation, or role"
            style={{ minWidth: 360 }}
          />
          <button className="button-secondary" type="submit">
            Search
          </button>
        </form>
        <p className="muted" style={{ marginTop: 12 }}>
          Volunteer reminders currently due: {dueVolunteerReminderCount}.
        </p>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h3>Rater applications</h3>
            <p>Internal form submissions that replace the old REDCap volunteer survey.</p>
          </div>
        </div>
        <form action="/api/admin/volunteers/export" method="get">
          <div className="actions" style={{ marginBottom: 12 }}>
            <button className="button-secondary" type="submit">
              Download selected CSV
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Select</th>
                  <th>Candidate</th>
                  <th>Country</th>
                  <th>Articles / month</th>
                  <th>Training program</th>
                  <th>Source attempt</th>
                  <th>FileMaker sync</th>
                  <th>Submitted</th>
                  <th>Export</th>
                </tr>
              </thead>
              <tbody>
                {applications.map((application) => (
                  <tr key={application.id}>
                    <td>
                      <input
                        aria-label={`Select ${application.firstName} ${application.lastName}`}
                        defaultChecked={applications.length === 1}
                        name="ids"
                        type="checkbox"
                        value={application.id}
                      />
                    </td>
                    <td>
                      <Link href={`/admin/volunteers/${application.id}`}>
                        {application.firstName} {application.lastName}
                      </Link>
                      <div className="muted">{application.email}</div>
                    </td>
                    <td>{application.country}</td>
                    <td>{application.articlesPerMonth}</td>
                    <td>{application.trainingProgramLanguage}</td>
                    <td>{application.volunteerInvitation.sourceAttempt?.attemptNumber ?? "—"}</td>
                    <td>
                      <StatusBadge value={application.fileMakerSyncStatus} />
                    </td>
                    <td>{formatDateTime(application.submittedAt)}</td>
                    <td>
                      <a
                        className="button-secondary"
                        href={`/api/admin/volunteers/${application.id}/export`}
                      >
                        CSV
                      </a>
                    </td>
                  </tr>
                ))}
                {applications.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="muted">
                      No post-pass rater applications matched the current search.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </form>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h3>Pre-test registrations</h3>
            <p>
              Separate registration details collected before taking a PEDro test. These are not the
              same as the post-pass rater-network applications above.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Preferred language</th>
                <th>Country</th>
                <th>Organisation</th>
                <th>Role</th>
                <th>Status</th>
                <th>Attempts</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map((profile) => (
                <tr key={profile.id}>
                  <td>
                    <Link href={`/admin/candidates/${profile.candidateId}`}>
                      {profile.candidate.fullName}
                    </Link>
                    <div className="muted">{profile.candidate.email}</div>
                  </td>
                  <td>{profile.candidate.preferredLanguage ?? "—"}</td>
                  <td>{profile.candidate.country ?? "—"}</td>
                  <td>{profile.organisation ?? "—"}</td>
                  <td>{profile.roleTitle ?? "—"}</td>
                  <td>
                    <StatusBadge value={profile.status} />
                  </td>
                  <td>{profile.candidate._count.attempts}</td>
                  <td>{formatDateTime(profile.submittedAt)}</td>
                </tr>
              ))}
              {profiles.length === 0 ? (
                <tr>
                  <td colSpan={8} className="muted">
                    No pre-test registrations matched the current search.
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

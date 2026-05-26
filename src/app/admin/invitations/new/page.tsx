import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildTestVersionAccessUrl } from "@/lib/workflow-links";

export default async function NewInvitationPage() {
  const admin = await requireAdmin();
  const testVersions = await prisma.testVersion.findMany({
    where: { isActive: true },
    orderBy: [{ attemptType: "asc" }, { name: "asc" }],
  });
  const firstTestVersions = testVersions.filter((version) => version.attemptType === "FIRST_TEST");
  const secondTestVersions = testVersions.filter((version) => version.attemptType === "SECOND_TEST");

  return (
    <AdminShell admin={admin} currentPath="/admin/invitations/new">
      <div className="page-header">
        <div>
          <h2>Test links</h2>
          <p>
            First-test links stay fixed while you edit items inside the same version. Only creating
            a brand-new version changes the URL.
          </p>
        </div>
      </div>
      <div className="grid cols-2">
        <section className="surface section">
          <h3 className="panel-title">First test fixed links</h3>
          <div className="stack">
            {firstTestVersions.map((version) => (
              <div key={version.id} className="field">
                <label>
                  {version.language} · {version.name}
                </label>
                <a
                  className="button-secondary"
                  href={buildTestVersionAccessUrl({
                    id: version.id,
                    attemptType: version.attemptType,
                  })}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open fixed link
                </a>
                <div className="mono muted" style={{ wordBreak: "break-all" }}>
                  {buildTestVersionAccessUrl({
                    id: version.id,
                    attemptType: version.attemptType,
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="surface section">
          <h3 className="panel-title">Second test fixed links</h3>
          <div className="stack">
            {secondTestVersions.map((version) => (
              <div key={version.id} className="field">
                <label>
                  {version.language} · {version.name}
                </label>
                <a
                  className="button-secondary"
                  href={buildTestVersionAccessUrl({
                    id: version.id,
                    attemptType: version.attemptType,
                  })}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open fixed link
                </a>
                <div className="mono muted" style={{ wordBreak: "break-all" }}>
                  {buildTestVersionAccessUrl({
                    id: version.id,
                    attemptType: version.attemptType,
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { listTestVersions } from "@/lib/services/test-versions";
import { formatDateTime } from "@/lib/utils";

export default async function TestVersionsPage() {
  const admin = await requireAdmin();
  const versions = await listTestVersions();

  return (
    <AdminShell admin={admin} currentPath="/admin/test-versions">
      <div className="page-header">
        <div>
          <h2>Test versions</h2>
          <p>Manage answer keys and paper PDF links in the database instead of source code.</p>
        </div>
        <Link className="button" href="/admin/test-versions/new">
          Create version
        </Link>
      </div>

      <section className="surface section">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Language</th>
                <th>Attempt type</th>
                <th>Status</th>
                <th>Items</th>
                <th>Attempts</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((version) => (
                <tr key={version.id}>
                  <td>
                    <Link href={`/admin/test-versions/${version.id}/edit`}>{version.name}</Link>
                  </td>
                  <td>{version.language}</td>
                  <td>{version.attemptType.replaceAll("_", " ")}</td>
                  <td>
                    <StatusBadge value={version.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td>{version._count.items}</td>
                  <td>{version._count.attempts}</td>
                  <td>{formatDateTime(version.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

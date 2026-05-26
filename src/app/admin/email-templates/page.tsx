import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export default async function EmailTemplatesPage() {
  const admin = await requireAdmin();
  const templates = await prisma.emailTemplate.findMany({
    orderBy: { templateKey: "asc" },
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/email-templates">
      <div className="page-header">
        <div>
          <h2>Email templates</h2>
          <p>Database-managed template subjects and bodies for scoring bands, follow-ups, and certificates.</p>
        </div>
      </div>

      <section className="surface section">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Name</th>
                <th>Status</th>
                <th>Subject</th>
              </tr>
            </thead>
            <tbody>
              {templates.map((template) => (
                <tr key={template.id}>
                  <td className="mono">
                    <Link href={`/admin/email-templates/${template.id}/edit`}>{template.templateKey}</Link>
                  </td>
                  <td>{template.name}</td>
                  <td>
                    <StatusBadge value={template.isActive ? "ACTIVE" : "INACTIVE"} />
                  </td>
                  <td>{template.subjectTemplate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

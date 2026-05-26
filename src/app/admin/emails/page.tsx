import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

export default async function EmailsPage() {
  const admin = await requireAdmin();
  const emails = await prisma.emailMessage.findMany({
    include: {
      candidate: true,
      template: true,
      testAttempt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/emails">
      <div className="page-header">
        <div>
          <h2>Email queue</h2>
          <p>Review rendered drafts, template provenance, and delivery state before sending.</p>
        </div>
      </div>

      <section className="surface section">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Template</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {emails.map((email) => (
                <tr key={email.id}>
                  <td>{email.candidate.fullName}</td>
                  <td>
                    <Link href={`/admin/emails/${email.id}`}>{email.subjectRendered}</Link>
                  </td>
                  <td>
                    <StatusBadge value={email.status} />
                  </td>
                  <td>{email.template?.name ?? "Manual"}</td>
                  <td>{formatDateTime(email.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

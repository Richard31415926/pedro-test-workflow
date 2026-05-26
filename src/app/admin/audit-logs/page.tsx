import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

export default async function AuditLogsPage() {
  const admin = await requireAdmin();
  const events = await prisma.workflowEvent.findMany({
    include: {
      candidate: true,
      testAttempt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/audit-logs">
      <div className="page-header">
        <div>
          <h2>Audit logs</h2>
          <p>System, admin, and candidate workflow events for traceability and operational review.</p>
        </div>
      </div>
      <section className="surface section">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Event</th>
                <th>Actor</th>
                <th>Candidate</th>
                <th>Attempt</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{event.eventType}</td>
                  <td>{event.actorType}</td>
                  <td>{event.candidate?.fullName ?? "—"}</td>
                  <td>
                    {event.testAttempt ? (
                      <Link href={`/admin/attempts/${event.testAttempt.id}`}>{event.testAttempt.id}</Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>{formatDateTime(event.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminShell>
  );
}

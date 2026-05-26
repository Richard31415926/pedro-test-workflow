import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export default async function CertificatesPage() {
  const admin = await requireAdmin();
  const certificates = await prisma.certificate.findMany({
    include: {
      candidate: true,
      testAttempt: true,
    },
    orderBy: { issuedDate: "desc" },
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/certificates">
      <div className="page-header">
        <div>
          <h2>Certificates</h2>
          <p>Stored certificate records and local file downloads for passed candidates.</p>
        </div>
      </div>
      <section className="surface section">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Candidate</th>
                <th>Issued date</th>
                <th>Certificate number</th>
                <th>Download</th>
              </tr>
            </thead>
            <tbody>
              {certificates.map((certificate) => (
                <tr key={certificate.id}>
                  <td>{certificate.candidate.fullName}</td>
                  <td>{formatDate(certificate.issuedDate)}</td>
                  <td className="mono">{certificate.certificateNumber}</td>
                  <td>
                    <Link href={`/api/admin/certificates/${certificate.id}/download`}>Download PDF</Link>
                  </td>
                </tr>
              ))}
              {certificates.length === 0 ? (
                <tr>
                  <td colSpan={4} className="muted">
                    No certificates have been generated yet.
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

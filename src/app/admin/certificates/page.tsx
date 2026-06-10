import Link from "next/link";

import { Prisma } from "@prisma/client";

import { AdminShell } from "@/components/admin-shell";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/utils";

export default async function CertificatesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const filter: Prisma.CertificateWhereInput | undefined = query
    ? {
        OR: [
          { candidate: { fullName: { contains: query, mode: Prisma.QueryMode.insensitive } } },
          { certificateNumber: { contains: query, mode: Prisma.QueryMode.insensitive } },
          { issuedName: { contains: query, mode: Prisma.QueryMode.insensitive } },
        ],
      }
    : undefined;
  const certificates = await prisma.certificate.findMany({
    where: filter,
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
        <form className="actions" method="get">
          <input
            defaultValue={query}
            name="q"
            placeholder="Search by candidate name, issued name, or certificate number"
            style={{ minWidth: 360 }}
          />
          <button className="button-secondary" type="submit">
            Search
          </button>
        </form>
      </section>
      <section className="surface section" style={{ marginTop: 18 }}>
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

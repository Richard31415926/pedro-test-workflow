import { AdminManagement } from "@/components/admin-management";
import { AdminShell } from "@/components/admin-shell";
import { requireAdminRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminRole } from "@prisma/client";

export default async function AdminsPage() {
  const admin = await requireAdminRole(AdminRole.SUPER_ADMIN);
  const admins = await prisma.admin.findMany({
    include: {
      sessions: {
        where: {
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
      },
    },
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
  });

  return (
    <AdminShell admin={admin} currentPath="/admin/admins">
      <div className="page-header">
        <div>
          <h2>Admins</h2>
          <p>Manage administrator accounts and restrict privileged access to super admins.</p>
        </div>
      </div>
      <AdminManagement
        currentAdminId={admin.id}
        admins={admins.map((item) => ({
          id: item.id,
          fullName: item.fullName,
          email: item.email,
          role: item.role,
          isActive: item.isActive,
          createdAt: item.createdAt.toISOString(),
          sessionCount: item.sessions.length,
        }))}
      />
    </AdminShell>
  );
}

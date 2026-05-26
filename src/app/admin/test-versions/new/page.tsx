import { AdminShell } from "@/components/admin-shell";
import { TestVersionEditor } from "@/components/test-version-editor";
import { requireAdmin } from "@/lib/auth";

export default async function NewTestVersionPage() {
  const admin = await requireAdmin();

  return (
    <AdminShell admin={admin} currentPath="/admin/test-versions/new">
      <div className="page-header">
        <div>
          <h2>Create test version</h2>
          <p>Set the version metadata and configure 5 papers × 11 items with answer keys, justifications, and paper PDF links.</p>
        </div>
      </div>
      <TestVersionEditor mode="create" />
    </AdminShell>
  );
}

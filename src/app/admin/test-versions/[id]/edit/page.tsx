import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { TestVersionEditor } from "@/components/test-version-editor";
import { requireAdmin } from "@/lib/auth";
import { getTestVersionDetail } from "@/lib/services/test-versions";

export default async function EditTestVersionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const version = await getTestVersionDetail(id);

  if (!version) {
    notFound();
  }

  return (
    <AdminShell admin={admin} currentPath={`/admin/test-versions/${id}/edit`}>
      <div className="page-header">
        <div>
          <h2>Edit {version.name}</h2>
          <p>Database-driven test configuration with answer keys and editable article PDF links.</p>
        </div>
      </div>
      <TestVersionEditor
        mode="edit"
        initialValue={{
          id: version.id,
          name: version.name,
          language: version.language,
          attemptType: version.attemptType,
          description: version.description ?? "",
          isActive: version.isActive,
          papers: version.papers.map((paper) => ({
            id: paper.id,
            paperCode: paper.paperCode,
            displayName: paper.displayName,
            referenceUrl: paper.referenceUrl ?? "",
            sortOrder: paper.sortOrder,
            items: paper.items.map((item) => ({
              itemNumber: item.itemNumber,
              correctAnswer: item.correctAnswer,
              justificationText: item.justificationText,
            })),
          })),
        }}
      />
    </AdminShell>
  );
}

import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { EmailTemplateEditor } from "@/components/email-template-editor";
import { requireAdmin } from "@/lib/auth";
import { EMAIL_TEMPLATE_PLACEHOLDERS } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export default async function EditEmailTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const template = await prisma.emailTemplate.findUnique({
    where: { id },
  });

  if (!template) {
    notFound();
  }

  return (
    <AdminShell admin={admin} currentPath={`/admin/email-templates/${template.id}/edit`}>
      <div className="page-header">
        <div>
          <h2>Edit template</h2>
          <p>{template.templateKey}</p>
        </div>
      </div>
      <EmailTemplateEditor
        template={{
          id: template.id,
          name: template.name,
          subjectTemplate: template.subjectTemplate,
          bodyTemplate: template.bodyTemplate,
          isActive: template.isActive,
        }}
        placeholders={EMAIL_TEMPLATE_PLACEHOLDERS}
      />
    </AdminShell>
  );
}

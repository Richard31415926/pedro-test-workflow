import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { ApproveEmailButton } from "@/components/approve-email-button";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import {
  getCandidateEmailDeliveryLabel,
  getCandidateEmailDeliveryMode,
  getCandidateEmailForwardInbox,
} from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

function getMetadata(metadata: unknown) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {};
  }

  return metadata as Record<string, unknown>;
}

export default async function EmailDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const email = await prisma.emailMessage.findUnique({
    where: { id },
    include: {
      candidate: true,
      template: true,
      testAttempt: true,
      approvedByAdmin: true,
    },
  });

  if (!email) {
    notFound();
  }

  const metadata = getMetadata(email.metadata);
  const deliveryMode = await getCandidateEmailDeliveryMode();
  const deliveryLabel = await getCandidateEmailDeliveryLabel(deliveryMode);
  const configuredForwardInbox =
    deliveryMode === "admin_forward" ? await getCandidateEmailForwardInbox() : null;
  const actualDeliveryTarget =
    Array.isArray(metadata.actualRecipients) && metadata.actualRecipients.length > 0
      ? metadata.actualRecipients.join(", ")
      : configuredForwardInbox;

  return (
    <AdminShell admin={admin} currentPath={`/admin/emails/${email.id}`}>
      <div className="page-header">
        <div>
          <h2>Email preview</h2>
          <p>{email.candidate.fullName}</p>
        </div>
      </div>

      <div className="grid cols-2">
        <section className="surface section">
          <div className="stack">
            <div>
              <strong>Intended recipient</strong>
              <div className="muted">{email.toEmail}</div>
            </div>
            <div>
              <strong>Delivery mode</strong>
              <div className="muted">{deliveryMode === "admin_forward" ? "Admin forward inbox" : "Direct candidate delivery"}</div>
            </div>
            {actualDeliveryTarget ? (
              <div>
                <strong>Actual delivery target</strong>
                <div className="muted">{actualDeliveryTarget}</div>
              </div>
            ) : null}
            <div>
              <strong>Status</strong>
              <div style={{ marginTop: 8 }}>
                <StatusBadge value={email.status} />
              </div>
            </div>
            <div>
              <strong>Template</strong>
              <div className="muted">{email.template?.templateKey ?? "Manual"}</div>
            </div>
            <div>
              <strong>Provider</strong>
              <div className="muted">{String(metadata.provider ?? "—")}</div>
            </div>
            <div>
              <strong>Created</strong>
              <div className="muted">{formatDateTime(email.createdAt)}</div>
            </div>
            {metadata.lastError ? (
              <div>
                <strong>Last error</strong>
                <div className="alert" style={{ marginTop: 8 }}>
                  {String(metadata.lastError)}
                </div>
              </div>
            ) : null}
            {email.approvedByAdmin ? (
              <div>
                <strong>Approved by</strong>
                <div className="muted">{email.approvedByAdmin.fullName}</div>
              </div>
            ) : null}
          </div>
        </section>
        <section className="surface section">
          <h3 className="panel-title">Send action</h3>
          {deliveryMode === "admin_forward" ? (
            <div className="success-note" style={{ marginBottom: 12 }}>
              Candidate-facing messages will be sent to {configuredForwardInbox} for manual forwarding, while the intended recipient remains logged on this record.
            </div>
          ) : null}
          {email.status === "DRAFT" || email.status === "FAILED" ? (
            <ApproveEmailButton
              emailId={email.id}
              retry={email.status === "FAILED"}
              label={deliveryLabel}
            />
          ) : (
            <div className="success-note">This email has already been processed.</div>
          )}
        </section>
      </div>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Subject</h3>
        <p>{email.subjectRendered}</p>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <h3 className="panel-title">Body</h3>
        <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.65 }}>{email.bodyRendered}</div>
      </section>
    </AdminShell>
  );
}

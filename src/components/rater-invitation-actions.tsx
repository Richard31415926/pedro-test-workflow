"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

type ActionConfig = {
  label: string;
  templateKey: string;
};

export function RaterInvitationActions({
  candidateId,
  actions,
}: {
  candidateId: string;
  actions: ActionConfig[];
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function runAction(action: ActionConfig) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await adminFetch(`/api/admin/candidates/${candidateId}/generate-rater-invitation`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          templateKey: action.templateKey,
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(payload?.error ?? "Unable to create the rater invitation draft.");
        return;
      }

      setMessage(`${action.label} draft created.`);
      router.refresh();
    });
  }

  return (
    <div className="stack">
      <div className="actions">
        {actions.map((action) => (
          <button
            key={action.templateKey}
            className="button-secondary"
            type="button"
            disabled={isPending}
            onClick={() => runAction(action)}
          >
            {action.label}
          </button>
        ))}
      </div>
      {message ? <div className="success-note">{message}</div> : null}
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}

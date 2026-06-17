"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

export function AttemptActions({
  attemptId,
  canGenerateCertificate,
  canCreateFollowUp,
  canCreateSecondTest,
}: {
  attemptId: string;
  canGenerateCertificate: boolean;
  canCreateFollowUp: boolean;
  canCreateSecondTest: boolean;
}) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function runAction(path: string, label: string) {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await adminFetch(path, { method: "POST" });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? `${label} failed.`);
        return;
      }

      setMessage(`${label} completed.`);
      router.refresh();
    });
  }

  return (
    <div className="stack">
      <div className="actions">
        <button
          className="button-secondary"
          type="button"
          disabled={isPending}
          onClick={() => runAction(`/api/admin/attempts/${attemptId}/rescore`, "Rescore")}
        >
          Rescore
        </button>
        <button
          className="button-secondary"
          type="button"
          disabled={isPending}
          onClick={() => runAction(`/api/admin/attempts/${attemptId}/generate-email`, "Email draft generation")}
        >
          Generate email draft
        </button>
        {canGenerateCertificate ? (
          <button
            className="button"
            type="button"
            disabled={isPending}
            onClick={() =>
              runAction(`/api/admin/attempts/${attemptId}/generate-certificate`, "Certificate generation")
            }
          >
            Generate certificate
          </button>
        ) : null}
        {canCreateFollowUp ? (
          <button
            className="button-secondary"
            type="button"
            disabled={isPending}
            onClick={() =>
              runAction(`/api/admin/attempts/${attemptId}/create-follow-up`, "Follow-up creation")
            }
          >
            Create follow-up
          </button>
        ) : null}
        {canCreateSecondTest ? (
          <button
            className="button-secondary"
            type="button"
            disabled={isPending}
            onClick={() =>
              runAction(`/api/admin/attempts/${attemptId}/create-second-test`, "Second-test invitation")
            }
          >
            Create second test
          </button>
        ) : null}
      </div>
      {message ? <div className="success-note">{message}</div> : null}
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}

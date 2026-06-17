"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

export function ApproveEmailButton({
  emailId,
  retry = false,
  label,
}: {
  emailId: string;
  retry?: boolean;
  label?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="stack">
      <button
        className="button"
        type="button"
        disabled={isPending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            setMessage(null);
            const response = await adminFetch(`/api/admin/emails/${emailId}/approve-and-send`, {
              method: "POST",
            });
            const payload = (await response.json().catch(() => null)) as { error?: string } | null;

            if (!response.ok) {
              setError(payload?.error ?? "Unable to approve and send email.");
              return;
            }

            setMessage("Email approved and marked as sent.");
            router.refresh();
          })
        }
      >
        {isPending ? "Sending..." : retry ? "Retry send" : label ?? "Approve and send"}
      </button>
      {message ? <div className="success-note">{message}</div> : null}
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}

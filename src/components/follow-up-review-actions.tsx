"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

export function FollowUpReviewActions({ followUpId }: { followUpId: string }) {
  const router = useRouter();
  const [adminNotes, setAdminNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(action: "approve" | "reject") {
    setError(null);
    setMessage(null);

    startTransition(async () => {
      const response = await adminFetch(`/api/admin/follow-ups/${followUpId}/${action}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          adminNotes,
        }),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to update follow-up review.");
        return;
      }

      setMessage(action === "approve" ? "Follow-up approved." : "Follow-up rejected.");
      router.refresh();
    });
  }

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor="admin-notes">Admin notes</label>
        <textarea
          id="admin-notes"
          value={adminNotes}
          onChange={(event) => setAdminNotes(event.target.value)}
          placeholder="Optional notes for the audit trail"
        />
      </div>
      <div className="actions">
        <button className="button" type="button" disabled={isPending} onClick={() => submit("approve")}>
          Approve
        </button>
        <button
          className="button-danger"
          type="button"
          disabled={isPending}
          onClick={() => submit("reject")}
        >
          Reject
        </button>
      </div>
      {message ? <div className="success-note">{message}</div> : null}
      {error ? <div className="alert">{error}</div> : null}
    </div>
  );
}

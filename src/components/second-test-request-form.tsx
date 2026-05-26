"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function SecondTestRequestForm({
  endpoint,
  successPath,
}: {
  endpoint: string;
  successPath: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="surface section stack">
      <p className="muted">
        When you are ready, confirm below and PEDro staff will be notified to send your second
        accuracy test link.
      </p>
      {error ? <div className="alert">{error}</div> : null}
      <div className="actions">
        <button
          className="button"
          type="button"
          disabled={isPending}
          onClick={() => {
            setError(null);
            startTransition(async () => {
              const response = await fetch(endpoint, { method: "POST" });
              const payload = (await response.json().catch(() => null)) as { error?: string } | null;

              if (!response.ok) {
                setError(payload?.error ?? "Unable to submit your second-test request.");
                return;
              }

              router.push(successPath);
              router.refresh();
            });
          }}
        >
          {isPending ? "Submitting..." : "I am ready for the second test"}
        </button>
      </div>
    </div>
  );
}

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
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [startedAt] = useState(() => Date.now());

  return (
    <div className="surface section stack">
      <input
        autoComplete="off"
        tabIndex={-1}
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }}
        aria-hidden="true"
      />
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
              const response = await fetch(endpoint, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ website, startedAt }),
              });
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

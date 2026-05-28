"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import type { PublicCopy } from "@/lib/public-copy";

type FollowUpItem = {
  paperCode: string;
  displayName: string;
  itemNumber: number;
  justificationText: string | null;
  responseText?: string;
};

export function FollowUpForm({
  endpoint,
  successPath,
  items,
  copy,
}: {
  endpoint: string;
  successPath: string;
  items: FollowUpItem[];
  copy: PublicCopy;
}) {
  const router = useRouter();
  const [responses, setResponses] = useState<Record<string, { responseText: string }>>(
    Object.fromEntries(
      items.map((item) => [
        `${item.paperCode}:${item.itemNumber}`,
        { responseText: "" },
      ]),
    ),
  );
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [startedAt] = useState(() => Date.now());

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const payload = {
      responses: items.map((item) => ({
        paperCode: item.paperCode,
        itemNumber: item.itemNumber,
        acknowledged: true,
        responseText: responses[`${item.paperCode}:${item.itemNumber}`]?.responseText ?? "",
      })),
      website,
      startedAt,
    };

    if (!payload.responses.every((item) => item.responseText.trim().length > 0)) {
      setError(copy.followUpEmptyError);
      return;
    }

    startTransition(async () => {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(result?.error ?? copy.followUpError);
        return;
      }

      router.push(successPath);
      router.refresh();
    });
  }

  return (
    <div className="hero-card surface">
      <div className="page-header">
        <div>
          <h2>{copy.followUpHeading}</h2>
          <p>{copy.followUpIntro}</p>
        </div>
      </div>

      <form className="stack" onSubmit={handleSubmit}>
        <input
          autoComplete="off"
          tabIndex={-1}
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }}
          aria-hidden="true"
        />
        {items.map((item) => {
          const key = `${item.paperCode}:${item.itemNumber}`;
          const current = responses[key];

          return (
            <div className="submission-paper" key={key}>
              <h3 className="panel-title">
                {item.displayName} · Item {item.itemNumber}
              </h3>
              <p className="muted" style={{ whiteSpace: "pre-wrap" }}>
                {item.justificationText}
              </p>
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor={`response-${key}`}>{copy.followUpResponseLabel}</label>
                <textarea
                  id={`response-${key}`}
                  value={current?.responseText ?? ""}
                  placeholder={copy.followUpPlaceholder}
                  required
                  onChange={(event) =>
                    setResponses((existing) => ({
                      ...existing,
                      [key]: {
                        responseText: event.target.value,
                      },
                    }))
                  }
                />
              </div>
            </div>
          );
        })}

        {error ? <div className="alert">{error}</div> : null}
        <button className="button" type="submit" disabled={isPending}>
          {isPending ? copy.submittingFollowUpButton : copy.submitFollowUpButton}
        </button>
      </form>
    </div>
  );
}

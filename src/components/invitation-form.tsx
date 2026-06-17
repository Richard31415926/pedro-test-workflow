"use client";

import { useState, useTransition } from "react";

import { adminFetch } from "@/lib/client/csrf";

type Option = {
  id: string;
  name: string;
  language: string;
  attemptType: string;
};

type InvitationResponse = {
  id: string;
  token: string;
  attemptNumber: number;
  publicLink: string;
  testVersion: {
    attemptType: "FIRST_TEST" | "SECOND_TEST";
  };
};

export function InvitationForm({ testVersions }: { testVersions: Option[] }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [testVersionId, setTestVersionId] = useState(testVersions[0]?.id ?? "");
  const [result, setResult] = useState<InvitationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);

    startTransition(async () => {
      const response = await adminFetch("/api/admin/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          email,
          testVersionId,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | ({ error?: string } & InvitationResponse)
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to create invitation.");
        return;
      }

      setResult(payload as InvitationResponse);
    });
  }

  return (
    <div className="stack">
      <form className="surface section stack" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="candidate-name">Candidate full name</label>
          <input
            id="candidate-name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            placeholder="Dr Jane Example"
          />
        </div>
        <div className="field">
          <label htmlFor="candidate-email">Candidate email</label>
          <input
            id="candidate-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="jane@example.com"
          />
        </div>
        <div className="field">
          <label htmlFor="test-version">Test version</label>
          <select
            id="test-version"
            value={testVersionId}
            onChange={(event) => setTestVersionId(event.target.value)}
          >
            {testVersions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.name} · {version.language} · {version.attemptType.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        {error ? <div className="alert">{error}</div> : null}
        <button className="button" type="submit" disabled={isPending}>
          {isPending ? "Preparing..." : "Show fixed test link"}
        </button>
      </form>

      {result ? (
        <div className="surface section stack">
          <div className="success-note">Stable test link ready.</div>
          <div>
            <strong>Candidate link</strong>
            <div className="mono" style={{ marginTop: 8, wordBreak: "break-all" }}>
              {result.publicLink}
            </div>
          </div>
          <div className="muted">
            This link is tied to the test version, so editing items in the same version does not
            change the URL.
          </div>
        </div>
      ) : null}
    </div>
  );
}

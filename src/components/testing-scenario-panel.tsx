"use client";

import { useState } from "react";

import { StatusBadge } from "@/components/status-badge";
import { adminFetch } from "@/lib/client/csrf";
import {
  ADMIN_TESTING_LANGUAGES,
  AdminTestingLanguage,
  ADMIN_TESTING_SCENARIOS,
  AdminTestingScenarioKey,
  AdminTestingScenarioResult,
} from "@/lib/testing-tools";

type FixedLink = {
  label: string;
  href: string;
};

export function TestingScenarioPanel({
  fixedLinks,
}: {
  fixedLinks: FixedLink[];
}) {
  const [language, setLanguage] = useState<AdminTestingLanguage>("English");
  const [pendingScenario, setPendingScenario] = useState<AdminTestingScenarioKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AdminTestingScenarioResult | null>(null);

  async function runScenario(scenario: AdminTestingScenarioKey) {
    setPendingScenario(scenario);
    setError(null);

    try {
      const response = await adminFetch("/api/admin/testing/scenarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ scenario, language }),
      });

      const payload = (await response.json()) as AdminTestingScenarioResult & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to generate the testing scenario.");
      }

      setResult(payload);
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError.message : "Unexpected scenario error.");
    } finally {
      setPendingScenario(null);
    }
  }

  return (
    <div className="stack">
      <section className="surface section">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ fontSize: "1.2rem" }}>Fixed Test Links</h2>
            <p>
              These are the stable public links for the active English and Portuguese first and
              second test versions. The URL stays the same when you edit the question content
              inside the same test version.
            </p>
          </div>
        </div>
        <div className="actions">
          {fixedLinks.map((link) => (
            <a key={link.href} className="button-secondary" href={link.href} target="_blank" rel="noreferrer">
              {link.label}
            </a>
          ))}
        </div>
      </section>

      <section className="surface section">
        <div className="page-header" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ fontSize: "1.2rem" }}>Scenario Generator</h2>
            <p>
              Each button creates a fresh scenario candidate with a unique test email, then returns
              the admin and public links you need for manual QA. For 6-10 error scenarios, the
              generated result includes the live follow-up / justification link for that specific
              attempt.
            </p>
          </div>
        </div>

        <div className="success-note" style={{ marginBottom: 16 }}>
          Generated candidates use unique <span className="mono">scenario+...@example.com</span>{" "}
          addresses so they do not collide with real submissions.
        </div>

        <div className="field" style={{ maxWidth: 320, marginBottom: 18 }}>
          <label htmlFor="testing-language">Scenario language</label>
          <select
            id="testing-language"
            value={language}
            onChange={(event) => setLanguage(event.target.value as AdminTestingLanguage)}
            disabled={Boolean(pendingScenario)}
          >
            {ADMIN_TESTING_LANGUAGES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div className="grid cols-2">
          {ADMIN_TESTING_SCENARIOS.map((scenario) => {
            const pending = pendingScenario === scenario.key;
            return (
              <div key={scenario.key} className="surface section" style={{ background: "rgba(255,255,255,0.55)" }}>
                <h3 className="panel-title">{scenario.label}</h3>
                <p className="muted" style={{ marginTop: 0, minHeight: 70 }}>
                  {scenario.description}
                </p>
                <button
                  className="button"
                  style={{ width: "100%" }}
                  type="button"
                  disabled={Boolean(pendingScenario)}
                  onClick={() => runScenario(scenario.key)}
                >
                  {pending ? "Generating..." : `Generate ${language} scenario`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {error ? <div className="alert">{error}</div> : null}

      {result ? (
        <section className="surface section">
          <div className="page-header" style={{ marginBottom: 12 }}>
            <div>
              <h2 style={{ fontSize: "1.2rem" }}>Latest Generated Scenario</h2>
              <p>
                {result.scenarioLabel} for {result.candidate.fullName} ({result.candidate.email})
              </p>
            </div>
          </div>

          {result.note ? (
            <div className="success-note" style={{ marginBottom: 16 }}>
              {result.note}
            </div>
          ) : null}

          <div className="grid cols-2" style={{ alignItems: "start" }}>
            <div className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
              <h3 className="panel-title">Attempts</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Attempt</th>
                      <th>Status</th>
                      <th>Band</th>
                      <th>Errors</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.attempts.map((attempt) => (
                      <tr key={attempt.id}>
                        <td>
                          <div>{attempt.versionName}</div>
                          <div className="muted">Attempt {attempt.attemptNumber}</div>
                        </td>
                        <td>
                          <StatusBadge value={attempt.status} />
                        </td>
                        <td>
                          <StatusBadge value={attempt.resultBand} />
                        </td>
                        <td>{attempt.totalErrors ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
              <h3 className="panel-title">Latest Draft Emails</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Template</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.emails.length ? (
                      result.emails.map((email) => (
                        <tr key={email.id}>
                          <td>
                            <div>{email.templateName}</div>
                            <div className="muted">{email.subject}</div>
                          </td>
                          <td>
                            <StatusBadge value={email.status} />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={2} className="muted">
                          No emails were created for this scenario.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="surface section" style={{ marginTop: 18, background: "rgba(255,255,255,0.52)" }}>
            <h3 className="panel-title">Open Links</h3>
            <div className="actions">
              {result.links.map((link) => (
                <a key={`${link.label}:${link.href}`} className="button-secondary" href={link.href}>
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}

"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  type PublicCopy,
  formatCompleteAllItemsError,
  formatIdentitySavedText,
  formatItemLabel,
  formatProgressText,
  formatRegistrationSavedText,
} from "@/lib/public-copy";

type Paper = {
  paperCode: string;
  displayName: string;
  referenceUrl?: string | null;
  items: Array<{
    itemNumber: number;
  }>;
};

type AnswerMap = Record<string, "YES" | "NO" | undefined>;
type FormStep = "registration" | "questions";
type PendingAction = "register" | "submit" | null;
type RegistrationMode = "full" | "identity" | "skip";

export function SubmissionForm({
  token,
  endpoint,
  successPath,
  defaultName,
  defaultEmail,
  defaultPreferredLanguage,
  defaultCountry,
  papers,
  heading,
  copy,
  registrationMode = "full",
}: {
  token: string;
  endpoint: string;
  successPath: string;
  defaultName: string;
  defaultEmail: string;
  defaultPreferredLanguage?: string;
  defaultCountry?: string;
  papers: Paper[];
  heading: string;
  copy: PublicCopy;
  registrationMode?: RegistrationMode;
}) {
  const router = useRouter();
  const [step, setStep] = useState<FormStep>(registrationMode === "skip" ? "questions" : "registration");
  const [fullName, setFullName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [preferredLanguage, setPreferredLanguage] = useState(defaultPreferredLanguage ?? "");
  const [country, setCountry] = useState(defaultCountry ?? "");
  const [organisation, setOrganisation] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [selfReportedFreeTraining, setSelfReportedFreeTraining] = useState(false);
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState("");
  const [answers, setAnswers] = useState<AnswerMap>({});
  const [error, setError] = useState<string | null>(null);
  const [registrationSaved, setRegistrationSaved] = useState(registrationMode === "skip");
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [isPending, startTransition] = useTransition();
  const [startedAt] = useState(() => Date.now());

  const totalItems = useMemo(
    () => papers.reduce((sum, paper) => sum + paper.items.length, 0),
    [papers],
  );
  const completedItems = useMemo(
    () => Object.values(answers).filter(Boolean).length,
    [answers],
  );

  function keyFor(paperCode: string, itemNumber: number) {
    return `${paperCode}:${itemNumber}`;
  }

  async function saveRegistrationAndContinue() {
    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail) {
      setError(copy.registrationRequiredError);
      return;
    }

    if (registrationMode === "identity") {
      setRegistrationSaved(true);
      setStep("questions");
      return;
    }

    startTransition(async () => {
      setPendingAction("register");
      setError(null);

      const response = await fetch("/api/public/registrations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          preferredLanguage: preferredLanguage.trim() || null,
          country: country.trim() || null,
          organisation: organisation.trim() || null,
          roleTitle: roleTitle.trim() || null,
          selfReportedFreeTraining,
          wantsToVolunteer: false,
          consentToContact: false,
          notes: notes.trim() || null,
          website,
          startedAt,
        }),
      });

      const result = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(result?.error ?? copy.saveRegistrationError);
        setPendingAction(null);
        return;
      }

      setRegistrationSaved(true);
      setStep("questions");
      setPendingAction(null);
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!registrationSaved) {
      setError(copy.completeRegistrationError);
      setStep("registration");
      return;
    }

    if (completedItems !== totalItems) {
      setError(formatCompleteAllItemsError(copy, totalItems));
      return;
    }

    startTransition(async () => {
      setPendingAction("submit");

      const payload = {
        fullName: fullName.trim(),
        email: email.trim(),
        website,
        startedAt,
        answers: papers.flatMap((paper) =>
          paper.items.map((item) => ({
            paperCode: paper.paperCode,
            itemNumber: item.itemNumber,
            submittedAnswer: answers[keyFor(paper.paperCode, item.itemNumber)],
          })),
        ),
      };

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(result?.error ?? copy.submitAnswersError);
        setPendingAction(null);
        return;
      }

      setPendingAction(null);
      router.push(successPath);
      router.refresh();
    });
  }

  return (
    <div className="hero-card surface">
      <div className="page-header" style={{ marginBottom: 18 }}>
        <div>
          <h2>{heading}</h2>
          <p>
            {registrationMode === "skip"
              ? copy.reusedRegistrationIntro
              : registrationMode === "identity"
                ? copy.identityIntro
                : copy.registrationIntro}
          </p>
        </div>
        <span className="badge neutral mono">{token.slice(0, 8)}...</span>
      </div>

      <form className="stack" onSubmit={handleSubmit}>
        {step === "registration" ? (
          <>
            <div className="surface section" style={{ background: "rgba(255,255,255,0.48)" }}>
              <h3 className="panel-title">
                {registrationMode === "identity" ? copy.stepIdentityTitle : copy.stepRegistrationTitle}
              </h3>
              <input
                autoComplete="off"
                tabIndex={-1}
                value={website}
                onChange={(event) => setWebsite(event.target.value)}
                style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }}
                aria-hidden="true"
              />
              <div className="grid cols-2">
                <div className="field">
                  <label htmlFor="full-name">{copy.fullNameLabel}</label>
                  <input
                    id="full-name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="email">{copy.emailLabel}</label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
                {registrationMode === "full" ? (
                  <>
                    <div className="field">
                      <label htmlFor="preferred-language">{copy.preferredLanguageLabel}</label>
                      <input
                        id="preferred-language"
                        value={preferredLanguage}
                        onChange={(event) => setPreferredLanguage(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="country">{copy.countryLabel}</label>
                      <input
                        id="country"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="organisation">{copy.organisationLabel}</label>
                      <input
                        id="organisation"
                        value={organisation}
                        onChange={(event) => setOrganisation(event.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="role-title">{copy.roleTitleLabel}</label>
                      <input
                        id="role-title"
                        value={roleTitle}
                        onChange={(event) => setRoleTitle(event.target.value)}
                      />
                    </div>
                    <div className="field" style={{ gridColumn: "1 / -1" }}>
                      <label className="checkbox" htmlFor="self-reported-free-training">
                        <input
                          id="self-reported-free-training"
                          type="checkbox"
                          checked={selfReportedFreeTraining}
                          onChange={(event) => setSelfReportedFreeTraining(event.target.checked)}
                        />
                        <span>{copy.freeTrainingCheckboxLabel}</span>
                      </label>
                    </div>
                  </>
                ) : null}
              </div>

              {registrationMode === "full" ? (
                <div className="field" style={{ marginTop: 14 }}>
                  <label htmlFor="notes">{copy.notesLabel}</label>
                  <textarea
                    id="notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    placeholder={copy.notesPlaceholder}
                  />
                </div>
              ) : null}
            </div>

            {error ? <div className="alert">{error}</div> : null}

            <div className="actions">
              <button
                className="button"
                type="button"
                disabled={isPending}
                onClick={saveRegistrationAndContinue}
              >
                {isPending && pendingAction === "register"
                  ? copy.savingRegistrationButton
                  : registrationMode === "full"
                    ? copy.saveRegistrationButton
                    : copy.continueToTestButton}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="surface section" style={{ background: "rgba(255,255,255,0.48)" }}>
              <div className="page-header" style={{ marginBottom: 8 }}>
                <div>
                  <h3 className="panel-title" style={{ marginBottom: 0 }}>
                    {copy.stepTestTitle}
                  </h3>
                  <p>
                    {registrationMode === "full"
                      ? formatRegistrationSavedText(copy, fullName, email)
                      : formatIdentitySavedText(copy, fullName, email)}
                  </p>
                </div>
                {registrationMode !== "skip" ? (
                  <button
                    className="button-secondary"
                    type="button"
                    onClick={() => setStep("registration")}
                    disabled={isPending}
                  >
                    {copy.editRegistrationButton}
                  </button>
                ) : null}
              </div>

              <div className="muted">{formatProgressText(copy, completedItems, totalItems)}</div>
            </div>

            {papers.map((paper) => (
              <div className="submission-paper" key={paper.paperCode}>
                <h3 className="panel-title">{paper.displayName}</h3>
                {paper.referenceUrl ? (
                  <div style={{ marginBottom: 12 }}>
                    <a
                      className="button-secondary"
                      href={paper.referenceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {copy.openReferencePdfLabel}
                    </a>
                  </div>
                ) : null}
                <div className="matrix">
                  <div className="matrix-row muted" style={{ fontWeight: 600 }}>
                    <div>{copy.itemHeader}</div>
                    <div>{copy.yesLabel}</div>
                    <div>{copy.noLabel}</div>
                  </div>
                  {paper.items.map((item) => {
                    const key = keyFor(paper.paperCode, item.itemNumber);
                    const current = answers[key];

                    return (
                      <div className="matrix-row" key={key}>
                        <div className="mono">{formatItemLabel(copy, item.itemNumber)}</div>
                        {(["YES", "NO"] as const).map((option) => (
                          <label
                            key={option}
                            className={`radio-pill ${current === option ? "active" : ""}`}
                          >
                            <input
                              type="radio"
                              name={key}
                              checked={current === option}
                              onChange={() =>
                                setAnswers((existing) => ({
                                  ...existing,
                                  [key]: option,
                                }))
                              }
                            />
                            {option === "YES" ? copy.yesLabel : copy.noLabel}
                          </label>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}

            {error ? <div className="alert">{error}</div> : null}
            <button className="button" type="submit" disabled={isPending}>
              {isPending && pendingAction === "submit"
                ? copy.submittingAnswersButton
                : copy.submitAnswersButton}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

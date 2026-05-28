"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  RATER_AREA_OPTIONS,
  RATER_DISCOVERY_OPTIONS,
  RATER_POSITION_OPTIONS,
  RATER_TRAINING_PROGRAM_OPTIONS,
} from "@/lib/rater-network";

type AreaPreference = {
  area: string;
  rank: number;
};

type VolunteerApplicationValues = {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  positionSelections: string[];
  positionOther: string;
  discoverySelections: string[];
  discoveryOther: string;
  articlesPerMonth: string;
  areaPreferences: AreaPreference[];
  hasAreaOther: boolean;
  areaOther: string;
  trainingProgramLanguage: string;
  hasAdditionalLanguages: boolean;
  additionalLanguages: string;
};

function buildInitialAreaRanks(areaPreferences: AreaPreference[]) {
  return Object.fromEntries(
    areaPreferences.map((item) => [item.area, String(item.rank)]),
  ) as Record<string, string>;
}

export function VolunteerApplicationForm({
  endpoint,
  successPath,
  optOutPath,
  candidateName,
  initialValues,
  existingSubmissionNote,
}: {
  endpoint: string;
  successPath: string;
  optOutPath?: string;
  candidateName: string;
  initialValues: VolunteerApplicationValues;
  existingSubmissionNote?: string | null;
}) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(initialValues.firstName);
  const [lastName, setLastName] = useState(initialValues.lastName);
  const [email, setEmail] = useState(initialValues.email);
  const [country, setCountry] = useState(initialValues.country);
  const [positionSelections, setPositionSelections] = useState(initialValues.positionSelections);
  const [positionOther, setPositionOther] = useState(initialValues.positionOther);
  const [discoverySelections, setDiscoverySelections] = useState(initialValues.discoverySelections);
  const [discoveryOther, setDiscoveryOther] = useState(initialValues.discoveryOther);
  const [articlesPerMonth, setArticlesPerMonth] = useState(initialValues.articlesPerMonth);
  const [areaRanks, setAreaRanks] = useState<Record<string, string>>(
    buildInitialAreaRanks(initialValues.areaPreferences),
  );
  const [hasAreaOther, setHasAreaOther] = useState(initialValues.hasAreaOther);
  const [areaOther, setAreaOther] = useState(initialValues.areaOther);
  const [trainingProgramLanguage, setTrainingProgramLanguage] = useState(
    initialValues.trainingProgramLanguage,
  );
  const [hasAdditionalLanguages, setHasAdditionalLanguages] = useState(
    initialValues.hasAdditionalLanguages,
  );
  const [additionalLanguages, setAdditionalLanguages] = useState(initialValues.additionalLanguages);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [startedAt] = useState(() => Date.now());

  const rankedAreaCount = useMemo(
    () => Object.values(areaRanks).filter(Boolean).length,
    [areaRanks],
  );

  function toggleSelection(
    value: string,
    selectedValues: string[],
    setter: (values: string[]) => void,
  ) {
    setter(
      selectedValues.includes(value)
        ? selectedValues.filter((item) => item !== value)
        : [...selectedValues, value],
    );
  }

  function updateAreaRank(area: string, rankValue: string) {
    setAreaRanks((current) => {
      const next = { ...current };

      if (!rankValue) {
        delete next[area];
        return next;
      }

      for (const [otherArea, otherRank] of Object.entries(next)) {
        if (otherArea !== area && otherRank === rankValue) {
          delete next[otherArea];
        }
      }

      next[area] = rankValue;
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const payload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      country: country.trim(),
      positionSelections,
      positionOther: positionOther.trim() || null,
      discoverySelections,
      discoveryOther: discoveryOther.trim() || null,
      articlesPerMonth: Number(articlesPerMonth),
      areaPreferences: Object.entries(areaRanks)
        .filter(([, rank]) => rank)
        .map(([area, rank]) => ({
          area,
          rank: Number(rank),
        })),
      hasAreaOther,
      areaOther: areaOther.trim() || null,
      trainingProgramLanguage,
      hasAdditionalLanguages,
      additionalLanguages: additionalLanguages.trim() || null,
      website,
      startedAt,
    };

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
        setError(result?.error ?? "Unable to submit your volunteer application.");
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
            <h2>PEDro rater application</h2>
            <p>
              PEDro raters make an important contribution to PEDro. Thank you for joining the
              network of raters.
              <br />
              Please register your details below.
            </p>
          </div>
        </div>

      {existingSubmissionNote ? (
        <div className="success-note" style={{ marginBottom: 16 }}>
          {existingSubmissionNote}
        </div>
      ) : null}

      <form className="stack" onSubmit={handleSubmit}>
        <input
          autoComplete="off"
          tabIndex={-1}
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
          style={{ position: "absolute", left: "-9999px", opacity: 0, pointerEvents: "none" }}
          aria-hidden="true"
        />
        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">Personal information</h3>
          <div className="grid cols-2">
            <div className="field">
              <label htmlFor="volunteer-first-name">First name</label>
              <input
                id="volunteer-first-name"
                value={firstName}
                onChange={(event) => setFirstName(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="volunteer-last-name">Last name</label>
              <input
                id="volunteer-last-name"
                value={lastName}
                onChange={(event) => setLastName(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="volunteer-email">Email</label>
              <input
                id="volunteer-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="volunteer-country">Country</label>
              <input
                id="volunteer-country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                required
              />
            </div>
          </div>
        </section>

        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">Professional classification</h3>
          <p className="muted">Select all that apply.</p>
          <div className="stack">
            {RATER_POSITION_OPTIONS.map((option) => (
              <label className="checkbox" key={option}>
                <input
                  type="checkbox"
                  checked={positionSelections.includes(option)}
                  onChange={() => toggleSelection(option, positionSelections, setPositionSelections)}
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {positionSelections.includes("Other") ? (
            <div className="field" style={{ marginTop: 14 }}>
              <label htmlFor="volunteer-position-other">Specify, if &quot;Other&quot;</label>
              <input
                id="volunteer-position-other"
                value={positionOther}
                onChange={(event) => setPositionOther(event.target.value)}
              />
            </div>
          ) : null}
        </section>

        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">How did you hear about the PEDro scale training program?</h3>
          <p className="muted">Select all that apply.</p>
          <div className="stack">
            {RATER_DISCOVERY_OPTIONS.map((option) => (
              <label className="checkbox" key={option}>
                <input
                  type="checkbox"
                  checked={discoverySelections.includes(option)}
                  onChange={() =>
                    toggleSelection(option, discoverySelections, setDiscoverySelections)
                  }
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
          {discoverySelections.includes("Other") ||
          discoverySelections.includes("Promotional event") ? (
            <div className="field" style={{ marginTop: 14 }}>
              <label htmlFor="volunteer-discovery-other">
                Specify, if &quot;Promotional event&quot; or &quot;Other&quot;
              </label>
              <input
                id="volunteer-discovery-other"
                value={discoveryOther}
                onChange={(event) => setDiscoveryOther(event.target.value)}
              />
            </div>
          ) : null}
        </section>

        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">Number of articles to rate</h3>
          <p className="muted">Most volunteers rate 2–5 articles per month.</p>
          <div className="field" style={{ maxWidth: 240 }}>
            <label htmlFor="volunteer-articles-per-month">
              How many articles would you like to rate each month?
            </label>
            <input
              id="volunteer-articles-per-month"
              type="number"
              min={1}
              max={100}
              value={articlesPerMonth}
              onChange={(event) => setArticlesPerMonth(event.target.value)}
              required
            />
          </div>
        </section>

        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">Physiotherapy area preferences</h3>
          <p className="muted">
            Where possible, PEDro articles are assigned in your preferred subdiscipline. Rank your
            top 4 preferred areas. Each rank can only be used once. Ranked areas:{" "}
            {rankedAreaCount}.
          </p>
          <div className="stack">
            {RATER_AREA_OPTIONS.map((option) => (
              <div
                key={option}
                className="grid cols-2"
                style={{ gap: 12, alignItems: "center", gridTemplateColumns: "minmax(0,1fr) 160px" }}
              >
                <div>{option}</div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor={`area-rank-${option}`} className="sr-only">
                    Rank for {option}
                  </label>
                  <select
                    id={`area-rank-${option}`}
                    value={areaRanks[option] ?? ""}
                    onChange={(event) => updateAreaRank(option, event.target.value)}
                  >
                    <option value="">Not ranked</option>
                    {Array.from({ length: 4 }, (_, index) => index + 1).map((rank) => (
                      <option key={rank} value={rank}>
                        {rank}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
          <label className="checkbox" style={{ marginTop: 14 }}>
            <input
              type="checkbox"
              checked={hasAreaOther}
              onChange={(event) => setHasAreaOther(event.target.checked)}
            />
            <span>Other</span>
          </label>
          {hasAreaOther ? (
            <div className="field" style={{ marginTop: 14 }}>
              <label htmlFor="volunteer-area-other">Specify, if &quot;Other&quot;</label>
              <input
                id="volunteer-area-other"
                value={areaOther}
                onChange={(event) => setAreaOther(event.target.value)}
              />
            </div>
          ) : null}
        </section>

        <section className="surface section" style={{ background: "rgba(255,255,255,0.52)" }}>
          <h3 className="panel-title">Languages</h3>
          <div className="field" style={{ maxWidth: 320 }}>
            <label htmlFor="volunteer-training-language">Which PEDro training program did you complete?</label>
            <select
              id="volunteer-training-language"
              value={trainingProgramLanguage}
              onChange={(event) => setTrainingProgramLanguage(event.target.value)}
              required
            >
              <option value="">Select a program</option>
              {RATER_TRAINING_PROGRAM_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="stack" style={{ marginTop: 14 }}>
            <div className="field">
              <label>In addition to English, are you fluent and able to read any other languages?</label>
              <div className="radio-group">
                <label className="radio-option">
                  <input
                    type="radio"
                    name="additional-languages"
                    checked={hasAdditionalLanguages}
                    onChange={() => setHasAdditionalLanguages(true)}
                  />
                  <span>Yes</span>
                </label>
                <label className="radio-option">
                  <input
                    type="radio"
                    name="additional-languages"
                    checked={!hasAdditionalLanguages}
                    onChange={() => setHasAdditionalLanguages(false)}
                  />
                  <span>No</span>
                </label>
              </div>
            </div>
            {hasAdditionalLanguages ? (
              <div className="field">
                <label htmlFor="volunteer-additional-languages">
                  If yes, what languages do you read?
                </label>
                <input
                  id="volunteer-additional-languages"
                  value={additionalLanguages}
                  onChange={(event) => setAdditionalLanguages(event.target.value)}
                />
              </div>
            ) : null}
          </div>
        </section>

        {error ? <div className="alert">{error}</div> : null}
        <div className="actions">
          <button className="button" type="submit" disabled={isPending}>
            {isPending ? "Submitting..." : `Submit application for ${candidateName}`}
          </button>
          {optOutPath ? (
            <a className="button-secondary" href={optOutPath}>
              I do not want to join the rater network
            </a>
          ) : null}
        </div>
      </form>
    </div>
  );
}

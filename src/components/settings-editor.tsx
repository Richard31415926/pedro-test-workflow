"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

type EditablePublicCopyForm = {
  firstTestHeading: string;
  secondTestHeading: string;
  stepRegistrationTitle: string;
  stepIdentityTitle: string;
  registrationIntro: string;
  identityIntro: string;
  reusedRegistrationIntro: string;
  fullNameLabel: string;
  emailLabel: string;
  preferredLanguageLabel: string;
  countryLabel: string;
  organisationLabel: string;
  roleTitleLabel: string;
  freeTrainingCheckboxLabel: string;
  notesLabel: string;
  notesPlaceholder: string;
  saveRegistrationButton: string;
  savingRegistrationButton: string;
  continueToTestButton: string;
  stepTestTitle: string;
  registrationSavedTextTemplate: string;
  identitySavedTextTemplate: string;
  editRegistrationButton: string;
  progressTextTemplate: string;
  itemHeader: string;
  yesLabel: string;
  noLabel: string;
  openReferencePdfLabel: string;
  itemLabelTemplate: string;
  submitAnswersButton: string;
  submittingAnswersButton: string;
  registrationRequiredError: string;
  completeRegistrationError: string;
  completeAllItemsErrorTemplate: string;
  saveRegistrationError: string;
  submitAnswersError: string;
  followUpHeading: string;
  followUpIntro: string;
  followUpResponseLabel: string;
  followUpPlaceholder: string;
  followUpEmptyError: string;
  submitFollowUpButton: string;
  submittingFollowUpButton: string;
  followUpError: string;
  submissionSuccessHeading: string;
  submissionSuccessBody: string;
  secondSubmissionSuccessHeading: string;
  secondSubmissionSuccessBody: string;
  followUpSuccessHeading: string;
  followUpSuccessBody: string;
};

type SettingsFormValue = {
  branding: {
    systemName: string;
  };
  publicCopy: {
    en: EditablePublicCopyForm;
    pt: EditablePublicCopyForm;
  };
  email: {
    delivery: {
      candidateDeliveryMode: "direct" | "admin_forward";
      candidateForwardInbox: string;
      adminNotificationEmails: string;
    };
    signature: {
      textBlock: string;
      logoPath: string;
      logoAltText: string;
    };
  };
};

const PUBLIC_COPY_FIELDS: Array<{
  key: keyof EditablePublicCopyForm;
  label: string;
  multiline?: boolean;
}> = [
  { key: "firstTestHeading", label: "First test page heading" },
  { key: "secondTestHeading", label: "Second test page heading" },
  { key: "stepRegistrationTitle", label: "Registration step title" },
  { key: "stepIdentityTitle", label: "Identity step title" },
  { key: "registrationIntro", label: "Registration intro", multiline: true },
  { key: "identityIntro", label: "Identity intro", multiline: true },
  { key: "reusedRegistrationIntro", label: "Reused registration intro", multiline: true },
  { key: "fullNameLabel", label: "Full name label" },
  { key: "emailLabel", label: "Email label" },
  { key: "preferredLanguageLabel", label: "Preferred language label" },
  { key: "countryLabel", label: "Country label" },
  { key: "organisationLabel", label: "Organisation label" },
  { key: "roleTitleLabel", label: "Role / profession label" },
  { key: "freeTrainingCheckboxLabel", label: "Free training checkbox label" },
  { key: "notesLabel", label: "Notes label" },
  { key: "notesPlaceholder", label: "Notes placeholder" },
  { key: "saveRegistrationButton", label: "Save registration button" },
  { key: "savingRegistrationButton", label: "Saving registration button" },
  { key: "continueToTestButton", label: "Continue to test button" },
  { key: "stepTestTitle", label: "Test step title" },
  { key: "registrationSavedTextTemplate", label: "Registration saved text template" },
  { key: "identitySavedTextTemplate", label: "Identity saved text template" },
  { key: "editRegistrationButton", label: "Edit registration button" },
  { key: "progressTextTemplate", label: "Progress text template" },
  { key: "itemHeader", label: "Item header" },
  { key: "yesLabel", label: "Yes label" },
  { key: "noLabel", label: "No label" },
  { key: "openReferencePdfLabel", label: "Open PDF label" },
  { key: "itemLabelTemplate", label: "Item label template" },
  { key: "submitAnswersButton", label: "Submit answers button" },
  { key: "submittingAnswersButton", label: "Submitting answers button" },
  { key: "registrationRequiredError", label: "Registration required error", multiline: true },
  { key: "completeRegistrationError", label: "Complete registration error", multiline: true },
  { key: "completeAllItemsErrorTemplate", label: "Complete all items error template", multiline: true },
  { key: "saveRegistrationError", label: "Save registration error" },
  { key: "submitAnswersError", label: "Submit answers error" },
  { key: "followUpHeading", label: "Follow-up heading" },
  { key: "followUpIntro", label: "Follow-up intro", multiline: true },
  { key: "followUpResponseLabel", label: "Follow-up response label" },
  { key: "followUpPlaceholder", label: "Follow-up placeholder", multiline: true },
  { key: "followUpEmptyError", label: "Follow-up empty error", multiline: true },
  { key: "submitFollowUpButton", label: "Submit follow-up button" },
  { key: "submittingFollowUpButton", label: "Submitting follow-up button" },
  { key: "followUpError", label: "Follow-up error" },
  { key: "submissionSuccessHeading", label: "Submission success heading" },
  { key: "submissionSuccessBody", label: "Submission success body", multiline: true },
  { key: "secondSubmissionSuccessHeading", label: "Second test success heading" },
  { key: "secondSubmissionSuccessBody", label: "Second test success body", multiline: true },
  { key: "followUpSuccessHeading", label: "Follow-up success heading" },
  { key: "followUpSuccessBody", label: "Follow-up success body", multiline: true },
];

function PublicCopySection({
  title,
  value,
  onChange,
}: {
  title: string;
  value: EditablePublicCopyForm;
  onChange: (key: keyof EditablePublicCopyForm, nextValue: string) => void;
}) {
  return (
    <section className="surface section stack">
      <h3 className="panel-title">{title}</h3>
      {PUBLIC_COPY_FIELDS.map((field) => (
        <div className="field" key={field.key}>
          <label>{field.label}</label>
          {field.multiline ? (
            <textarea value={value[field.key]} onChange={(event) => onChange(field.key, event.target.value)} />
          ) : (
            <input value={value[field.key]} onChange={(event) => onChange(field.key, event.target.value)} />
          )}
        </div>
      ))}
    </section>
  );
}

export function SettingsEditor({ initialValue }: { initialValue: SettingsFormValue }) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [logoMessage, setLogoMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateLanguageCopy(language: "en" | "pt", key: keyof EditablePublicCopyForm, nextValue: string) {
    setValue((current) => ({
      ...current,
      publicCopy: {
        ...current.publicCopy,
        [language]: {
          ...current.publicCopy[language],
          [key]: nextValue,
        },
      },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const response = await adminFetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to save settings.");
        return;
      }

      setSuccess("Settings updated.");
      router.refresh();
    });
  }

  async function handleLogoUpload(file: File) {
    setError(null);
    setSuccess(null);
    setLogoMessage("Uploading logo...");

    const formData = new FormData();
    formData.set("file", file);

    const response = await adminFetch("/api/admin/settings/email-logo", {
      method: "POST",
      body: formData,
    });

    const payload = (await response.json().catch(() => null)) as
      | { error?: string; logoPath?: string }
      | null;

    if (!response.ok || !payload?.logoPath) {
      setLogoMessage(payload?.error ?? "Logo upload failed.");
      return;
    }

    setValue((current) => ({
      ...current,
      email: {
        ...current.email,
        signature: {
          ...current.email.signature,
          logoPath: payload.logoPath ?? "",
        },
      },
    }));
    setLogoMessage("Logo uploaded.");
    setSuccess("Email logo uploaded.");
    router.refresh();
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <section className="surface section stack">
        <h3 className="panel-title">Branding</h3>
        <div className="field">
          <label>System name</label>
          <input
            value={value.branding.systemName}
            onChange={(event) =>
              setValue((current) => ({
                ...current,
                branding: { ...current.branding, systemName: event.target.value },
              }))
            }
          />
        </div>
      </section>

      <div className="grid cols-2">
        <PublicCopySection
          title="Public copy (English)"
          value={value.publicCopy.en}
          onChange={(key, nextValue) => updateLanguageCopy("en", key, nextValue)}
        />
        <PublicCopySection
          title="Public copy (Portuguese)"
          value={value.publicCopy.pt}
          onChange={(key, nextValue) => updateLanguageCopy("pt", key, nextValue)}
        />
      </div>

      <div className="grid cols-2">
        <section className="surface section stack">
          <h3 className="panel-title">Email delivery</h3>
          <div className="field">
            <label>Candidate email delivery mode</label>
            <select
              value={value.email.delivery.candidateDeliveryMode}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  email: {
                    ...current.email,
                    delivery: {
                      ...current.email.delivery,
                      candidateDeliveryMode: event.target.value as "direct" | "admin_forward",
                    },
                  },
                }))
              }
            >
              <option value="direct">Direct delivery</option>
              <option value="admin_forward">Admin forward inbox</option>
            </select>
          </div>
          <div className="field">
            <label>Forward inbox</label>
            <input
              type="email"
              value={value.email.delivery.candidateForwardInbox}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  email: {
                    ...current.email,
                    delivery: {
                      ...current.email.delivery,
                      candidateForwardInbox: event.target.value,
                    },
                  },
                }))
              }
            />
          </div>
          <div className="field">
            <label>Admin notification emails</label>
            <textarea
              value={value.email.delivery.adminNotificationEmails}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  email: {
                    ...current.email,
                    delivery: {
                      ...current.email.delivery,
                      adminNotificationEmails: event.target.value,
                    },
                  },
                }))
              }
            />
          </div>
        </section>

        <section className="surface section stack">
          <h3 className="panel-title">Email signature</h3>
          <div className="field">
            <label>Signature text</label>
            <textarea
              value={value.email.signature.textBlock}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  email: {
                    ...current.email,
                    signature: {
                      ...current.email.signature,
                      textBlock: event.target.value,
                    },
                  },
                }))
              }
            />
          </div>
          <div className="grid cols-2">
            <div className="field">
              <label>Upload logo</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    void handleLogoUpload(file);
                  }
                  event.currentTarget.value = "";
                }}
              />
              <div className="muted" style={{ marginTop: 8 }}>
                {logoMessage ?? "Upload a logo image for the email signature."}
              </div>
            </div>
            <div className="field">
              <label>Current logo</label>
              {value.email.signature.logoPath ? (
                <div className="stack">
                  <a
                    className="button-secondary"
                    href={value.email.signature.logoPath}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open current logo
                  </a>
                  <Image
                    src={value.email.signature.logoPath}
                    alt={value.email.signature.logoAltText || "PEDro logo"}
                    width={220}
                    height={100}
                    style={{ maxWidth: 220, height: "auto", borderRadius: 12, border: "1px solid var(--line)" }}
                  />
                </div>
              ) : (
                <div className="muted">No logo uploaded yet.</div>
              )}
            </div>
          </div>
        </section>
      </div>

      {error ? <div className="alert">{error}</div> : null}
      {success ? <div className="success-note">{success}</div> : null}
      <button className="button" type="submit" disabled={isPending}>
        {isPending ? "Saving..." : "Save settings"}
      </button>
    </form>
  );
}

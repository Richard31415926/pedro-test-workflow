"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";

type TemplateValue = {
  id: string;
  name: string;
  subjectTemplate: string;
  bodyTemplate: string;
  isActive: boolean;
};

export function EmailTemplateEditor({
  template,
  placeholders,
}: {
  template: TemplateValue;
  placeholders: string[];
}) {
  const router = useRouter();
  const [value, setValue] = useState(template);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const response = await adminFetch(`/api/admin/email-templates/${template.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(value),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to save template.");
        return;
      }

      setSuccess("Template updated.");
      router.refresh();
    });
  }

  return (
    <div className="grid cols-2">
      <form className="surface section stack" onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" value={value.name} onChange={(event) => setValue({ ...value, name: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="subject">Subject template</label>
          <input
            id="subject"
            value={value.subjectTemplate}
            onChange={(event) => setValue({ ...value, subjectTemplate: event.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor="body">Body template</label>
          <textarea
            id="body"
            style={{ minHeight: 320 }}
            value={value.bodyTemplate}
            onChange={(event) => setValue({ ...value, bodyTemplate: event.target.value })}
          />
        </div>
        <label className="checkbox" htmlFor="active-template">
          <input
            id="active-template"
            type="checkbox"
            checked={value.isActive}
            onChange={(event) => setValue({ ...value, isActive: event.target.checked })}
          />
          Template is active
        </label>
        {error ? <div className="alert">{error}</div> : null}
        {success ? <div className="success-note">{success}</div> : null}
        <button className="button" type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Save template"}
        </button>
      </form>

      <div className="surface section">
        <h3 className="panel-title">Available placeholders</h3>
        <div className="stack">
          {placeholders.map((placeholder) => (
            <code className="mono" key={placeholder}>
              {placeholder}
            </code>
          ))}
        </div>
      </div>
    </div>
  );
}

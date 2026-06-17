"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { adminFetch } from "@/lib/client/csrf";
import { ITEMS_PER_PAPER, PAPERS_PER_TEST } from "@/lib/constants";

type TestItemInput = {
  itemNumber: number;
  correctAnswer: "YES" | "NO";
  justificationText: string;
};

type TestPaperInput = {
  id?: string;
  paperCode: string;
  displayName: string;
  referenceUrl?: string | null;
  sortOrder: number;
  items: TestItemInput[];
};

type TestVersionInput = {
  id?: string;
  name: string;
  language: string;
  attemptType: "FIRST_TEST" | "SECOND_TEST";
  description: string;
  isActive: boolean;
  papers: TestPaperInput[];
};

function buildBlankVersion(): TestVersionInput {
  return {
    name: "",
    language: "English",
    attemptType: "FIRST_TEST",
    description: "",
    isActive: true,
    papers: Array.from({ length: PAPERS_PER_TEST }, (_, paperIndex) => ({
      paperCode: `PAPER_${paperIndex + 1}`,
      displayName: `Paper ${paperIndex + 1}`,
      referenceUrl: "",
      sortOrder: paperIndex + 1,
      items: Array.from({ length: ITEMS_PER_PAPER }, (_, itemIndex) => ({
        itemNumber: itemIndex + 1,
        correctAnswer: "YES",
        justificationText: "",
      })),
    })),
  };
}

export function TestVersionEditor({
  initialValue,
  mode,
}: {
  initialValue?: TestVersionInput;
  mode: "create" | "edit";
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploadMessages, setUploadMessages] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();
  const [value, setValue] = useState<TestVersionInput>(initialValue ?? buildBlankVersion());

  const endpoint = useMemo(
    () => (mode === "create" ? "/api/admin/test-versions" : `/api/admin/test-versions/${value.id}`),
    [mode, value.id],
  );

  function updatePaper(paperIndex: number, patch: Partial<TestPaperInput>) {
    setValue((current) => ({
      ...current,
      papers: current.papers.map((paper, index) =>
        index === paperIndex
          ? {
              ...paper,
              ...patch,
            }
          : paper,
      ),
    }));
  }

  function updateItem(paperIndex: number, itemIndex: number, patch: Partial<TestItemInput>) {
    setValue((current) => ({
      ...current,
      papers: current.papers.map((paper, index) =>
        index === paperIndex
          ? {
              ...paper,
              items: paper.items.map((item, nestedIndex) =>
                nestedIndex === itemIndex
                  ? {
                      ...item,
                      ...patch,
                    }
                  : item,
              ),
            }
          : paper,
      ),
    }));
  }

  async function uploadReferencePdf(paperIndex: number, file: File) {
    const paper = value.papers[paperIndex];

    if (!paper?.id) {
      setError("Save the test version first before uploading article PDF files.");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Only PDF files can be uploaded.");
      return;
    }

    setError(null);
    setSuccess(null);
    setUploadMessages((current) => ({
      ...current,
      [paper.id as string]: "Uploading PDF...",
    }));

    const formData = new FormData();
    formData.set("file", file);

    const response = await adminFetch(`/api/admin/test-papers/${paper.id}/reference-upload`, {
      method: "POST",
      body: formData,
    });

    const payload = (await response.json().catch(() => null)) as
      | { error?: string; referenceUrl?: string }
      | null;

    if (!response.ok || !payload?.referenceUrl) {
      setUploadMessages((current) => ({
        ...current,
        [paper.id as string]: payload?.error ?? "Upload failed.",
      }));
      return;
    }

    updatePaper(paperIndex, { referenceUrl: payload.referenceUrl });
    setUploadMessages((current) => ({
      ...current,
      [paper.id as string]: "PDF uploaded.",
    }));
    setSuccess("Article PDF uploaded.");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    startTransition(async () => {
      const response = await adminFetch(endpoint, {
        method: mode === "create" ? "POST" : "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(value),
      });

      const payload = (await response.json().catch(() => null)) as { error?: string; id?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to save test version.");
        return;
      }

      if (mode === "create" && payload?.id) {
        router.push(`/admin/test-versions/${payload.id}/edit`);
        router.refresh();
        return;
      }

      setSuccess("Saved.");
      router.refresh();
    });
  }

  return (
    <form className="stack" onSubmit={handleSubmit}>
      <div className="surface section">
        <div className="grid cols-2">
          <div className="field">
            <label htmlFor="version-name">Version name</label>
            <input
              id="version-name"
              value={value.name}
              onChange={(event) => setValue((current) => ({ ...current, name: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="language">Language</label>
            <input
              id="language"
              value={value.language}
              onChange={(event) => setValue((current) => ({ ...current, language: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="attempt-type">Attempt type</label>
            <select
              id="attempt-type"
              value={value.attemptType}
              onChange={(event) =>
                setValue((current) => ({
                  ...current,
                  attemptType: event.target.value as TestVersionInput["attemptType"],
                }))
              }
            >
              <option value="FIRST_TEST">First test</option>
              <option value="SECOND_TEST">Second test</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="active">Active version</label>
            <div
              style={{
                minHeight: 52,
                padding: "0 14px",
                border: "1px solid rgba(19, 33, 38, 0.16)",
                borderRadius: 12,
                background: "rgba(255, 255, 255, 0.92)",
                display: "flex",
                alignItems: "center",
              }}
            >
              <label
                className="checkbox"
                htmlFor="active"
                style={{ display: "inline-flex", alignItems: "center", gap: 10, margin: 0 }}
              >
                <input
                  id="active"
                  type="checkbox"
                  checked={value.isActive}
                  onChange={(event) =>
                    setValue((current) => ({ ...current, isActive: event.target.checked }))
                  }
                />
                <span>{value.isActive ? "Enabled" : "Disabled"}</span>
              </label>
            </div>
          </div>
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            value={value.description}
            onChange={(event) => setValue((current) => ({ ...current, description: event.target.value }))}
          />
        </div>
      </div>

      {value.papers.map((paper, paperIndex) => (
        <div className="surface section" key={paper.paperCode}>
          <h3 className="panel-title">Paper {paperIndex + 1}</h3>
          <div className="grid cols-2" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Paper code</label>
              <input
                value={paper.paperCode}
                onChange={(event) => updatePaper(paperIndex, { paperCode: event.target.value })}
              />
            </div>
            <div className="field">
              <label>Display name</label>
              <input
                value={paper.displayName}
                onChange={(event) => updatePaper(paperIndex, { displayName: event.target.value })}
              />
            </div>
            <div className="field">
              <label>Article PDF link</label>
              <input
                value={paper.referenceUrl ?? ""}
                onChange={(event) => updatePaper(paperIndex, { referenceUrl: event.target.value })}
                placeholder="https://..."
              />
            </div>
            <div className="field">
              <label>Sort order</label>
              <input
                type="number"
                value={paper.sortOrder}
                onChange={(event) =>
                  updatePaper(paperIndex, { sortOrder: Number.parseInt(event.target.value, 10) || 1 })
                }
              />
            </div>
          </div>
          <div className="grid cols-2" style={{ marginBottom: 16 }}>
            <div className="field">
              <label>Upload article PDF</label>
              {paper.id ? (
                <>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        void uploadReferencePdf(paperIndex, file);
                      }
                      event.currentTarget.value = "";
                    }}
                  />
                  <div className="muted" style={{ marginTop: 8 }}>
                    {uploadMessages[paper.id] ?? "Upload a PDF to store it inside the system."}
                  </div>
                </>
              ) : (
                <div className="muted">Save the test version first before uploading PDF files.</div>
              )}
            </div>
            <div className="field">
              <label>Current article PDF</label>
              {paper.referenceUrl ? (
                <div style={{ minHeight: 52, display: "flex", alignItems: "center" }}>
                  <a
                    className="button-secondary"
                    href={paper.referenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      width: "100%",
                      minHeight: 52,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    Open current PDF
                  </a>
                </div>
              ) : (
                <div className="muted" style={{ minHeight: 52, display: "flex", alignItems: "center" }}>
                  No PDF uploaded yet.
                </div>
              )}
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Correct answer</th>
                  <th>Justification</th>
                </tr>
              </thead>
              <tbody>
                {paper.items.map((item, itemIndex) => (
                  <tr key={item.itemNumber}>
                    <td className="mono">{item.itemNumber}</td>
                    <td>
                      <select
                        value={item.correctAnswer}
                        onChange={(event) =>
                          updateItem(paperIndex, itemIndex, {
                            correctAnswer: event.target.value as TestItemInput["correctAnswer"],
                          })
                        }
                      >
                        <option value="YES">YES</option>
                        <option value="NO">NO</option>
                      </select>
                    </td>
                    <td>
                      <textarea
                        style={{ minHeight: 80 }}
                        value={item.justificationText}
                        onChange={(event) =>
                          updateItem(paperIndex, itemIndex, { justificationText: event.target.value })
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {error ? <div className="alert">{error}</div> : null}
      {success ? <div className="success-note">{success}</div> : null}
      <div className="actions">
        <button className="button" type="submit" disabled={isPending}>
          {isPending ? "Saving..." : mode === "create" ? "Create test version" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

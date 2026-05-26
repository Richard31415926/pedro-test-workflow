function escapeCsvValue(value: string | number) {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export type CandidateCsvExportInput = {
  id: string;
  fullName: string;
  email: string;
  preferredLanguage: string | null;
  country: string | null;
  organisation: string | null;
  roleTitle: string | null;
  selfReportedFreeTraining: boolean | null;
  attemptCount: number;
  registrationSubmittedAt: Date | string | null;
  latestAttemptStatus: string | null;
  latestResultBand: string | null;
  latestErrorCount: number | null;
  latestAttemptSubmittedAt: Date | string | null;
};

const CANDIDATE_CSV_HEADERS = [
  "Full name",
  "Email",
  "Registered language",
  "Country",
  "Organisation",
  "Role",
  "Free PEDro training",
  "Attempt count",
  "Registration submitted",
  "Latest test status",
  "Latest result band",
  "Latest error count",
  "Latest attempt submitted",
] as const;

export function buildCandidateCsvFile(candidates: CandidateCsvExportInput[]) {
  const headerRow = CANDIDATE_CSV_HEADERS.map(escapeCsvValue).join(",");
  const rows = candidates.map((candidate) =>
    [
      candidate.fullName,
      candidate.email,
      candidate.preferredLanguage ?? "",
      candidate.country ?? "",
      candidate.organisation ?? "",
      candidate.roleTitle ?? "",
      candidate.selfReportedFreeTraining == null
        ? ""
        : candidate.selfReportedFreeTraining
          ? "Yes"
          : "No",
      candidate.attemptCount,
      candidate.registrationSubmittedAt
        ? new Date(candidate.registrationSubmittedAt).toISOString()
        : "",
      candidate.latestAttemptStatus ?? "",
      candidate.latestResultBand ?? "",
      candidate.latestErrorCount ?? "",
      candidate.latestAttemptSubmittedAt
        ? new Date(candidate.latestAttemptSubmittedAt).toISOString()
        : "",
    ]
      .map(escapeCsvValue)
      .join(","),
  );

  return `${[headerRow, ...rows].join("\n")}\n`;
}

export function buildCandidateCsvBatchFilename() {
  return `pedro-candidate-export-${new Date().toISOString().slice(0, 10)}.csv`;
}

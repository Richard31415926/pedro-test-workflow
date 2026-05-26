function readStringArray(value: unknown) {
  return Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];
}

function readAreaPreferences(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) =>
      item && typeof item === "object"
        ? {
            area: String((item as { area?: unknown }).area ?? "").trim(),
            rank: Number((item as { rank?: unknown }).rank ?? 0),
          }
        : null,
    )
    .filter((item): item is { area: string; rank: number } => Boolean(item?.area && item.rank))
    .sort((left, right) => left.rank - right.rank);
}

function normalizeAreaLabel(area: string) {
  if (area === "Musculoskeletal") {
    return "MSK";
  }

  return area;
}

function buildLanguages(params: {
  trainingProgramLanguage: string;
  hasAdditionalLanguages: boolean;
  additionalLanguages: string | null;
}) {
  const languages = [params.trainingProgramLanguage.trim()];

  if (params.hasAdditionalLanguages && params.additionalLanguages?.trim()) {
    for (const language of params.additionalLanguages
      .split(/[;,]/)
      .map((value) => value.trim())
      .filter(Boolean)) {
      if (!languages.includes(language)) {
        languages.push(language);
      }
    }
  }

  return languages.join(", ");
}

function escapeCsvValue(value: string | number) {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export type VolunteerCsvExportInput = {
  id?: string;
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  areaPreferences: unknown;
  trainingProgramLanguage: string;
  hasAdditionalLanguages: boolean;
  additionalLanguages: string | null;
  articlesPerMonth: number;
};

const VOLUNTEER_CSV_HEADERS = [
  "NameFirst",
  "NameLast",
  "Type",
  "Email",
  "Status",
  "Area",
  "Languages",
  "Amount per month",
  "Country",
] as const;

function buildVolunteerCsvRow(application: VolunteerCsvExportInput) {
  const areas = readAreaPreferences(application.areaPreferences)
    .map((item) => normalizeAreaLabel(item.area))
    .join(", ");

  const languages = buildLanguages({
    trainingProgramLanguage: application.trainingProgramLanguage,
    hasAdditionalLanguages: application.hasAdditionalLanguages,
    additionalLanguages: application.additionalLanguages,
  });

  return [
    application.firstName.trim(),
    application.lastName.trim(),
    "Volunteer",
    application.email.trim(),
    "Active",
    areas,
    languages,
    application.articlesPerMonth,
    application.country.trim(),
  ];
}

export function buildVolunteerCsv(application: VolunteerCsvExportInput) {
  return buildVolunteerCsvFile([application]);
}

export function buildVolunteerCsvFile(applications: VolunteerCsvExportInput[]) {
  const headerRow = VOLUNTEER_CSV_HEADERS.map(escapeCsvValue).join(",");
  const rows = applications.map((application) =>
    buildVolunteerCsvRow(application).map(escapeCsvValue).join(","),
  );
  return `${[headerRow, ...rows].join("\n")}\n`;
}

export function buildVolunteerCsvFilename(params: {
  firstName: string;
  lastName: string;
  id: string;
}) {
  const base = [params.firstName, params.lastName].filter(Boolean).join("-").toLowerCase();
  const safe = base.replace(/[^a-z0-9-]+/g, "-").replace(/(^-|-$)/g, "");
  return `${safe || params.id}-volunteer-export.csv`;
}

export function buildVolunteerCsvBatchFilename() {
  return `pedro-volunteer-export-${new Date().toISOString().slice(0, 10)}.csv`;
}

export { readAreaPreferences, readStringArray };

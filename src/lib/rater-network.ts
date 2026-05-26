export const RATER_POSITION_OPTIONS = [
  "Physiotherapy student",
  "Physiotherapist",
  "Senior Physiotherapist",
  "Educator",
  "Researcher, Academic",
  "Manager",
  "Other",
] as const;

export const RATER_DISCOVERY_OPTIONS = [
  "Journal publication",
  "PEDro website",
  "PEDro newsletter",
  "Professional requirement",
  "Professional association communications",
  "Promotional event",
  "Social media",
  "Word of mouth",
  "Other",
] as const;

export const RATER_AREA_OPTIONS = [
  "Cardiothoracics",
  "Continence and women's health",
  "Ergonomics and occupational health",
  "Gerontology",
  "Musculoskeletal",
  "Neurology",
  "Oncology",
  "Orthopaedics",
  "Paediatrics",
  "Sports",
  "Mental health",
] as const;

export const RATER_MAX_AREA_RANKS = 4 as const;

export const RATER_TRAINING_PROGRAM_OPTIONS = ["English", "Portuguese"] as const;

export type RaterPositionOption = (typeof RATER_POSITION_OPTIONS)[number];
export type RaterDiscoveryOption = (typeof RATER_DISCOVERY_OPTIONS)[number];
export type RaterAreaOption = (typeof RATER_AREA_OPTIONS)[number];
export type RaterTrainingProgramOption = (typeof RATER_TRAINING_PROGRAM_OPTIONS)[number];

export function splitCandidateName(fullName: string) {
  const normalized = fullName.trim().replace(/\s+/g, " ");

  if (!normalized) {
    return { firstName: "", lastName: "" };
  }

  const parts = normalized.split(" ");

  if (parts.length === 1) {
    return { firstName: parts[0], lastName: "" };
  }

  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts.at(-1) ?? "",
  };
}

export function sortAreaPreferences(
  preferences: Array<{ area: string; rank: number | null | undefined }>,
) {
  return preferences
    .filter((item): item is { area: string; rank: number } => typeof item.rank === "number")
    .sort((left, right) => (left.rank ?? Number.MAX_SAFE_INTEGER) - (right.rank ?? Number.MAX_SAFE_INTEGER));
}

export function formatAreaPreferences(
  preferences: Array<{ area: string; rank: number | null | undefined }>,
) {
  return sortAreaPreferences(preferences)
    .map((item) => `${item.rank}. ${item.area}`)
    .join("\n");
}

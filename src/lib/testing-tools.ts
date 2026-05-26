export const ADMIN_TESTING_SCENARIOS = [
  {
    key: "first_pass",
    label: "0-5 pass flow",
    description:
      "Creates a first-test attempt with 3 errors, a certificate record, and a pass email draft.",
  },
  {
    key: "follow_up_pending",
    label: "6-10 follow-up required",
    description:
      "Creates a first-test attempt with 8 errors and an open follow-up link for the candidate.",
  },
  {
    key: "follow_up_submitted",
    label: "6-10 follow-up submitted",
    description:
      "Creates a first-test attempt with 8 errors and pre-submits every item response so the admin review page is ready.",
  },
  {
    key: "second_test_invitation",
    label: "11+ second test invite",
    description:
      "Creates a first-test attempt with 12 errors and prepares the second-test invitation draft.",
  },
  {
    key: "second_test_pass",
    label: "Second test passed",
    description:
      "Creates a failed first attempt and a passing second attempt for the same candidate.",
  },
] as const;

export const ADMIN_TESTING_LANGUAGES = ["English", "Portuguese"] as const;

export const ADMIN_TESTING_SCENARIO_KEYS = ADMIN_TESTING_SCENARIOS.map(
  (scenario) => scenario.key,
) as [
  (typeof ADMIN_TESTING_SCENARIOS)[number]["key"],
  ...(typeof ADMIN_TESTING_SCENARIOS)[number]["key"][],
];

export type AdminTestingScenarioKey = (typeof ADMIN_TESTING_SCENARIO_KEYS)[number];
export type AdminTestingLanguage = (typeof ADMIN_TESTING_LANGUAGES)[number];

export type AdminTestingScenarioResult = {
  scenarioKey: AdminTestingScenarioKey;
  scenarioLabel: string;
  note?: string;
  candidate: {
    id: string;
    fullName: string;
    email: string;
  };
  attempts: Array<{
    id: string;
    attemptNumber: number;
    versionName: string;
    status: string;
    resultBand: string | null;
    totalErrors: number | null;
  }>;
  emails: Array<{
    id: string;
    status: string;
    templateName: string;
    subject: string;
  }>;
  links: Array<{
    label: string;
    href: string;
  }>;
};

export function getAdminTestingScenarioDefinition(key: AdminTestingScenarioKey) {
  return ADMIN_TESTING_SCENARIOS.find((scenario) => scenario.key === key);
}

export function isAdminTestingEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_ADMIN_TESTING_TOOLS === "true";
}

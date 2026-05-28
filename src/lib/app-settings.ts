import { EditablePublicCopy, buildPublicCopy } from "@/lib/public-copy";
import { prisma } from "@/lib/prisma";

export type CandidateEmailDeliveryMode = "direct" | "admin_forward";

export type EmailSignatureSettings = {
  textBlock: string;
  logoPath: string;
  logoAltText: string;
};

export type AppSettings = {
  branding: {
    systemName: string;
  };
  publicCopy: {
    en: Partial<EditablePublicCopy>;
    pt: Partial<EditablePublicCopy>;
  };
  email: {
    delivery: {
      candidateDeliveryMode: CandidateEmailDeliveryMode;
      candidateForwardInbox: string;
      adminNotificationEmails: string;
    };
    signature: EmailSignatureSettings;
  };
};

const APP_SETTINGS_KEY = "app_settings";

function getDefaultAppSettings(): AppSettings {
  return {
    branding: {
      systemName: "PEDro Test Workflow",
    },
    publicCopy: {
      en: {},
      pt: {},
    },
    email: {
      delivery: {
        candidateDeliveryMode:
          (process.env.CANDIDATE_EMAIL_DELIVERY_MODE ?? "direct").trim().toLowerCase() ===
          "admin_forward"
            ? "admin_forward"
            : "direct",
        candidateForwardInbox: (
          process.env.CANDIDATE_EMAIL_FORWARD_INBOX ?? "sph.pedro@sydney.edu.au"
        ).trim(),
        adminNotificationEmails: (process.env.ADMIN_NOTIFICATION_EMAILS ?? "").trim(),
      },
      signature: {
        textBlock: [
          "Physiotherapy Evidence Database",
          "The University of Sydney",
          "Faculty of Medicine and Health, Sydney School of Public Health, Institute for Musculoskeletal Health",
          "PO Box M179, Missenden Road, 2050, NSW, AUSTRALIA",
          "sph.pedro@sydney.edu.au | www.pedro.org.au | @PEDro_database",
        ].join("\n"),
        logoPath: "",
        logoAltText: "PEDro logo",
      },
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeObjects<T extends Record<string, unknown>>(base: T, patch: unknown): T {
  if (!isRecord(patch)) {
    return base;
  }

  const next: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    const current = next[key];
    if (isRecord(current) && isRecord(value)) {
      next[key] = mergeObjects(current, value);
      continue;
    }

    next[key] = value;
  }

  return next as T;
}

function asTrimmedString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function buildLegacySignatureText(signature: Record<string, unknown>) {
  return [
    signature.organizationLine1,
    signature.organizationLine2,
    signature.organizationLine3,
    signature.organizationLine4,
    [
      signature.emailAddress,
      signature.websiteLabel,
      signature.socialLabel,
    ]
      .map((value) => (typeof value === "string" ? value.trim() : ""))
      .filter(Boolean)
      .join(" | "),
  ]
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter(Boolean)
    .join("\n");
}

function sanitizePublicCopy(value: unknown) {
  if (!isRecord(value)) {
    return {};
  }

  const allowedKeys = new Set<keyof EditablePublicCopy>([
    "firstTestHeading",
    "secondTestHeading",
    "stepRegistrationTitle",
    "stepIdentityTitle",
    "registrationIntro",
    "identityIntro",
    "reusedRegistrationIntro",
    "fullNameLabel",
    "emailLabel",
    "preferredLanguageLabel",
    "countryLabel",
    "organisationLabel",
    "roleTitleLabel",
    "freeTrainingCheckboxLabel",
    "notesLabel",
    "notesPlaceholder",
    "saveRegistrationButton",
    "savingRegistrationButton",
    "continueToTestButton",
    "stepTestTitle",
    "registrationSavedTextTemplate",
    "identitySavedTextTemplate",
    "editRegistrationButton",
    "progressTextTemplate",
    "itemHeader",
    "yesLabel",
    "noLabel",
    "openReferencePdfLabel",
    "itemLabelTemplate",
    "submitAnswersButton",
    "submittingAnswersButton",
    "registrationRequiredError",
    "completeRegistrationError",
    "completeAllItemsErrorTemplate",
    "saveRegistrationError",
    "submitAnswersError",
    "followUpHeading",
    "followUpIntro",
    "followUpResponseLabel",
    "followUpPlaceholder",
    "followUpEmptyError",
    "submitFollowUpButton",
    "submittingFollowUpButton",
    "followUpError",
    "submissionSuccessHeading",
    "submissionSuccessBody",
    "secondSubmissionSuccessHeading",
    "secondSubmissionSuccessBody",
    "followUpSuccessHeading",
    "followUpSuccessBody",
  ]);

  const output: Partial<EditablePublicCopy> = {};
  for (const [key, rawValue] of Object.entries(value)) {
    if (allowedKeys.has(key as keyof EditablePublicCopy) && typeof rawValue === "string") {
      output[key as keyof EditablePublicCopy] = rawValue;
    }
  }

  return output;
}

function sanitizeAppSettings(rawValue: unknown): AppSettings {
  const defaults = getDefaultAppSettings();
  const merged = mergeObjects(defaults as Record<string, unknown>, rawValue) as AppSettings;

  return {
    branding: {
      systemName: asTrimmedString(merged.branding?.systemName, defaults.branding.systemName),
    },
    publicCopy: {
      en: sanitizePublicCopy(merged.publicCopy?.en),
      pt: sanitizePublicCopy(merged.publicCopy?.pt),
    },
    email: {
      delivery: {
        candidateDeliveryMode:
          merged.email?.delivery?.candidateDeliveryMode === "admin_forward"
            ? "admin_forward"
            : "direct",
        candidateForwardInbox: asTrimmedString(
          merged.email?.delivery?.candidateForwardInbox,
          defaults.email.delivery.candidateForwardInbox,
        ),
        adminNotificationEmails: typeof merged.email?.delivery?.adminNotificationEmails === "string"
          ? merged.email.delivery.adminNotificationEmails
          : defaults.email.delivery.adminNotificationEmails,
      },
      signature: {
        textBlock: asTrimmedString(
          merged.email?.signature?.textBlock,
          isRecord(merged.email?.signature)
            ? buildLegacySignatureText(merged.email.signature)
            : defaults.email.signature.textBlock,
        ),
        logoPath:
          typeof merged.email?.signature?.logoPath === "string"
            ? merged.email.signature.logoPath.trim()
            : defaults.email.signature.logoPath,
        logoAltText: asTrimmedString(
          merged.email?.signature?.logoAltText,
          defaults.email.signature.logoAltText,
        ),
      },
    },
  };
}

export async function getAppSettings() {
  try {
    const record = await prisma.systemSetting.findUnique({
      where: { key: APP_SETTINGS_KEY },
    });

    return sanitizeAppSettings(record?.value ?? null);
  } catch {
    return getDefaultAppSettings();
  }
}

export async function updateAppSettings(input: unknown, adminId: string) {
  const sanitized = sanitizeAppSettings(input);

  const saved = await prisma.systemSetting.upsert({
    where: { key: APP_SETTINGS_KEY },
    update: {
      value: sanitized,
      updatedByAdminId: adminId,
    },
    create: {
      key: APP_SETTINGS_KEY,
      value: sanitized,
      updatedByAdminId: adminId,
    },
  });

  return sanitizeAppSettings(saved.value);
}

export async function getResolvedPublicCopy(language?: string | null) {
  const settings = await getAppSettings();
  const overrides = language?.toLowerCase().includes("portugu")
    ? settings.publicCopy.pt
    : settings.publicCopy.en;
  return buildPublicCopy(language, overrides);
}

export async function getBrandingSettings() {
  const settings = await getAppSettings();
  return settings.branding;
}

export async function getEmailSignatureSettings() {
  const settings = await getAppSettings();
  return settings.email.signature;
}

export async function getEmailDeliverySettings() {
  const settings = await getAppSettings();
  return settings.email.delivery;
}

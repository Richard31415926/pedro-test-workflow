import { z } from "zod";

import { ITEMS_PER_PAPER, PAPERS_PER_TEST } from "@/lib/constants";
import {
  RATER_AREA_OPTIONS,
  RATER_DISCOVERY_OPTIONS,
  RATER_POSITION_OPTIONS,
  RATER_TRAINING_PROGRAM_OPTIONS,
} from "@/lib/rater-network";
import { ADMIN_TESTING_LANGUAGES, ADMIN_TESTING_SCENARIO_KEYS } from "@/lib/testing-tools";
import { LINK_MODES } from "@/lib/workflow-links";

export const yesNoAnswerSchema = z.enum(["YES", "NO"]);
export const linkModeSchema = z.enum(LINK_MODES);
const relativeOrAbsoluteUrlSchema = z
  .string()
  .max(2000)
  .refine((value) => value.startsWith("/") || /^https?:\/\//i.test(value), {
    message: "Enter a root-relative path or a full http(s) URL.",
  });

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const adminCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(200),
  email: z.string().email(),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(200)
    .regex(/[a-z]/, "Password must include a lowercase letter.")
    .regex(/[A-Z]/, "Password must include an uppercase letter.")
    .regex(/[0-9]/, "Password must include a number."),
  role: z.enum(["SUPER_ADMIN", "STAFF"]),
});

export const adminUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(200),
  email: z.string().email(),
  password: z
    .string()
    .trim()
    .max(200)
    .optional()
    .transform((value) => (value ? value : undefined))
    .refine(
      (value) =>
        !value ||
        (value.length >= 12 &&
          /[a-z]/.test(value) &&
          /[A-Z]/.test(value) &&
          /[0-9]/.test(value)),
      "Password must be at least 12 characters and include lowercase, uppercase, and numeric characters.",
    ),
  role: z.enum(["SUPER_ADMIN", "STAFF"]),
});

export const adminStatusUpdateSchema = z.object({
  isActive: z.boolean(),
});

export const adminForgotPasswordSchema = z.object({
  email: z.string().email(),
});

export const adminResetPasswordSchema = z
  .object({
    token: z.string().min(20).max(500),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters.")
      .max(200)
      .regex(/[a-z]/, "Password must include a lowercase letter.")
      .regex(/[A-Z]/, "Password must include an uppercase letter.")
      .regex(/[0-9]/, "Password must include a number."),
    confirmPassword: z.string().min(12).max(200),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const candidateCreateSchema = z.object({
  fullName: z.string().min(2).max(200),
  email: z.string().email(),
  preferredLanguage: z.string().max(50).optional().nullable(),
  country: z.string().max(120).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

export const invitationCreateSchema = z.object({
  fullName: z.string().min(2).max(200),
  email: z.string().email(),
  testVersionId: z.string().min(1),
  expiresAt: z.string().datetime().optional().nullable(),
  linkMode: linkModeSchema.optional().default("SECURE"),
});

export const testItemInputSchema = z.object({
  itemNumber: z.number().int().min(1).max(ITEMS_PER_PAPER),
  correctAnswer: yesNoAnswerSchema,
  justificationText: z.string().min(1),
});

export const testPaperInputSchema = z.object({
  paperCode: z.string().min(1).max(100),
  displayName: z.string().min(1).max(200),
  referenceUrl: relativeOrAbsoluteUrlSchema.optional().nullable(),
  sortOrder: z.number().int().min(1),
  items: z.array(testItemInputSchema).max(ITEMS_PER_PAPER).optional().default([]),
});

export const testVersionCreateSchema = z.object({
  name: z.string().min(2).max(200),
  language: z.string().min(2).max(50),
  attemptType: z.enum(["FIRST_TEST", "SECOND_TEST"]),
  description: z.string().max(2000).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  papers: z.array(testPaperInputSchema).max(PAPERS_PER_TEST).optional(),
});

export const testVersionUpdateSchema = testVersionCreateSchema.extend({
  papers: z.array(testPaperInputSchema).max(PAPERS_PER_TEST),
});

export const bulkItemsSchema = z.object({
  items: z.array(
    z.object({
      paperCode: z.string().min(1),
      itemNumber: z.number().int().min(1).max(ITEMS_PER_PAPER),
      correctAnswer: yesNoAnswerSchema,
      justificationText: z.string().min(1),
    }),
  ),
});

export const submissionAnswerSchema = z.object({
  paperCode: z.string().min(1),
  itemNumber: z.number().int().min(1).max(ITEMS_PER_PAPER),
  submittedAnswer: yesNoAnswerSchema,
});

export const submissionSchema = z.object({
  fullName: z.string().min(2).max(200),
  email: z.string().email(),
  answers: z.array(submissionAnswerSchema).min(1),
  website: z.string().max(200).optional().nullable(),
  startedAt: z.number().finite(),
});

export const candidateRegistrationSchema = z.object({
  fullName: z.string().min(2).max(200),
  email: z.string().email(),
  preferredLanguage: z.string().min(2).max(50).optional().nullable(),
  country: z.string().max(120).optional().nullable(),
  organisation: z.string().max(200).optional().nullable(),
  roleTitle: z.string().max(200).optional().nullable(),
  selfReportedFreeTraining: z.boolean().optional().default(false),
  wantsToVolunteer: z.boolean().optional().default(false),
  consentToContact: z.boolean().optional().default(false),
  notes: z.string().max(2000).optional().nullable(),
  website: z.string().max(200).optional().nullable(),
  startedAt: z.number().finite(),
});

export const followUpSubmissionSchema = z.object({
  responses: z.array(
    z.object({
      paperCode: z.string().min(1),
      itemNumber: z.number().int().min(1).max(ITEMS_PER_PAPER),
      responseText: z.string().trim().min(1).max(5000),
      acknowledged: z.boolean().optional().default(true),
    }),
  ).min(1),
  website: z.string().max(200).optional().nullable(),
  startedAt: z.number().finite(),
});

export const emailTemplateUpdateSchema = z.object({
  name: z.string().min(2).max(200),
  subjectTemplate: z.string().min(1),
  bodyTemplate: z.string().min(1),
  isActive: z.boolean().default(true),
});

const editablePublicCopySchema = z.object({
  firstTestHeading: z.string().min(1).max(200),
  secondTestHeading: z.string().min(1).max(200),
  stepRegistrationTitle: z.string().min(1).max(200),
  stepIdentityTitle: z.string().min(1).max(200),
  registrationIntro: z.string().min(1).max(5000),
  identityIntro: z.string().min(1).max(5000),
  reusedRegistrationIntro: z.string().min(1).max(5000),
  fullNameLabel: z.string().min(1).max(200),
  emailLabel: z.string().min(1).max(200),
  preferredLanguageLabel: z.string().min(1).max(200),
  countryLabel: z.string().min(1).max(200),
  organisationLabel: z.string().min(1).max(200),
  roleTitleLabel: z.string().min(1).max(200),
  freeTrainingCheckboxLabel: z.string().min(1).max(300),
  notesLabel: z.string().min(1).max(200),
  notesPlaceholder: z.string().min(1).max(500),
  saveRegistrationButton: z.string().min(1).max(200),
  savingRegistrationButton: z.string().min(1).max(200),
  continueToTestButton: z.string().min(1).max(200),
  stepTestTitle: z.string().min(1).max(200),
  registrationSavedTextTemplate: z.string().min(1).max(500),
  identitySavedTextTemplate: z.string().min(1).max(500),
  editRegistrationButton: z.string().min(1).max(200),
  progressTextTemplate: z.string().min(1).max(500),
  itemHeader: z.string().min(1).max(200),
  yesLabel: z.string().min(1).max(100),
  noLabel: z.string().min(1).max(100),
  openReferencePdfLabel: z.string().min(1).max(200),
  itemLabelTemplate: z.string().min(1).max(200),
  submitAnswersButton: z.string().min(1).max(200),
  submittingAnswersButton: z.string().min(1).max(200),
  registrationRequiredError: z.string().min(1).max(1000),
  completeRegistrationError: z.string().min(1).max(1000),
  completeAllItemsErrorTemplate: z.string().min(1).max(1000),
  saveRegistrationError: z.string().min(1).max(1000),
  submitAnswersError: z.string().min(1).max(1000),
  followUpHeading: z.string().min(1).max(200),
  followUpIntro: z.string().min(1).max(5000),
  followUpResponseLabel: z.string().min(1).max(200),
  followUpPlaceholder: z.string().min(1).max(1000),
  followUpEmptyError: z.string().min(1).max(1000),
  submitFollowUpButton: z.string().min(1).max(200),
  submittingFollowUpButton: z.string().min(1).max(200),
  followUpError: z.string().min(1).max(1000),
  submissionSuccessHeading: z.string().min(1).max(200),
  submissionSuccessBody: z.string().min(1).max(5000),
  secondSubmissionSuccessHeading: z.string().min(1).max(200),
  secondSubmissionSuccessBody: z.string().min(1).max(5000),
  followUpSuccessHeading: z.string().min(1).max(200),
  followUpSuccessBody: z.string().min(1).max(5000),
});

export const appSettingsUpdateSchema = z.object({
  branding: z.object({
    systemName: z.string().min(2).max(200),
  }),
  publicCopy: z.object({
    en: editablePublicCopySchema,
    pt: editablePublicCopySchema,
  }),
  email: z.object({
    delivery: z.object({
      candidateDeliveryMode: z.enum(["direct", "admin_forward"]),
      candidateForwardInbox: z.string().email(),
      adminNotificationEmails: z.string().max(5000),
    }),
    signature: z.object({
      textBlock: z.string().min(1).max(5000),
      logoPath: z.string().max(500),
      logoAltText: z.string().min(1).max(200),
    }),
  }),
});

export const generateEmailSchema = z.object({
  templateKey: z.string().optional(),
  linkMode: linkModeSchema.optional(),
});

export const secondTestRequestSubmissionSchema = z.object({
  website: z.string().max(200).optional().nullable(),
  startedAt: z.number().finite(),
});

export const followUpReviewSchema = z.object({
  adminNotes: z.string().max(5000).optional().nullable(),
});

export const adminTestingScenarioSchema = z.object({
  scenario: z.enum(ADMIN_TESTING_SCENARIO_KEYS),
  language: z.enum(ADMIN_TESTING_LANGUAGES).default("English"),
});

export const volunteerApplicationSchema = z
  .object({
    firstName: z.string().trim().min(1).max(120),
    lastName: z.string().trim().min(1).max(120),
    email: z.string().email(),
    country: z.string().trim().min(1).max(120),
    positionSelections: z
      .array(z.enum(RATER_POSITION_OPTIONS))
      .min(1, "Select at least one role classification."),
    positionOther: z.string().trim().max(200).optional().nullable(),
    discoverySelections: z
      .array(z.enum(RATER_DISCOVERY_OPTIONS))
      .min(1, "Select at least one discovery source."),
    discoveryOther: z.string().trim().max(200).optional().nullable(),
    articlesPerMonth: z.coerce.number().int().min(1).max(100),
    areaPreferences: z
      .array(
        z.object({
          area: z.enum(RATER_AREA_OPTIONS),
          rank: z.number().int().min(1).max(4),
        }),
      )
      .min(1, "Rank at least one preferred physiotherapy area."),
    hasAreaOther: z.boolean(),
    areaOther: z.string().trim().max(200).optional().nullable(),
    trainingProgramLanguage: z.enum(RATER_TRAINING_PROGRAM_OPTIONS),
    hasAdditionalLanguages: z.boolean(),
    additionalLanguages: z.string().trim().max(500).optional().nullable(),
    website: z.string().max(200).optional().nullable(),
    startedAt: z.number().finite(),
  })
  .superRefine((value, context) => {
    if (value.positionSelections.includes("Other") && !value.positionOther?.trim()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["positionOther"],
        message: 'Specify the "Other" position.',
      });
    }

    if (
      (value.discoverySelections.includes("Other") ||
        value.discoverySelections.includes("Promotional event")) &&
      !value.discoveryOther?.trim()
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discoveryOther"],
        message: 'Specify the discovery source when "Promotional event" or "Other" is selected.',
      });
    }

    if (value.hasAreaOther && !value.areaOther?.trim()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["areaOther"],
        message: 'Specify the "Other" physiotherapy area.',
      });
    }

    if (value.hasAdditionalLanguages && !value.additionalLanguages?.trim()) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["additionalLanguages"],
        message: "List the additional languages you can read.",
      });
    }

    const uniqueRanks = new Set(value.areaPreferences.map((item) => item.rank));
    if (uniqueRanks.size !== value.areaPreferences.length) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["areaPreferences"],
        message: "Each physiotherapy area rank must be unique.",
      });
    }

    if (value.areaPreferences.length > 4) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["areaPreferences"],
        message: "Rank a maximum of 4 physiotherapy areas.",
      });
    }
  });

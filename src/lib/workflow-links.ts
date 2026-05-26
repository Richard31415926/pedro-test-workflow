import { TestAttemptType } from "@prisma/client";

import { buildAppUrl } from "@/lib/utils";

export const LINK_MODES = ["SECURE", "STANDARD"] as const;

export type LinkMode = (typeof LINK_MODES)[number];

export const DEFAULT_LINK_MODE: LinkMode = "SECURE";

export function parseLinkMode(value: unknown): LinkMode {
  return value === "STANDARD" ? "STANDARD" : DEFAULT_LINK_MODE;
}

export function linkModeLabel(mode: LinkMode) {
  return mode === "STANDARD" ? "Standard link" : "Secure link";
}

export function linkModeDescription(mode: LinkMode) {
  return mode === "STANDARD"
    ? "Stable public URL that stays the same for this workflow record."
    : "Random token URL that is harder to guess and easier to treat as private.";
}

function getSubmissionBasePath(attemptType: TestAttemptType) {
  return attemptType === TestAttemptType.SECOND_TEST ? "second-test" : "submission";
}

export function buildTestVersionAccessPath(testVersion: {
  id: string;
  attemptType: TestAttemptType;
}) {
  const basePath = getSubmissionBasePath(testVersion.attemptType);
  return `/${basePath}/version/${testVersion.id}`;
}

export function buildTestVersionAccessUrl(testVersion: {
  id: string;
  attemptType: TestAttemptType;
}) {
  return buildAppUrl(buildTestVersionAccessPath(testVersion));
}

export function buildInvitationAccessPath(
  invitation: {
    id: string;
    token: string;
    attemptType: TestAttemptType;
  },
  linkMode: LinkMode,
) {
  const basePath = getSubmissionBasePath(invitation.attemptType);
  return linkMode === "STANDARD"
    ? `/${basePath}/standard/${invitation.id}`
    : `/${basePath}/${invitation.token}`;
}

export function buildInvitationAccessUrl(
  invitation: {
    id: string;
    token: string;
    attemptType: TestAttemptType;
  },
  linkMode: LinkMode,
) {
  return buildAppUrl(buildInvitationAccessPath(invitation, linkMode));
}

export function buildFollowUpAccessPath(
  request: {
    id: string;
    token: string;
  },
  linkMode: LinkMode,
) {
  return linkMode === "STANDARD"
    ? `/follow-up/standard/${request.id}`
    : `/follow-up/${request.token}`;
}

export function buildFollowUpAccessUrl(
  request: {
    id: string;
    token: string;
  },
  linkMode: LinkMode,
) {
  return buildAppUrl(buildFollowUpAccessPath(request, linkMode));
}

export function buildVolunteerApplicationAccessPath(invitation: {
  token: string;
}) {
  return `/volunteer/${invitation.token}`;
}

export function buildVolunteerApplicationAccessUrl(invitation: {
  token: string;
}) {
  return buildAppUrl(buildVolunteerApplicationAccessPath(invitation));
}

export function buildVolunteerOptOutPath(invitation: {
  token: string;
}) {
  return `/volunteer/${invitation.token}/opt-out`;
}

export function buildVolunteerOptOutUrl(invitation: {
  token: string;
}) {
  return buildAppUrl(buildVolunteerOptOutPath(invitation));
}

export function buildSecondTestRequestPath(attempt: {
  secondTestRequestToken: string;
}) {
  return `/second-test-request/${attempt.secondTestRequestToken}`;
}

export function buildSecondTestRequestUrl(attempt: {
  secondTestRequestToken: string;
}) {
  return buildAppUrl(buildSecondTestRequestPath(attempt));
}

export function templateSupportsLinkMode(templateBody: string | null | undefined) {
  if (!templateBody) {
    return false;
  }

  return (
    templateBody.includes("{{follow_up_link}}") || templateBody.includes("{{second_test_link}}")
  );
}

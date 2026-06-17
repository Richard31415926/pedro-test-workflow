export const SESSION_COOKIE_NAME = "pedro_admin_session";
export const CSRF_COOKIE_NAME = "pedro_csrf_token";
export const CSRF_HEADER_NAME = "x-csrf-token";
export const CSRF_FIELD_NAME = "csrfToken";
export const MAX_TEST_ATTEMPTS = 2;
export const PAPERS_PER_TEST = 5;
export const ITEMS_PER_PAPER = 11;

export const EMAIL_TEMPLATE_KEYS = {
  passDirect: "pass_direct",
  passDirectFree: "pass_direct_free",
  passAfterFollowUp: "pass_after_follow_up",
  passAfterFollowUpFree: "pass_after_follow_up_free",
  followUpRequired: "follow_up_required",
  retryOffered: "retry_offered",
  secondTestInvitation: "second_test_invitation",
  secondTestFailed: "second_test_failed",
  certificateIssued: "certificate_issued",
  raterInvitation: "rater_invitation",
  raterInvitationFree: "rater_invitation_free",
} as const;

export const EMAIL_TEMPLATE_PLACEHOLDERS = [
  "{{candidate_name}}",
  "{{error_count}}",
  "{{attempt_type}}",
  "{{certificate_date}}",
  "{{first_test_link}}",
  "{{second_test_link}}",
  "{{second_test_request_link}}",
  "{{follow_up_link}}",
  "{{rater_survey_link}}",
  "{{incorrect_items}}",
  "{{result_band}}",
];

export const DEFAULT_CERTIFICATE_REASON =
  "PEDro scale training program\n(including passing the PEDro scale accuracy test)";

import assert from "node:assert/strict";
import fs from "node:fs";

import { PrismaClient } from "@prisma/client";

import { clearAdminLoginThrottle, hashPassword } from "../../src/lib/auth";
import { EMAIL_TEMPLATE_KEYS } from "../../src/lib/constants";
import { buildPublicCopy } from "../../src/lib/public-copy";
import { requestAdminPasswordReset, resetAdminPassword } from "../../src/lib/services/admin-password-resets";

const prisma = new PrismaClient();

const BASE_URL = "http://localhost:3000";
const MAILPIT_API_URL = process.env.MAILPIT_API_URL ?? ["http://mailpit:8025", "api", "v1"].join("/");
const INTERNAL_JOB_SECRET = process.env.INTERNAL_JOB_SECRET ?? "";
const ORIGIN = BASE_URL;
const DEFAULT_TIMEOUT_MS = 90_000;
const POLL_INTERVAL_MS = 1_000;

type CookieJar = Map<string, string>;

type MailpitMessageSummary = {
  ID: string;
  Subject: string;
  To: Array<{ Name: string; Address: string }>;
  Created: string;
};

type MailpitMessageDetail = MailpitMessageSummary & {
  Text: string;
  HTML: string;
};

function logStep(message: string) {
  console.log(`\n[verify] ${message}`);
}

function parseSetCookie(value: string) {
  const [pair] = value.split(";", 1);
  const separatorIndex = pair.indexOf("=");
  if (separatorIndex <= 0) return null;

  return {
    name: pair.slice(0, separatorIndex).trim(),
    value: pair.slice(separatorIndex + 1).trim(),
  };
}

function applyResponseCookies(response: Response, jar: CookieJar) {
  const getSetCookie = (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie;
  const setCookies = typeof getSetCookie === "function" ? getSetCookie.call(response.headers) : [];

  for (const cookie of setCookies) {
    const parsed = parseSetCookie(cookie);
    if (!parsed) continue;
    jar.set(parsed.name, parsed.value);
  }
}

function buildCookieHeader(jar?: CookieJar) {
  if (!jar || jar.size === 0) return undefined;
  return Array.from(jar.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}

async function fetchWithJar(
  path: string,
  options?: RequestInit & {
    jar?: CookieJar;
    expectedStatus?: number | number[];
    asText?: boolean;
  },
) {
  const jar = options?.jar;
  const headers = new Headers(options?.headers);
  const cookieHeader = buildCookieHeader(jar);
  if (cookieHeader) {
    headers.set("cookie", cookieHeader);
  }

  const response = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    redirect: options?.redirect ?? "manual",
  });

  if (jar) {
    applyResponseCookies(response, jar);
  }

  const expectedStatuses = Array.isArray(options?.expectedStatus)
    ? options?.expectedStatus
    : options?.expectedStatus !== undefined
      ? [options.expectedStatus]
      : [200];

  if (!expectedStatuses.includes(response.status)) {
    const body = await response.text();
    throw new Error(
      `Unexpected status for ${path}: expected ${expectedStatuses.join(" or ")}, received ${response.status}. Body: ${body.slice(0, 500)}`,
    );
  }

  if (options?.asText) {
    return { response, body: await response.text() };
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return { response, body: await response.json() };
  }

  return { response, body: await response.text() };
}

async function waitFor<T>(
  label: string,
  predicate: () => Promise<T | null | undefined>,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  intervalMs = POLL_INTERVAL_MS,
) {
  const started = Date.now();
  while (Date.now() - started <= timeoutMs) {
    const result = await predicate();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(`Timed out waiting for ${label}.`);
}

async function getMailpitMessages() {
  const response = await fetch(`${MAILPIT_API_URL}/messages`);
  assert.equal(response.status, 200, "Mailpit message list should be reachable.");
  const payload = (await response.json()) as { messages: MailpitMessageSummary[] };
  return payload.messages ?? [];
}

async function getMailpitMessage(id: string) {
  const response = await fetch(`${MAILPIT_API_URL}/message/${id}`);
  assert.equal(response.status, 200, `Mailpit message ${id} should be reachable.`);
  return (await response.json()) as MailpitMessageDetail;
}

async function waitForMail(
  label: string,
  previousIds: Set<string>,
  predicate: (message: MailpitMessageDetail) => boolean,
) {
  return waitFor(label, async () => {
    const messages = await getMailpitMessages();
    for (const summary of messages) {
      if (previousIds.has(summary.ID)) continue;
      const detail = await getMailpitMessage(summary.ID);
      if (predicate(detail)) {
        return detail;
      }
    }
    return null;
  });
}

function buildUniqueEmail(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

function normalizeHtmlForAssertions(value: string) {
  return value.replace(/<!-- -->/g, "");
}

async function buildAnswerPayload(testVersionId: string, wrongAnswers = 0) {
  const version = await prisma.testVersion.findUniqueOrThrow({
    where: { id: testVersionId },
    include: {
      papers: {
        orderBy: { sortOrder: "asc" },
        include: {
          items: {
            orderBy: { itemNumber: "asc" },
          },
        },
      },
    },
  });

  let remainingWrong = wrongAnswers;
  return version.papers.flatMap((paper) =>
    paper.items.map((item) => {
      const shouldFlip = remainingWrong > 0;
      if (shouldFlip) remainingWrong -= 1;

      return {
        paperCode: paper.paperCode,
        itemNumber: item.itemNumber,
        submittedAnswer: shouldFlip ? (item.correctAnswer === "YES" ? "NO" : "YES") : item.correctAnswer,
      };
    }),
  );
}

async function getActiveVersionIds() {
  const versions = await prisma.testVersion.findMany({
    where: { isActive: true },
    orderBy: [{ language: "asc" }, { attemptType: "asc" }],
  });

  const map = new Map<string, string>();
  for (const version of versions) {
    map.set(`${version.language}:${version.attemptType}`, version.id);
  }

  return {
    englishFirst: map.get("English:FIRST_TEST")!,
    englishSecond: map.get("English:SECOND_TEST")!,
    portugueseFirst: map.get("Portuguese:FIRST_TEST")!,
    portugueseSecond: map.get("Portuguese:SECOND_TEST")!,
  };
}

async function loginAdmin(email: string, password: string) {
  const jar: CookieJar = new Map();
  const { body } = await fetchWithJar("/api/admin/auth/login", {
    method: "POST",
    jar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ email, password }),
  });

  assert.equal(typeof body, "object");
  assert.ok(jar.has("pedro_admin_session"), "Admin login should issue a session cookie.");
  return jar;
}

async function fetchAdminPage(path: string, jar: CookieJar) {
  return fetchWithJar(path, { jar, expectedStatus: 200, asText: true });
}

async function verifyManualAndResources() {
  logStep("Checking delivery structure and relocated business resources");

  const requiredPaths = [
    "resources/workbooks/File to check PEDro accuracy tests_English.xlsx",
    "resources/workbooks/File to check PEDro accuracy tests_Portuguese.xlsx",
    "resources/certificates/PEDro training certificate template final.docx",
    "resources/email/email messages for accuracy test results.docx",
  ];

  for (const filePath of requiredPaths) {
    assert.ok(fs.existsSync(filePath), `Expected file to exist: ${filePath}`);
  }

  const oldRootPaths = [
    "File to check PEDro accuracy tests_English.xlsx",
    "File to check PEDro accuracy tests_Portuguese.xlsx",
    "PEDro training certificate template final.docx",
  ];

  for (const filePath of oldRootPaths) {
    assert.equal(fs.existsSync(filePath), false, `Expected root cleanup to remove ${filePath}`);
  }
}

async function verifyCorePages(adminJar: CookieJar) {
  logStep("Checking admin pages, public pages, and embedded article PDFs");

  await fetchWithJar("/admin/login", { expectedStatus: 200, asText: true });

  const adminPaths = [
    "/admin",
    "/admin/candidates",
    "/admin/certificates",
    "/admin/volunteers",
    "/admin/test-versions",
    "/admin/email-templates",
    "/admin/settings",
    "/admin/admins",
    "/admin/testing",
    "/admin/forgot-password",
  ];

  for (const path of adminPaths) {
    await fetchAdminPage(path, adminJar);
  }

  const { body: rawCandidatesHtml } = await fetchAdminPage("/admin/candidates", adminJar);
  const candidatesHtml = normalizeHtmlForAssertions(rawCandidatesHtml);
  assert.match(candidatesHtml, /Select all/i);
  assert.match(candidatesHtml, /Displaying \d+-\d+ of \d+/i);

  const candidateCount = await prisma.candidate.count();
  if (candidateCount > 20) {
    const { body: rawPageTwoHtml } = await fetchAdminPage("/admin/candidates?page=2", adminJar);
    const pageTwoHtml = normalizeHtmlForAssertions(rawPageTwoHtml);
    assert.match(pageTwoHtml, /Displaying 21-\d+ of \d+/i);
  }

  const { body: ratersHtml } = await fetchAdminPage("/admin/volunteers", adminJar);
  assert.doesNotMatch(ratersHtml, /FileMaker sync/i);

  const versionIds = await getActiveVersionIds();
  const publicPaths = [
    `/submission/version/${versionIds.englishFirst}`,
    `/second-test/version/${versionIds.englishSecond}`,
    `/submission/version/${versionIds.portugueseFirst}`,
    `/second-test/version/${versionIds.portugueseSecond}`,
  ];

  for (const path of publicPaths) {
    const { body } = await fetchWithJar(path, { expectedStatus: 200, asText: true });
    assert.match(body, /PEDro .* accuracy test|teste de acurácia/i);
  }

  const papers = await prisma.testPaper.findMany({
    where: {
      testVersion: {
        isActive: true,
      },
    },
    orderBy: [{ testVersion: { language: "asc" } }, { sortOrder: "asc" }],
    select: {
      referenceUrl: true,
    },
  });

  const urls = papers.map((paper) => paper.referenceUrl).filter((value): value is string => Boolean(value));
  assert.equal(urls.length >= 20, true, "Expected active test papers to expose PDF links.");

  for (const url of urls) {
    const target = url.startsWith("http") ? url : `${BASE_URL}${url}`;
    const response = await fetch(target);
    assert.equal(response.status, 200, `Expected PDF link to resolve: ${target}`);
  }
}

async function verifyAdminSecurityAndManagement(adminJar: CookieJar) {
  logStep("Checking admin session rules, login throttle, creation, edit, deactivation, and password reset");

  const firstJar = await loginAdmin("admin@example.com", "ChangeMe123!");
  const secondJar = await loginAdmin("admin@example.com", "ChangeMe123!");

  await fetchWithJar("/api/admin/settings", { jar: secondJar, expectedStatus: 200 });
  await fetchWithJar("/api/admin/settings", { jar: firstJar, expectedStatus: [302, 307, 401] });

  adminJar = secondJar;

  const tempEmail = buildUniqueEmail("qa-admin");
  const tempPassword = "QaPassword123";
  const tempUpdatedPassword = "QaPassword456";

  const { body: createdAdmin } = await fetchWithJar("/api/admin/admins", {
    method: "POST",
    jar: adminJar,
    expectedStatus: [200, 201],
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({
      fullName: "QA Staff Admin",
      email: tempEmail,
      password: tempPassword,
      role: "STAFF",
    }),
  });

  assert.equal(createdAdmin.email, tempEmail);

  await fetchWithJar(`/api/admin/admins/${createdAdmin.id}`, {
    method: "PATCH",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({
      fullName: "QA Edited Staff Admin",
      email: tempEmail,
      password: tempUpdatedPassword,
      role: "STAFF",
    }),
  });

  const staffJar = await loginAdmin(tempEmail, tempUpdatedPassword);
  await fetchWithJar("/admin/settings", { jar: staffJar, expectedStatus: [302, 307] });
  await fetchWithJar("/api/admin/settings", { jar: staffJar, expectedStatus: [302, 307, 401, 403] });

  await fetchWithJar(`/api/admin/admins/${createdAdmin.id}/status`, {
    method: "PATCH",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ isActive: false }),
  });

  await fetchWithJar("/api/admin/auth/login", {
    method: "POST",
    expectedStatus: 401,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ email: tempEmail, password: tempUpdatedPassword }),
  });

  await fetchWithJar(`/api/admin/admins/${createdAdmin.id}/status`, {
    method: "PATCH",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ isActive: true }),
  });

  const throttleEmail = buildUniqueEmail("qa-throttle");
  const throttlePassword = `ThrottlePass${crypto.randomUUID().replace(/-/g, "")}`;
  const passwordHash = await hashPassword(throttlePassword);
  await prisma.admin.create({
    data: {
      email: throttleEmail,
      fullName: "QA Throttle Admin",
      passwordHash,
      role: "STAFF",
    },
  });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    await fetchWithJar("/api/admin/auth/login", {
      method: "POST",
      expectedStatus: 401,
      headers: {
        "content-type": "application/json",
        origin: ORIGIN,
      },
      body: JSON.stringify({ email: throttleEmail, password: "WrongPassword123" }),
    });
  }

  await fetchWithJar("/api/admin/auth/login", {
    method: "POST",
    expectedStatus: 429,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ email: throttleEmail, password: "WrongPassword123" }),
  });

  await clearAdminLoginThrottle(throttleEmail, null);

  const mailBeforeReset = new Set((await getMailpitMessages()).map((message) => message.ID));
  await requestAdminPasswordReset(tempEmail);
  const resetMail = await waitForMail(
    "password reset email",
    mailBeforeReset,
    (message) =>
      message.Subject.includes("password reset") &&
      message.To.some((recipient) => recipient.Address === tempEmail),
  );

  const tokenMatch = resetMail.Text.match(/token=([A-Za-z0-9_-]+)/);
  assert.ok(tokenMatch, "Password reset email should contain a reset token.");
  await resetAdminPassword(tokenMatch![1], "QaResetPassword123");

  await loginAdmin(tempEmail, "QaResetPassword123");

  await fetchWithJar("/api/admin/admins", {
    method: "POST",
    jar: adminJar,
    expectedStatus: 403,
    headers: {
      "content-type": "application/json",
      origin: "https://evil.example.com",
    },
    body: JSON.stringify({
      fullName: "Blocked By Origin",
      email: buildUniqueEmail("blocked-origin"),
      password: "BlockedOrigin123",
      role: "STAFF",
    }),
  });

  return adminJar;
}

async function verifySettings(adminJar: CookieJar) {
  logStep("Checking settings retrieval and update");

  const { body: original } = await fetchWithJar("/api/admin/settings", {
    jar: adminJar,
    expectedStatus: 200,
  });

  const updated = JSON.parse(
    JSON.stringify({
      ...original,
      publicCopy: {
        en: buildPublicCopy("English", original.publicCopy?.en),
        pt: buildPublicCopy("Portuguese", original.publicCopy?.pt),
      },
    }),
  );
  updated.publicCopy.en.submissionSuccessHeading = "Submission received (QA)";
  updated.email.delivery.candidateForwardInbox = "pedro-demo@example.test";
  updated.email.delivery.adminNotificationEmails = "pedro-admin@example.test";

  await fetchWithJar("/api/admin/settings", {
    method: "PUT",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify(updated),
  });

  const { body: changed } = await fetchWithJar("/api/admin/settings", {
    jar: adminJar,
    expectedStatus: 200,
  });
  assert.equal(changed.publicCopy.en.submissionSuccessHeading, "Submission received (QA)");

  const restored = JSON.parse(
    JSON.stringify({
      ...original,
      publicCopy: {
        en: buildPublicCopy("English", original.publicCopy?.en),
        pt: buildPublicCopy("Portuguese", original.publicCopy?.pt),
      },
    }),
  );
  restored.email.delivery.candidateForwardInbox = "pedro-demo@example.test";
  restored.email.delivery.adminNotificationEmails = "pedro-admin@example.test";

  await fetchWithJar("/api/admin/settings", {
    method: "PUT",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify(restored),
  });
}

async function verifyAdminTestingApi(adminJar: CookieJar) {
  logStep("Checking admin testing scenario generation");

  const { body: result } = await fetchWithJar("/api/admin/testing/scenarios", {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({
      scenario: "follow_up_pending",
      language: "Portuguese",
    }),
  });

  assert.ok(result.candidate?.id, "Testing API should return a candidate id.");
  assert.ok(result.attempts?.[0]?.id, "Testing API should return at least one attempt.");
  assert.ok(
    result.links?.some(
      (entry: { label: string; href: string }) =>
        /follow-up public link/i.test(entry.label) && Boolean(entry.href),
    ),
    "Testing API should return a public follow-up link.",
  );
}

async function verifyPassFlow(adminJar: CookieJar, versionId: string) {
  logStep("Checking 0-5 pass flow, certificate generation, rater invitation, volunteer submission, and CSV export");

  const email = buildUniqueEmail("qa-pass");
  const fullName = `QA Pass ${Date.now()}`;
  const baselineMailIds = new Set((await getMailpitMessages()).map((message) => message.ID));

  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      fullName,
      email,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const answers = await buildAnswerPayload(versionId, 0);
  await fetchWithJar(`/api/public/submission/version/${versionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      fullName,
      email,
      answers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const candidate = await waitFor("pass candidate creation", () =>
    prisma.candidate.findUnique({
      where: { email },
      include: {
        profile: true,
        attempts: {
          orderBy: { createdAt: "desc" },
          include: {
            issuedCertificate: true,
          },
        },
        emails: {
          orderBy: { createdAt: "desc" },
          include: { template: true },
        },
      },
    }),
  );

  const passedAttempt = await waitFor("pass attempt completion", async () => {
    const latest = await prisma.testAttempt.findFirst({
      where: { candidateId: candidate.id },
      orderBy: { createdAt: "desc" },
      include: { issuedCertificate: true },
    });
    if (latest?.status === "PASSED" && latest.issuedCertificate) {
      return latest;
    }
    return null;
  });

  const passDraft = await waitFor("pass email draft", async () => {
    const latest = await prisma.emailMessage.findFirst({
      where: {
        candidateId: candidate.id,
        testAttemptId: passedAttempt.id,
        template: {
          templateKey: EMAIL_TEMPLATE_KEYS.passDirect,
        },
      },
      orderBy: { createdAt: "desc" },
      include: { template: true },
    });
    return latest?.status === "DRAFT" ? latest : null;
  });

  await fetchWithJar(`/api/admin/emails/${passDraft.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      origin: ORIGIN,
    },
  });

  await waitFor("pass email sent", async () => {
    const latest = await prisma.emailMessage.findUnique({
      where: { id: passDraft.id },
    });
    return latest?.status === "SENT" ? latest : null;
  });

  await waitForMail(
    "pass outcome email",
    baselineMailIds,
    (message) =>
      message.Subject.includes("PEDro - Accuracy test result") &&
      message.To.some((recipient) => recipient.Address === "pedro-demo@example.test"),
  );

  const { body: raterDraftResult } = await fetchWithJar(`/api/admin/candidates/${candidate.id}/generate-rater-invitation`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({
      templateKey: EMAIL_TEMPLATE_KEYS.raterInvitation,
    }),
  });
  assert.ok(raterDraftResult.id, "Rater invitation draft should be created.");

  await fetchWithJar(`/api/admin/emails/${raterDraftResult.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      origin: ORIGIN,
    },
  });

  const invitation = await waitFor("volunteer invitation", () =>
    prisma.volunteerInvitation.findFirst({
      where: { candidateId: candidate.id },
      orderBy: { createdAt: "desc" },
    }),
  );

  await fetchWithJar(`/volunteer/${invitation.token}`, { expectedStatus: 200, asText: true });

  await fetchWithJar(`/api/public/volunteer/${invitation.token}`, {
    method: "POST",
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      firstName: "QA",
      lastName: "Volunteer",
      email,
      country: "Australia",
      positionSelections: ["Physiotherapist"],
      positionOther: null,
      discoverySelections: ["PEDro website"],
      discoveryOther: null,
      articlesPerMonth: 3,
      areaPreferences: [
        { area: "Sports", rank: 1 },
        { area: "Musculoskeletal", rank: 2 },
      ],
      hasAreaOther: false,
      areaOther: null,
      trainingProgramLanguage: "English",
      hasAdditionalLanguages: true,
      additionalLanguages: "Portuguese",
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const application = await waitFor("volunteer application", () =>
    prisma.volunteerApplication.findFirst({
      where: { candidateId: candidate.id },
      orderBy: { createdAt: "desc" },
    }),
  );

  const volunteerExport = await fetchWithJar(`/api/admin/volunteers/${application.id}/export`, {
    jar: adminJar,
    expectedStatus: 200,
    asText: true,
  });
  assert.match(volunteerExport.body, /^NameFirst,NameLast,Type,Email,Status,Area,Languages,Amount per month,Country/m);
  assert.match(volunteerExport.body, /Volunteer/);

  const selectedSummary = await fetchAdminPage(`/admin/candidates/selected?ids=${candidate.id}`, adminJar);
  assert.match(selectedSummary.body, new RegExp(fullName));

  const candidateExport = await fetchWithJar(`/api/admin/candidates/export?ids=${candidate.id}`, {
    jar: adminJar,
    expectedStatus: 200,
    asText: true,
  });
  assert.match(candidateExport.body, /^Full name,Email,Registered language,/m);
  assert.match(candidateExport.body, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

  const certificatePage = await fetchAdminPage(`/admin/certificates?q=${encodeURIComponent(fullName)}`, adminJar);
  assert.match(certificatePage.body, new RegExp(fullName));

  return { candidate, attempt: passedAttempt, invitation, application };
}

async function verifyFollowUpFlow(adminJar: CookieJar, versionId: string) {
  logStep("Checking 6-10 follow-up flow through approval and pass completion");

  const email = buildUniqueEmail("qa-followup");
  const fullName = `QA FollowUp ${Date.now()}`;
  const baselineMailIds = new Set((await getMailpitMessages()).map((message) => message.ID));

  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName,
      email,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const answers = await buildAnswerPayload(versionId, 7);
  await fetchWithJar(`/api/public/submission/version/${versionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName,
      email,
      answers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const candidate = await waitFor("follow-up candidate", () =>
    prisma.candidate.findUnique({ where: { email } }),
  );

  const attempt = await waitFor("follow-up pending attempt", () =>
    prisma.testAttempt.findFirst({
      where: { candidateId: candidate.id, status: "FOLLOW_UP_PENDING" },
      include: {
        answers: true,
        followUpRequests: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  );

  const draft = await waitFor("follow-up draft", () =>
    prisma.emailMessage.findFirst({
      where: {
        candidateId: candidate.id,
        testAttemptId: attempt.id,
        template: { templateKey: EMAIL_TEMPLATE_KEYS.followUpRequired },
      },
      include: { template: true },
      orderBy: { createdAt: "desc" },
    }),
  );

  await fetchWithJar(`/api/admin/emails/${draft.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });

  const request = await waitFor("follow-up request token", () =>
    prisma.followUpRequest.findFirst({
      where: { testAttemptId: attempt.id },
      include: { responses: true },
    }),
  );

  await fetchWithJar(`/follow-up/${request.token}`, { expectedStatus: 200, asText: true });

  const wrongAnswers = await prisma.attemptAnswer.findMany({
    where: {
      testAttemptId: attempt.id,
      isCorrect: false,
    },
    include: {
      testPaper: true,
    },
    orderBy: [{ testPaper: { sortOrder: "asc" } }, { itemNumber: "asc" }],
  });
  assert.equal(wrongAnswers.length, 7);

  await fetchWithJar(`/api/public/follow-up/${request.token}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      responses: wrongAnswers.map((answer) => ({
        paperCode: answer.testPaper.paperCode,
        itemNumber: answer.itemNumber,
        responseText: `QA follow-up response for ${answer.testPaper.paperCode} item ${answer.itemNumber}.`,
        acknowledged: true,
      })),
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  await waitForMail(
    "follow-up candidate email",
    baselineMailIds,
    (message) =>
      message.Subject.includes("follow-up required") &&
      message.To.some((recipient) => recipient.Address === "pedro-demo@example.test"),
  );

  await waitFor("follow-up submission", () =>
    prisma.followUpRequest.findUnique({
      where: { id: request.id },
      include: { responses: true },
    }).then((current) => (current && current.status === "SUBMITTED" && current.responses.length > 0 ? current : null)),
  );

  await fetchWithJar(`/api/admin/follow-ups/${request.id}/approve`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({
      adminNotes: "QA approved follow-up.",
    }),
  });

  const approvedAttempt = await waitFor("approved follow-up pass", () =>
    prisma.testAttempt.findUnique({
      where: { id: attempt.id },
      include: { issuedCertificate: true },
    }).then((current) => (current?.status === "PASSED" && current.issuedCertificate ? current : null)),
  );

  const passAfterFollowUpDraft = await waitFor("pass-after-follow-up draft", () =>
    prisma.emailMessage.findFirst({
      where: {
        candidateId: candidate.id,
        testAttemptId: approvedAttempt.id,
        template: {
          templateKey: {
            in: [
              EMAIL_TEMPLATE_KEYS.passAfterFollowUp,
              EMAIL_TEMPLATE_KEYS.passAfterFollowUpFree,
              EMAIL_TEMPLATE_KEYS.passDirect,
              EMAIL_TEMPLATE_KEYS.passDirectFree,
            ],
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }).then((emailMessage) => (emailMessage?.status === "DRAFT" ? emailMessage : null)),
  );

  await fetchWithJar(`/api/admin/emails/${passAfterFollowUpDraft.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });
}

async function verifySecondTestFlow(adminJar: CookieJar, firstVersionId: string, secondVersionId: string) {
  logStep("Checking 11+ flow, second-test request, second-test invitation, and second attempt");

  const email = buildUniqueEmail("qa-second");
  const fullName = `QA Second ${Date.now()}`;
  const baselineMailIds = new Set((await getMailpitMessages()).map((message) => message.ID));

  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName,
      email,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const firstAnswers = await buildAnswerPayload(firstVersionId, 12);
  await fetchWithJar(`/api/public/submission/version/${firstVersionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName,
      email,
      answers: firstAnswers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const candidate = await waitFor("11+ candidate", () =>
    prisma.candidate.findUnique({ where: { email } }),
  );

  const failedAttempt = await waitFor("11+ failed attempt", () =>
    prisma.testAttempt.findFirst({
      where: {
        candidateId: candidate.id,
        attemptNumber: 1,
        status: "FAILED",
      },
      orderBy: { createdAt: "desc" },
    }).then((attempt) => (attempt?.secondTestRequestToken ? attempt : null)),
  );

  const retryDraft = await waitFor("retry draft", () =>
    prisma.emailMessage.findFirst({
      where: {
        candidateId: candidate.id,
        testAttemptId: failedAttempt.id,
        template: { templateKey: EMAIL_TEMPLATE_KEYS.retryOffered },
      },
      orderBy: { createdAt: "desc" },
    }).then((draft) => (draft?.status === "DRAFT" ? draft : null)),
  );

  await fetchWithJar(`/api/admin/emails/${retryDraft.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });

  await fetchWithJar(`/second-test-request/${failedAttempt.secondTestRequestToken}`, {
    expectedStatus: 200,
    asText: true,
  });

  await fetchWithJar(`/api/public/second-test-request/${failedAttempt.secondTestRequestToken}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  await waitForMail(
    "second-test request admin notification",
    baselineMailIds,
    (message) => message.Subject.includes("second test requested") && message.Text.includes(fullName),
  );

  await fetchWithJar(`/api/admin/attempts/${failedAttempt.id}/create-second-test`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });

  const invitation = await waitFor("second-test invitation", () =>
    prisma.invitation.findFirst({
      where: {
        candidateId: candidate.id,
        attemptNumber: 2,
      },
      orderBy: { createdAt: "desc" },
    }),
  );

  const secondDraft = await waitFor("second-test draft", () =>
    prisma.emailMessage.findFirst({
      where: {
        candidateId: candidate.id,
        testAttemptId: failedAttempt.id,
        template: { templateKey: EMAIL_TEMPLATE_KEYS.secondTestInvitation },
      },
      orderBy: { createdAt: "desc" },
    }).then((draft) => (draft?.status === "DRAFT" ? draft : null)),
  );

  await fetchWithJar(`/api/admin/emails/${secondDraft.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });

  assert.ok(invitation.token, "Second-test invitation should include a token.");

  const secondAnswers = await buildAnswerPayload(secondVersionId, 0);
  await fetchWithJar(`/api/public/second-test/version/${secondVersionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName,
      email,
      answers: secondAnswers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  await waitFor("second attempt passed", () =>
    prisma.testAttempt.findFirst({
      where: {
        candidateId: candidate.id,
        attemptNumber: 2,
      },
      include: { issuedCertificate: true },
      orderBy: { createdAt: "desc" },
    }).then((attempt) => (attempt?.status === "PASSED" && attempt.issuedCertificate ? attempt : null)),
  );
}

async function triggerReminderJob() {
  const { body } = await fetchWithJar("/api/internal/jobs/process-reminders", {
    method: "POST",
    expectedStatus: 200,
    headers: {
      authorization: `Bearer ${INTERNAL_JOB_SECRET}`,
    },
  });

  assert.ok(body.jobId, "Reminder job should return a job id.");

  await waitFor("reminder background job completion", () =>
    prisma.backgroundJob.findUnique({
      where: { id: body.jobId as string },
    }).then((job) => (job && (job.status === "COMPLETED" || job.status === "FAILED") ? job : null)),
  );
}

async function verifyReminderFlows(adminJar: CookieJar, firstVersionId: string) {
  logStep("Checking 3-week reminder jobs for follow-up, volunteer invitation, and second-test due cases");

  const baselineMailIds = new Set((await getMailpitMessages()).map((message) => message.ID));

  const followEmail = buildUniqueEmail("qa-reminder-followup");
  const followName = `QA Reminder FollowUp ${Date.now()}`;
  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: followName,
      email: followEmail,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });
  const followAnswers = await buildAnswerPayload(firstVersionId, 7);
  await fetchWithJar(`/api/public/submission/version/${firstVersionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: followName,
      email: followEmail,
      answers: followAnswers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const followCandidate = await waitFor("follow-up reminder candidate", () =>
    prisma.candidate.findUnique({ where: { email: followEmail } }),
  );
  const followAttempt = await waitFor("follow-up reminder attempt", () =>
    prisma.testAttempt.findFirst({
      where: { candidateId: followCandidate.id, status: "FOLLOW_UP_PENDING" },
      orderBy: { createdAt: "desc" },
    }),
  );
  const followRequest = await waitFor("follow-up reminder request", () =>
    prisma.followUpRequest.findFirst({
      where: { testAttemptId: followAttempt.id },
      orderBy: { createdAt: "desc" },
    }),
  );
  const agedFollowDate = new Date(Date.now() - 22 * 24 * 60 * 60 * 1000);
  await prisma.followUpRequest.update({
    where: { id: followRequest.id },
    data: {
      createdAt: agedFollowDate,
      reminderSentAt: null,
      reminderCount: 0,
    },
  });

  const volunteerEmail = buildUniqueEmail("qa-reminder-volunteer");
  const volunteerName = `QA Reminder Volunteer ${Date.now()}`;
  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: volunteerName,
      email: volunteerEmail,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });
  const volunteerAnswers = await buildAnswerPayload(firstVersionId, 0);
  await fetchWithJar(`/api/public/submission/version/${firstVersionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: volunteerName,
      email: volunteerEmail,
      answers: volunteerAnswers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });

  const volunteerCandidate = await waitFor("volunteer reminder candidate", () =>
    prisma.candidate.findUnique({ where: { email: volunteerEmail } }),
  );
  const volunteerAttempt = await waitFor("volunteer pass attempt", () =>
    prisma.testAttempt.findFirst({
      where: { candidateId: volunteerCandidate.id, status: "PASSED" },
      orderBy: { createdAt: "desc" },
    }),
  );
  const { body: volunteerDraftResult } = await fetchWithJar(`/api/admin/candidates/${volunteerCandidate.id}/generate-rater-invitation`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: {
      "content-type": "application/json",
      origin: ORIGIN,
    },
    body: JSON.stringify({ templateKey: EMAIL_TEMPLATE_KEYS.raterInvitation }),
  });
  await fetchWithJar(`/api/admin/emails/${volunteerDraftResult.id}/approve-and-send`, {
    method: "POST",
    jar: adminJar,
    expectedStatus: 200,
    headers: { origin: ORIGIN },
  });
  await waitFor("volunteer invitation email sent", () =>
    prisma.emailMessage.findUnique({ where: { id: volunteerDraftResult.id as string } }).then((message) =>
      message?.status === "SENT" ? message : null,
    ),
  );
  const volunteerInvite = await waitFor("volunteer invitation for reminder", () =>
    prisma.volunteerInvitation.findFirst({
      where: { candidateId: volunteerCandidate.id },
      orderBy: { createdAt: "desc" },
    }),
  );
  const agedSentAt = new Date(Date.now() - 22 * 24 * 60 * 60 * 1000);
  await prisma.emailMessage.update({
    where: { id: volunteerDraftResult.id as string },
    data: {
      sentAt: agedSentAt,
    },
  });
  await prisma.volunteerInvitation.update({
    where: { id: volunteerInvite.id },
    data: {
      reminderSentAt: null,
      reminderCount: 0,
      createdAt: agedSentAt,
    },
  });

  const secondEmail = buildUniqueEmail("qa-reminder-second");
  const secondName = `QA Reminder Second ${Date.now()}`;
  await fetchWithJar("/api/public/registrations", {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: secondName,
      email: secondEmail,
      preferredLanguage: "English",
      country: "Australia",
      organisation: "PEDro QA",
      roleTitle: "Tester",
      selfReportedFreeTraining: false,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });
  const secondAnswers = await buildAnswerPayload(firstVersionId, 12);
  await fetchWithJar(`/api/public/submission/version/${firstVersionId}`, {
    method: "POST",
    expectedStatus: 200,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fullName: secondName,
      email: secondEmail,
      answers: secondAnswers,
      website: "",
      startedAt: Date.now() - 6_000,
    }),
  });
  const secondCandidate = await waitFor("second reminder candidate", () =>
    prisma.candidate.findUnique({ where: { email: secondEmail } }),
  );
  const secondAttempt = await waitFor("second reminder failed attempt", () =>
    prisma.testAttempt.findFirst({
      where: { candidateId: secondCandidate.id, status: "FAILED", attemptNumber: 1 },
      orderBy: { createdAt: "desc" },
    }).then((attempt) => (attempt?.secondTestRequestToken ? attempt : null)),
  );
  await prisma.testAttempt.update({
    where: { id: secondAttempt.id },
    data: {
      createdAt: agedSentAt,
      secondTestReminderSentAt: null,
      secondTestReminderCount: 0,
    },
  });

  await triggerReminderJob();

  await waitFor("follow-up reminder sent", () =>
    prisma.followUpRequest.findUnique({ where: { id: followRequest.id } }).then((request) =>
      request?.reminderSentAt ? request : null,
    ),
  );
  await waitFor("volunteer reminder sent", () =>
    prisma.volunteerInvitation.findUnique({ where: { id: volunteerInvite.id } }).then((invite) =>
      invite?.reminderSentAt ? invite : null,
    ),
  );
  await waitFor("second-test admin reminder sent", () =>
    prisma.testAttempt.findUnique({ where: { id: secondAttempt.id } }).then((attempt) =>
      attempt?.secondTestReminderSentAt ? attempt : null,
    ),
  );

  await waitForMail(
    "follow-up reminder email",
    baselineMailIds,
    (message) => message.Subject.includes("Reminder to complete your follow-up form"),
  );
  await waitForMail(
    "volunteer reminder email",
    baselineMailIds,
    (message) => message.Subject.includes("Reminder to complete your rater network application"),
  );
  await waitForMail(
    "second-test admin reminder email",
    baselineMailIds,
    (message) => message.Subject.includes("second test is now due"),
  );
}

async function main() {
  try {
    logStep("Starting local demo verification");

    assert.ok(INTERNAL_JOB_SECRET, "INTERNAL_JOB_SECRET must be set inside the demo app container.");

    await verifyManualAndResources();

    const adminJar = await loginAdmin("admin@example.com", "ChangeMe123!");

    await verifyCorePages(adminJar);
    const verifiedAdminJar = await verifyAdminSecurityAndManagement(adminJar);
    await verifyAdminTestingApi(verifiedAdminJar);

    const versionIds = await getActiveVersionIds();

    await verifySettings(verifiedAdminJar);
    await verifyPassFlow(verifiedAdminJar, versionIds.englishFirst);
    await verifyFollowUpFlow(verifiedAdminJar, versionIds.englishFirst);
    await verifySecondTestFlow(verifiedAdminJar, versionIds.englishFirst, versionIds.englishSecond);
    await verifyReminderFlows(verifiedAdminJar, versionIds.englishFirst);

    logStep("All automated verification checks completed successfully.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\n[verify] FAILED");
  console.error(error);
  process.exitCode = 1;
});

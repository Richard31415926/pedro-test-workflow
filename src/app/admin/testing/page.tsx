import { TestAttemptType } from "@prisma/client";

import { AdminShell } from "@/components/admin-shell";
import { TestingScenarioPanel } from "@/components/testing-scenario-panel";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isAdminTestingEnabled } from "@/lib/testing-tools";
import { buildTestVersionAccessPath } from "@/lib/workflow-links";

export default async function AdminTestingPage() {
  const admin = await requireAdmin();
  const enabled = isAdminTestingEnabled();

  async function findPreferredVersion(attemptType: TestAttemptType, language: string) {
    return prisma.testVersion.findFirst({
      where: {
        attemptType,
        language,
        isActive: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  const [englishFirstVersion, englishSecondVersion, portugueseFirstVersion, portugueseSecondVersion] = enabled
    ? await Promise.all([
        findPreferredVersion(TestAttemptType.FIRST_TEST, "English"),
        findPreferredVersion(TestAttemptType.SECOND_TEST, "English"),
        findPreferredVersion(TestAttemptType.FIRST_TEST, "Portuguese"),
        findPreferredVersion(TestAttemptType.SECOND_TEST, "Portuguese"),
      ])
    : [null, null, null, null];

  const fixedLinks = [
    englishFirstVersion
      ? {
          label: `English first test (${englishFirstVersion.name})`,
          href: buildTestVersionAccessPath({
            id: englishFirstVersion.id,
            attemptType: TestAttemptType.FIRST_TEST,
          }),
        }
      : null,
    englishSecondVersion
      ? {
          label: `English second test (${englishSecondVersion.name})`,
          href: buildTestVersionAccessPath({
            id: englishSecondVersion.id,
            attemptType: TestAttemptType.SECOND_TEST,
          }),
        }
      : null,
    portugueseFirstVersion
      ? {
          label: `Portuguese first test (${portugueseFirstVersion.name})`,
          href: buildTestVersionAccessPath({
            id: portugueseFirstVersion.id,
            attemptType: TestAttemptType.FIRST_TEST,
          }),
        }
      : null,
    portugueseSecondVersion
      ? {
          label: `Portuguese second test (${portugueseSecondVersion.name})`,
          href: buildTestVersionAccessPath({
            id: portugueseSecondVersion.id,
            attemptType: TestAttemptType.SECOND_TEST,
          }),
        }
      : null,
  ].filter((value): value is NonNullable<typeof value> => Boolean(value));

  return (
    <AdminShell admin={admin} currentPath="/admin/testing">
      <div className="page-header">
        <div>
          <h2>Testing</h2>
          <p>
            Internal QA helpers for quickly generating real workflow states without manually filling
            every PEDro answer sheet.
          </p>
        </div>
      </div>

      {!enabled ? (
        <div className="alert">
          Admin testing tools are disabled. Enable them in production with{" "}
          <span className="mono">ENABLE_ADMIN_TESTING_TOOLS=true</span>.
        </div>
      ) : (
        <TestingScenarioPanel fixedLinks={fixedLinks} />
      )}
    </AdminShell>
  );
}

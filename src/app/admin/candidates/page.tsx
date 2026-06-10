import Link from "next/link";

import { AdminShell } from "@/components/admin-shell";
import { SelectAllCheckbox } from "@/components/select-all-checkbox";
import { StatusBadge } from "@/components/status-badge";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/utils";

const PAGE_SIZE = 20;

const SORTABLE_COLUMNS = [
  "name",
  "email",
  "language",
  "attempts",
  "freeTraining",
  "registered",
  "latestStatus",
  "latestBand",
  "emailStatus",
  "updated",
] as const;

type SortKey = (typeof SORTABLE_COLUMNS)[number];
type SortDirection = "asc" | "desc";

function parseSortKey(value: string | string[] | undefined): SortKey {
  return SORTABLE_COLUMNS.includes(value as SortKey) ? (value as SortKey) : "updated";
}

function parseSortDirection(value: string | string[] | undefined): SortDirection {
  return value === "asc" || value === "desc" ? value : "desc";
}

function parsePage(value: string | string[] | undefined) {
  const parsed = Number.parseInt(Array.isArray(value) ? value[0] ?? "" : value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function compareNullableStrings(left: string | null | undefined, right: string | null | undefined) {
  return (left ?? "").localeCompare(right ?? "", undefined, { sensitivity: "base" });
}

function buildQueryString(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    searchParams.set(key, String(value));
  }
  return searchParams.toString();
}

function sortCandidates<
  T extends {
    fullName: string;
    email: string;
    preferredLanguage: string | null;
    updatedAt: Date;
    _count: { attempts: number };
    profile: { selfReportedFreeTraining: boolean } | null;
    attempts: Array<{ status: string | null; resultBand: string | null }>;
    emails: Array<{ status: string | null }>;
    firstRegistrationAt: Date | null;
  },
>(candidates: T[], sort: SortKey, direction: SortDirection) {
  const factor = direction === "asc" ? 1 : -1;

  return [...candidates].sort((left, right) => {
    const leftAttempt = left.attempts[0];
    const rightAttempt = right.attempts[0];
    const leftEmail = left.emails[0];
    const rightEmail = right.emails[0];

    let result = 0;
    switch (sort) {
      case "name":
        result = left.fullName.localeCompare(right.fullName, undefined, { sensitivity: "base" });
        break;
      case "email":
        result = left.email.localeCompare(right.email, undefined, { sensitivity: "base" });
        break;
      case "language":
        result = compareNullableStrings(left.preferredLanguage, right.preferredLanguage);
        break;
      case "attempts":
        result = left._count.attempts - right._count.attempts;
        break;
      case "freeTraining":
        result = Number(left.profile?.selfReportedFreeTraining ?? false) - Number(right.profile?.selfReportedFreeTraining ?? false);
        break;
      case "registered":
        result = (left.firstRegistrationAt?.getTime() ?? 0) - (right.firstRegistrationAt?.getTime() ?? 0);
        break;
      case "latestStatus":
        result = compareNullableStrings(leftAttempt?.status, rightAttempt?.status);
        break;
      case "latestBand":
        result = compareNullableStrings(leftAttempt?.resultBand, rightAttempt?.resultBand);
        break;
      case "emailStatus":
        result = compareNullableStrings(leftEmail?.status, rightEmail?.status);
        break;
      case "updated":
      default:
        result = left.updatedAt.getTime() - right.updatedAt.getTime();
        break;
    }

    if (result === 0) {
      return left.fullName.localeCompare(right.fullName, undefined, { sensitivity: "base" }) * factor;
    }

    return result * factor;
  });
}

function SortHeader({
  label,
  sortKey,
  activeSort,
  activeDirection,
  query,
  page,
}: {
  label: string;
  sortKey: SortKey;
  activeSort: SortKey;
  activeDirection: SortDirection;
  query: string;
  page: number;
}) {
  const nextDirection: SortDirection =
    activeSort === sortKey && activeDirection === "asc" ? "desc" : "asc";
  const isActive = activeSort === sortKey;
  const descriptor = isActive ? (activeDirection === "asc" ? " ↑" : " ↓") : "";

  return (
    <Link
      className={`table-sort-link${isActive ? " active" : ""}`}
      href={`/admin/candidates?${buildQueryString({
        q: query,
        page,
        sort: sortKey,
        dir: nextDirection,
      })}`}
    >
      {label}
      {descriptor}
    </Link>
  );
}

function PaginationBar({
  query,
  page,
  total,
  sort,
  dir,
}: {
  query: string;
  page: number;
  total: number;
  sort: SortKey;
  dir: SortDirection;
}) {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const start = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const end = total === 0 ? 0 : Math.min(currentPage * PAGE_SIZE, total);

  return (
    <div className="pagination-bar">
      <span className="muted">
        Displaying {start}-{end} of {total}
      </span>
      <div className="actions">
        <Link
          aria-disabled={currentPage <= 1}
          className={`button-secondary${currentPage <= 1 ? " disabled-link" : ""}`}
          href={
            currentPage <= 1
              ? "#"
              : `/admin/candidates?${buildQueryString({
                  q: query,
                  page: currentPage - 1,
                  sort,
                  dir,
                })}`
          }
        >
          Previous
        </Link>
        <Link
          aria-disabled={currentPage >= pageCount}
          className={`button-secondary${currentPage >= pageCount ? " disabled-link" : ""}`}
          href={
            currentPage >= pageCount
              ? "#"
              : `/admin/candidates?${buildQueryString({
                  q: query,
                  page: currentPage + 1,
                  sort,
                  dir,
                })}`
          }
        >
          Next
        </Link>
      </div>
    </div>
  );
}

export default async function CandidatesPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const params = (await searchParams) ?? {};
  const query = typeof params.q === "string" ? params.q : "";
  const sort = parseSortKey(params.sort);
  const dir = parseSortDirection(params.dir);
  const page = parsePage(params.page);

  const candidates = await prisma.candidate.findMany({
    where: query
      ? {
          OR: [
            { fullName: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { preferredLanguage: { contains: query, mode: "insensitive" } },
            { country: { contains: query, mode: "insensitive" } },
            { profile: { is: { organisation: { contains: query, mode: "insensitive" } } } },
            { profile: { is: { roleTitle: { contains: query, mode: "insensitive" } } } },
          ],
        }
      : undefined,
    include: {
      profile: true,
      _count: {
        select: {
          attempts: true,
        },
      },
      emails: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      attempts: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const withDerivedValues = candidates.map((candidate) => ({
    ...candidate,
    firstRegistrationAt: candidate.profile?.submittedAt ?? null,
  }));
  const sortedCandidates = sortCandidates(withDerivedValues, sort, dir);
  const total = sortedCandidates.length;
  const startIndex = (page - 1) * PAGE_SIZE;
  const pageCandidates = sortedCandidates.slice(startIndex, startIndex + PAGE_SIZE);

  return (
    <AdminShell admin={admin} currentPath="/admin/candidates">
      <div className="page-header">
        <div>
          <h2>Candidates</h2>
          <p style={{ maxWidth: "none", whiteSpace: "nowrap" }}>
            Search PEDro candidates, review registration details, and export test status.
          </p>
        </div>
      </div>

      <section className="surface section">
        <form className="actions" method="get">
          <input
            name="q"
            defaultValue={query}
            placeholder="Search by name, email, language, country, organisation, or role"
            style={{ minWidth: 320 }}
          />
          <input name="sort" type="hidden" value={sort} />
          <input name="dir" type="hidden" value={dir} />
          <button className="button-secondary" type="submit">
            Search
          </button>
        </form>
      </section>

      <section className="surface section" style={{ marginTop: 18 }}>
        <form action="/api/admin/candidates/export" method="get">
          <div className="actions" style={{ alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div className="actions">
              <button
                className="button-secondary"
                type="submit"
                formAction="/admin/candidates/selected"
                formMethod="get"
              >
                View selected summary
              </button>
              <button className="button-secondary" type="submit">
                Download selected CSV
              </button>
            </div>
            <div className="muted">Use the table header checkbox to select all candidates on this page.</div>
          </div>
          <PaginationBar query={query} page={page} total={total} sort={sort} dir={dir} />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>
                    <div className="actions" style={{ gap: 8 }}>
                      <SelectAllCheckbox ariaLabel="Select all candidates on this page" checkboxName="ids" />
                      <span>Select all</span>
                    </div>
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Name" page={page} query={query} sortKey="name" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Email" page={page} query={query} sortKey="email" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Registered language" page={page} query={query} sortKey="language" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Attempts" page={page} query={query} sortKey="attempts" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Free PEDro training" page={page} query={query} sortKey="freeTraining" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="First registration" page={page} query={query} sortKey="registered" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Latest test status" page={page} query={query} sortKey="latestStatus" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Latest band" page={page} query={query} sortKey="latestBand" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Email status" page={page} query={query} sortKey="emailStatus" />
                  </th>
                  <th>
                    <SortHeader activeDirection={dir} activeSort={sort} label="Updated" page={page} query={query} sortKey="updated" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageCandidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td>
                      <input
                        aria-label={`Select ${candidate.fullName}`}
                        name="ids"
                        type="checkbox"
                        value={candidate.id}
                      />
                    </td>
                    <td>
                      <Link href={`/admin/candidates/${candidate.id}`}>{candidate.fullName}</Link>
                    </td>
                    <td>{candidate.email}</td>
                    <td>{candidate.preferredLanguage ?? "—"}</td>
                    <td>{candidate._count.attempts}</td>
                    <td>
                      {candidate.profile
                        ? candidate.profile.selfReportedFreeTraining
                          ? "Yes"
                          : "No"
                        : "—"}
                    </td>
                    <td>{candidate.profile ? formatDateTime(candidate.profile.submittedAt) : "—"}</td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.status ?? null} />
                    </td>
                    <td>
                      <StatusBadge value={candidate.attempts[0]?.resultBand ?? null} />
                    </td>
                    <td>
                      <StatusBadge value={candidate.emails[0]?.status ?? null} />
                    </td>
                    <td>{formatDateTime(candidate.updatedAt)}</td>
                  </tr>
                ))}
                {pageCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="muted">
                      No candidates matched the current search.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <PaginationBar query={query} page={page} total={total} sort={sort} dir={dir} />
        </form>
      </section>
    </AdminShell>
  );
}

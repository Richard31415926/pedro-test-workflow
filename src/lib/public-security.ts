import { prisma } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 30 * 60 * 1000;
const DEFAULT_MIN_COMPLETION_MS = 2500;

function buildThrottleKey(routeKey: string, ipAddress: string | null) {
  return `${routeKey}|${ipAddress ?? "unknown"}`;
}

export function getPublicClientIp(headers: Headers) {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0]?.trim() || null;
  }

  const realIp = headers.get("x-real-ip");
  return realIp?.trim() || null;
}

export async function assertPublicRequestAllowed(params: {
  routeKey: string;
  ipAddress: string | null;
  maxRequests: number;
  windowMs?: number;
  blockMs?: number;
}) {
  const now = new Date();
  const windowMs = params.windowMs ?? WINDOW_MS;
  const blockMs = params.blockMs ?? BLOCK_MS;
  const key = buildThrottleKey(params.routeKey, params.ipAddress);

  const blockedUntilCandidate = new Date(now.getTime() + blockMs);
  const [record] = await prisma.$queryRaw<
    Array<{ request_count: number; blocked_until: Date | null }>
  >`
    INSERT INTO public_request_throttles (
      "key",
      "request_count",
      "window_started_at",
      "last_request_at",
      "created_at",
      "updated_at"
    )
    VALUES (${key}, 1, ${now}, ${now}, ${now}, ${now})
    ON CONFLICT ("key") DO UPDATE
    SET
      "request_count" = CASE
        WHEN EXTRACT(EPOCH FROM (${now} - public_request_throttles."window_started_at")) * 1000 <= ${windowMs}
          THEN public_request_throttles."request_count" + 1
        ELSE 1
      END,
      "window_started_at" = CASE
        WHEN EXTRACT(EPOCH FROM (${now} - public_request_throttles."window_started_at")) * 1000 <= ${windowMs}
          THEN public_request_throttles."window_started_at"
        ELSE ${now}
      END,
      "last_request_at" = ${now},
      "blocked_until" = CASE
        WHEN public_request_throttles."blocked_until" IS NOT NULL
          AND public_request_throttles."blocked_until" > ${now}
          THEN public_request_throttles."blocked_until"
        WHEN CASE
          WHEN EXTRACT(EPOCH FROM (${now} - public_request_throttles."window_started_at")) * 1000 <= ${windowMs}
            THEN public_request_throttles."request_count" + 1
          ELSE 1
        END > ${params.maxRequests}
          THEN ${blockedUntilCandidate}
        ELSE NULL
      END,
      "updated_at" = ${now}
    RETURNING "request_count", "blocked_until";
  `;

  if (record?.blocked_until && record.blocked_until > now) {
    throw new Error("Too many requests. Please try again later.");
  }
}

export function assertHumanSubmission(params: {
  honeypot?: string | null;
  startedAt?: number | null;
  minCompletionMs?: number;
}) {
  if ((params.honeypot ?? "").trim().length > 0) {
    throw new Error("Suspicious automated submission rejected.");
  }

  const startedAt = Number(params.startedAt);
  if (!Number.isFinite(startedAt) || startedAt <= 0) {
    throw new Error("Invalid submission metadata.");
  }

  const elapsed = Date.now() - startedAt;
  if (elapsed < (params.minCompletionMs ?? DEFAULT_MIN_COMPLETION_MS)) {
    throw new Error("Form was submitted too quickly. Please review your answers and try again.");
  }
}

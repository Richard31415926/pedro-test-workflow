type StatusTone = "success" | "warning" | "danger" | "neutral";

export function formatStatusValue(value: string) {
  switch (value) {
    case "ZERO_TO_FIVE":
      return "0-5 errors";
    case "SIX_TO_TEN":
      return "6-10 errors";
    case "ELEVEN_PLUS":
      return "11+ errors";
    default:
      return value.replaceAll("_", " ");
  }
}

function toneForValue(value: string): StatusTone {
  if (["PASSED", "APPROVED", "SENT", "ACTIVE", "ZERO_TO_FIVE", "SYNCED"].includes(value)) {
    return "success";
  }

  if (
    [
      "FOLLOW_UP_PENDING",
      "FOLLOW_UP_SUBMITTED",
      "READY_FOR_CERTIFICATE",
      "DRAFT",
      "SIX_TO_TEN",
      "USED",
      "REGISTERED",
      "CONTACT_PENDING",
      "SUBMITTED",
      "PENDING",
      "NOT_CONFIGURED",
    ].includes(value)
  ) {
    return "warning";
  }

  if (
    ["FAILED", "REJECTED", "ELEVEN_PLUS", "REVOKED", "EXPIRED", "ARCHIVED"].includes(value)
  ) {
    return "danger";
  }

  return "neutral";
}

export function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) {
    return <span className="badge neutral">—</span>;
  }

  const tone = toneForValue(value);
  return <span className={`badge ${tone}`}>{formatStatusValue(value)}</span>;
}

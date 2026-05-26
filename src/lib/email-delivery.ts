import "server-only";

import { CandidateEmailDeliveryMode, getEmailDeliverySettings } from "@/lib/app-settings";

export type { CandidateEmailDeliveryMode } from "@/lib/app-settings";

export async function getCandidateEmailDeliveryMode(): Promise<CandidateEmailDeliveryMode> {
  const settings = await getEmailDeliverySettings();
  return settings.candidateDeliveryMode;
}

export async function getCandidateEmailForwardInbox() {
  const settings = await getEmailDeliverySettings();
  return settings.candidateForwardInbox.trim();
}

export async function getCandidateEmailDeliveryLabel(mode?: CandidateEmailDeliveryMode) {
  const resolvedMode = mode ?? (await getCandidateEmailDeliveryMode());
  return resolvedMode === "admin_forward" ? "Send to forwarding inbox" : "Approve and send";
}

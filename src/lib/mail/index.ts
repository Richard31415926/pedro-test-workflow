import "server-only";

import { getMailConfig } from "@/lib/mail/config";
import { MailProvider } from "@/lib/mail/types";
import { MailpitProvider } from "@/lib/mail/providers/mailpit-provider";
import { ResendProvider } from "@/lib/mail/providers/resend-provider";

let providerInstance: MailProvider | null = null;

export function getMailProvider(): MailProvider {
  if (providerInstance) {
    return providerInstance;
  }

  const config = getMailConfig();

  providerInstance =
    config.provider === "mailpit"
      ? new MailpitProvider(config)
      : new ResendProvider(config);

  return providerInstance;
}

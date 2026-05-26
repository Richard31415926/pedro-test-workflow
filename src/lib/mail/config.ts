import { MailProviderName } from "@/lib/mail/types";

type MailConfig =
  | {
      provider: "mailpit";
      from: string;
      smtp: {
        host: string;
        port: number;
        secure: boolean;
        ignoreTLS: boolean;
        user?: string;
        pass?: string;
      };
    }
  | {
      provider: "resend";
      from: string;
      apiKey: string;
    };

function getRequiredEnv(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function getBooleanEnv(name: string, defaultValue: boolean) {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  return value === "true";
}

function getProviderName(): MailProviderName {
  const value = (process.env.MAIL_PROVIDER ?? "mailpit").trim().toLowerCase();

  if (value !== "mailpit" && value !== "resend") {
    throw new Error(`Unsupported MAIL_PROVIDER "${value}". Expected "mailpit" or "resend".`);
  }

  return value;
}

export function getMailConfig(): MailConfig {
  const provider = getProviderName();

  if (provider === "mailpit") {
    return {
      provider,
      from: getRequiredEnv("MAIL_FROM"),
      smtp: {
        host: process.env.SMTP_HOST?.trim() || "localhost",
        port: Number.parseInt(process.env.SMTP_PORT ?? "1025", 10),
        secure: getBooleanEnv("SMTP_SECURE", false),
        ignoreTLS: getBooleanEnv("SMTP_IGNORE_TLS", true),
        user: process.env.SMTP_USER?.trim() || undefined,
        pass: process.env.SMTP_PASS?.trim() || undefined,
      },
    };
  }

  return {
    provider,
    apiKey: getRequiredEnv("RESEND_API_KEY"),
    from: process.env.RESEND_FROM?.trim() || getRequiredEnv("MAIL_FROM"),
  };
}

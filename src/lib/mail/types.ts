export type MailProviderName = "mailpit" | "resend";

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type SendMailInput = {
  from: string;
  to: string[];
  subject: string;
  text: string;
  html: string;
  attachments?: MailAttachment[];
};

export type SendMailResult = {
  provider: MailProviderName;
  messageId?: string;
  accepted?: string[];
  rejected?: string[];
  raw?: unknown;
};

export interface MailProvider {
  readonly name: MailProviderName;
  send(input: SendMailInput): Promise<SendMailResult>;
}

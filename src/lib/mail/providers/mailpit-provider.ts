import nodemailer from "nodemailer";

import { MailProvider, SendMailInput } from "@/lib/mail/types";

type MailpitProviderOptions = {
  from: string;
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    ignoreTLS: boolean;
    user?: string;
    pass?: string;
  };
};

export class MailpitProvider implements MailProvider {
  readonly name = "mailpit" as const;

  private readonly transporter;
  private readonly from: string;

  constructor(options: MailpitProviderOptions) {
    this.from = options.from;
    this.transporter = nodemailer.createTransport({
      host: options.smtp.host,
      port: options.smtp.port,
      secure: options.smtp.secure,
      ignoreTLS: options.smtp.ignoreTLS,
      auth: options.smtp.user
        ? {
            user: options.smtp.user,
            pass: options.smtp.pass ?? "",
          }
        : undefined,
    });
  }

  async send(input: SendMailInput) {
    const result = await this.transporter.sendMail({
      from: input.from || this.from,
      to: input.to.join(", "),
      subject: input.subject,
      text: input.text,
      html: input.html,
      attachments: input.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content,
        contentType: attachment.contentType,
      })),
    });

    return {
      provider: this.name,
      messageId: result.messageId,
      accepted: result.accepted.map(String),
      rejected: result.rejected.map(String),
      raw: {
        response: result.response,
      },
    };
  }
}

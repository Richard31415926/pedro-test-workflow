import { Resend } from "resend";

import { MailProvider, SendMailInput } from "@/lib/mail/types";

type ResendProviderOptions = {
  apiKey: string;
  from: string;
};

export class ResendProvider implements MailProvider {
  readonly name = "resend" as const;

  private readonly client: Resend;
  private readonly from: string;

  constructor(options: ResendProviderOptions) {
    this.client = new Resend(options.apiKey);
    this.from = options.from;
  }

  async send(input: SendMailInput) {
    const { data, error } = await this.client.emails.send({
      from: input.from || this.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
      attachments: input.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content.toString("base64"),
      })),
    });

    if (error) {
      throw new Error(`Resend send failed: ${error.message}`);
    }

    return {
      provider: this.name,
      messageId: data?.id,
      accepted: input.to,
      rejected: [],
      raw: data,
    };
  }
}

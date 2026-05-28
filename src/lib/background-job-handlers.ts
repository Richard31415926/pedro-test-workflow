import { BackgroundJob, BackgroundJobType } from "@prisma/client";

import {
  parseBackgroundJobPayload,
} from "@/lib/background-jobs";
import { withJobLock } from "@/lib/jobs";
import {
  processFollowUpReminders,
  processSecondTestAdminReminders,
} from "@/lib/services/attempt-reminders";
import { generateCertificateForAttempt } from "@/lib/services/certificate";
import { deliverAdminNotificationNow } from "@/lib/services/admin-notifications";
import { createEmailDraftForAttempt, sendEmailMessageNow } from "@/lib/services/email";
import { processVolunteerInvitationReminders } from "@/lib/services/volunteer-applications";

export async function runBackgroundJob(job: BackgroundJob) {
  switch (job.type) {
    case BackgroundJobType.PROCESS_PASS_OUTCOME: {
      const payload = parseBackgroundJobPayload(job as BackgroundJob & { type: "PROCESS_PASS_OUTCOME" });
      await generateCertificateForAttempt(
        payload.attemptId,
        payload.actorId ?? undefined,
        payload.reason ?? undefined,
      );
      await createEmailDraftForAttempt(payload.attemptId, payload.actorId ?? undefined);
      return;
    }

    case BackgroundJobType.SEND_EMAIL_MESSAGE: {
      const payload = parseBackgroundJobPayload(job as BackgroundJob & { type: "SEND_EMAIL_MESSAGE" });
      await sendEmailMessageNow(payload.messageId, payload.adminId);
      return;
    }

    case BackgroundJobType.SEND_ADMIN_NOTIFICATION: {
      const payload = parseBackgroundJobPayload(
        job as BackgroundJob & { type: "SEND_ADMIN_NOTIFICATION" },
      );
      await deliverAdminNotificationNow(payload);
      return;
    }

    case BackgroundJobType.PROCESS_REMINDERS: {
      await withJobLock("reminder-processing", 1000 * 60 * 10, async () => {
        await Promise.all([
          processFollowUpReminders(),
          processVolunteerInvitationReminders(),
          processSecondTestAdminReminders(),
        ]);
      });
      return;
    }

    default: {
      const unreachableJob: never = job.type;
      throw new Error(`Unhandled background job type: ${unreachableJob}`);
    }
  }
}

ALTER TABLE "volunteer_invitations"
ADD COLUMN "opted_out_at" TIMESTAMP(3),
ADD COLUMN "reminder_sent_at" TIMESTAMP(3),
ADD COLUMN "reminder_count" INTEGER NOT NULL DEFAULT 0;

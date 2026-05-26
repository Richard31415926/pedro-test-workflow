-- AlterTable
ALTER TABLE "follow_up_requests" ADD COLUMN     "reminder_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "reminder_sent_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "test_attempts" ADD COLUMN     "second_test_reminder_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "second_test_reminder_sent_at" TIMESTAMP(3);

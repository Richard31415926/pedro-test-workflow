-- CreateEnum
CREATE TYPE "VolunteerInvitationStatus" AS ENUM ('ACTIVE', 'SUBMITTED', 'EXPIRED', 'REVOKED');

-- CreateEnum
CREATE TYPE "FileMakerSyncStatus" AS ENUM ('NOT_CONFIGURED', 'PENDING', 'SYNCED', 'FAILED');

-- CreateTable
CREATE TABLE "volunteer_invitations" (
    "id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "source_attempt_id" TEXT,
    "token" TEXT NOT NULL,
    "status" "VolunteerInvitationStatus" NOT NULL DEFAULT 'ACTIVE',
    "submitted_at" TIMESTAMP(3),
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "volunteer_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "volunteer_applications" (
    "id" TEXT NOT NULL,
    "volunteer_invitation_id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "position_selections" JSONB NOT NULL,
    "position_other" TEXT,
    "discovery_selections" JSONB NOT NULL,
    "discovery_other" TEXT,
    "articles_per_month" INTEGER NOT NULL,
    "area_preferences" JSONB NOT NULL,
    "area_other" TEXT,
    "training_program_language" TEXT NOT NULL,
    "has_additional_languages" BOOLEAN NOT NULL,
    "additional_languages" TEXT,
    "filemaker_sync_status" "FileMakerSyncStatus" NOT NULL DEFAULT 'NOT_CONFIGURED',
    "filemaker_record_id" TEXT,
    "filemaker_payload" JSONB,
    "filemaker_error" TEXT,
    "filemaker_synced_at" TIMESTAMP(3),
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "volunteer_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_invitations_token_key" ON "volunteer_invitations"("token");

-- CreateIndex
CREATE INDEX "volunteer_invitations_status_created_at_idx" ON "volunteer_invitations"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_invitations_candidate_id_key" ON "volunteer_invitations"("candidate_id");

-- CreateIndex
CREATE UNIQUE INDEX "volunteer_applications_volunteer_invitation_id_key" ON "volunteer_applications"("volunteer_invitation_id");

-- CreateIndex
CREATE INDEX "volunteer_applications_filemaker_sync_status_submitted_at_idx" ON "volunteer_applications"("filemaker_sync_status", "submitted_at");

-- AddForeignKey
ALTER TABLE "volunteer_invitations" ADD CONSTRAINT "volunteer_invitations_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_invitations" ADD CONSTRAINT "volunteer_invitations_source_attempt_id_fkey" FOREIGN KEY ("source_attempt_id") REFERENCES "test_attempts"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_applications" ADD CONSTRAINT "volunteer_applications_volunteer_invitation_id_fkey" FOREIGN KEY ("volunteer_invitation_id") REFERENCES "volunteer_invitations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "volunteer_applications" ADD CONSTRAINT "volunteer_applications_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

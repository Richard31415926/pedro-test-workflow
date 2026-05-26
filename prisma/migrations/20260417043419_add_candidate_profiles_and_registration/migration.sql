-- CreateEnum
CREATE TYPE "CandidateProfileStatus" AS ENUM ('REGISTERED', 'CONTACT_PENDING', 'ACTIVE', 'ARCHIVED');

-- CreateTable
CREATE TABLE "candidate_profiles" (
    "id" TEXT NOT NULL,
    "candidate_id" TEXT NOT NULL,
    "organisation" TEXT,
    "role_title" TEXT,
    "wants_to_volunteer" BOOLEAN NOT NULL DEFAULT true,
    "consent_to_contact" BOOLEAN NOT NULL DEFAULT false,
    "status" "CandidateProfileStatus" NOT NULL DEFAULT 'REGISTERED',
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "candidate_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "candidate_profiles_candidate_id_key" ON "candidate_profiles"("candidate_id");

-- CreateIndex
CREATE INDEX "candidate_profiles_status_submitted_at_idx" ON "candidate_profiles"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "candidate_profiles_wants_to_volunteer_submitted_at_idx" ON "candidate_profiles"("wants_to_volunteer", "submitted_at");

-- AddForeignKey
ALTER TABLE "candidate_profiles" ADD CONSTRAINT "candidate_profiles_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "candidates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

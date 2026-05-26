ALTER TABLE "candidate_profiles"
ADD COLUMN "self_reported_free_training" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "test_attempts"
ADD COLUMN "second_test_request_token" TEXT,
ADD COLUMN "second_test_requested_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "test_attempts_second_test_request_token_key"
ON "test_attempts"("second_test_request_token");

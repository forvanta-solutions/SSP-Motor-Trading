CREATE TABLE `password_reset_email_attempts` (
	`id` text PRIMARY KEY NOT NULL,
	`requested_at` integer NOT NULL,
	`status` text NOT NULL,
	`provider_message_id` text,
	`resolved_at` integer,
	CONSTRAINT "password_reset_email_attempts_status_valid" CHECK("password_reset_email_attempts"."status" IN ('claimed', 'accepted', 'uncertain')),
	CONSTRAINT "password_reset_email_attempts_resolution_valid" CHECK(
    ("password_reset_email_attempts"."status" = 'claimed' AND "password_reset_email_attempts"."provider_message_id" IS NULL AND "password_reset_email_attempts"."resolved_at" IS NULL)
    OR ("password_reset_email_attempts"."status" = 'accepted' AND length(trim("password_reset_email_attempts"."provider_message_id")) > 0 AND "password_reset_email_attempts"."resolved_at" IS NOT NULL)
    OR ("password_reset_email_attempts"."status" = 'uncertain' AND "password_reset_email_attempts"."provider_message_id" IS NULL AND "password_reset_email_attempts"."resolved_at" IS NOT NULL)
  )
);

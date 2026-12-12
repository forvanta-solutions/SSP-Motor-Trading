CREATE TABLE `invitation_email_attempts` (
	`invitation_id` text PRIMARY KEY NOT NULL,
	`requested_at` integer NOT NULL,
	`status` text NOT NULL,
	`resolved_at` integer,
	FOREIGN KEY (`invitation_id`) REFERENCES `user_invitations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invitation_email_attempts_status_valid" CHECK("invitation_email_attempts"."status" IN ('claimed', 'accepted', 'uncertain')),
	CONSTRAINT "invitation_email_attempts_resolution_valid" CHECK(("invitation_email_attempts"."status" = 'claimed' AND "invitation_email_attempts"."resolved_at" IS NULL) OR ("invitation_email_attempts"."status" IN ('accepted', 'uncertain') AND "invitation_email_attempts"."resolved_at" IS NOT NULL))
);

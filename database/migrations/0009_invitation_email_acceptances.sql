CREATE TABLE `invitation_email_acceptances` (
	`invitation_id` text PRIMARY KEY NOT NULL,
	`provider_message_id` text NOT NULL,
	`accepted_at` integer NOT NULL,
	FOREIGN KEY (`invitation_id`) REFERENCES `user_invitations`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "invitation_email_acceptances_message_id_required" CHECK(length(trim("invitation_email_acceptances"."provider_message_id")) > 0)
);

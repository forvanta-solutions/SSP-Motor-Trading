ALTER TABLE `user_invitations` ADD `redemption_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `user_invitations_redemption_unique` ON `user_invitations` (`redemption_id`);
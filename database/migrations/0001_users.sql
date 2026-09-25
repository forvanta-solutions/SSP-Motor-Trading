CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`role` text NOT NULL,
	CONSTRAINT "users_valid_role" CHECK("users"."role" IN ('admin', 'ceo', 'manager', 'staff', 'representative')),
	CONSTRAINT "users_phone_required" CHECK(length(trim("users"."phone")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (lower("username"));--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX `users_single_ceo` ON `users` (`role`) WHERE "users"."role" = 'ceo';
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`username` text NOT NULL,
	`email` text NOT NULL,
	`phone` text NOT NULL,
	`role` text NOT NULL,
	`password_hash` text,
	`activated_at` integer,
	CONSTRAINT "users_valid_role" CHECK("__new_users"."role" IN ('admin', 'ceo', 'manager', 'staff', 'representative')),
	CONSTRAINT "users_phone_required" CHECK(length(trim("__new_users"."phone")) > 0),
	CONSTRAINT "users_activation_complete" CHECK(("__new_users"."password_hash" IS NULL) = ("__new_users"."activated_at" IS NULL))
);
--> statement-breakpoint
INSERT INTO `__new_users`("id", "name", "username", "email", "phone", "role", "password_hash", "activated_at") SELECT "id", "name", "username", "email", "phone", "role", "password_hash", "activated_at" FROM `users`;--> statement-breakpoint
DROP TABLE `users`;--> statement-breakpoint
ALTER TABLE `__new_users` RENAME TO `users`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `users_username_unique` ON `users` (`lower("username")`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`lower("email")`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_single_ceo` ON `users` (`role`) WHERE "users"."role" = 'ceo';
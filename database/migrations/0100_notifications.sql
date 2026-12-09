CREATE TABLE `notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient_id` text NOT NULL,
	`event_type` text NOT NULL,
	`event_key` text NOT NULL,
	`record_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`read_at` integer,
	`archived_at` integer,
	FOREIGN KEY (`recipient_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notifications_type_valid" CHECK("notifications"."event_type" = 'reservation_expiry_reminder'),
	CONSTRAINT "notifications_dates_valid" CHECK(("notifications"."read_at" IS NULL OR "notifications"."read_at" >= "notifications"."created_at") AND ("notifications"."archived_at" IS NULL OR "notifications"."archived_at" >= "notifications"."created_at"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_recipient_event_unique` ON `notifications` (`recipient_id`,`event_type`,`event_key`);--> statement-breakpoint
CREATE INDEX `notifications_recipient_created_idx` ON `notifications` (`recipient_id`,`created_at`);
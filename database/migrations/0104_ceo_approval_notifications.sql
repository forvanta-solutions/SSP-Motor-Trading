PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_notifications` (
	`id` text PRIMARY KEY NOT NULL,
	`recipient_id` text NOT NULL,
	`event_type` text NOT NULL,
	`event_key` text NOT NULL,
	`record_id` text NOT NULL,
	`created_at` integer NOT NULL,
	`read_at` integer,
	`archived_at` integer,
	FOREIGN KEY (`recipient_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "notifications_type_valid" CHECK("__new_notifications"."event_type" IN ('reservation_expiry_reminder', 'handover_review_requested', 'handover_finalization_approval_needed', 'sale_payment_verification_requested', 'import_payment_verification_requested', 'vehicle_price_approval_needed', 'manager_sale_draft_approval_needed')),
	CONSTRAINT "notifications_dates_valid" CHECK(("__new_notifications"."read_at" IS NULL OR "__new_notifications"."read_at" >= "__new_notifications"."created_at") AND ("__new_notifications"."archived_at" IS NULL OR "__new_notifications"."archived_at" >= "__new_notifications"."created_at"))
);
--> statement-breakpoint
INSERT INTO `__new_notifications`("id", "recipient_id", "event_type", "event_key", "record_id", "created_at", "read_at", "archived_at") SELECT "id", "recipient_id", "event_type", "event_key", "record_id", "created_at", "read_at", "archived_at" FROM `notifications`;--> statement-breakpoint
DROP TABLE `notifications`;--> statement-breakpoint
ALTER TABLE `__new_notifications` RENAME TO `notifications`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_recipient_event_unique` ON `notifications` (`recipient_id`,`event_type`,`event_key`);--> statement-breakpoint
CREATE INDEX `notifications_recipient_created_idx` ON `notifications` (`recipient_id`,`created_at`);
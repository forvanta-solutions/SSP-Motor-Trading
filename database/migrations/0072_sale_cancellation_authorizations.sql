CREATE TABLE `sale_cancellation_authorizations` (
	`sale_id` text PRIMARY KEY NOT NULL,
	`reason` text NOT NULL,
	`authorized_by` text NOT NULL,
	`authorized_at` integer NOT NULL,
	FOREIGN KEY (`sale_id`) REFERENCES `sale_confirmations`(`sale_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`authorized_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "sale_cancellation_authorizations_reason_valid" CHECK(length(trim("sale_cancellation_authorizations"."reason")) BETWEEN 1 AND 500)
);

CREATE TABLE `reservation_expiry_reminders` (
	`reservation_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`queued_at` integer NOT NULL,
	PRIMARY KEY(`reservation_id`, `expires_at`),
	FOREIGN KEY (`reservation_id`) REFERENCES `reservations`(`id`) ON UPDATE no action ON DELETE no action
);

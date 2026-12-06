CREATE TABLE `public_import_request_conversions` (
	`enquiry_id` text PRIMARY KEY NOT NULL,
	`import_id` text NOT NULL,
	`converted_by` text NOT NULL,
	`converted_at` integer NOT NULL,
	FOREIGN KEY (`enquiry_id`) REFERENCES `public_import_requests`(`enquiry_id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`import_id`) REFERENCES `vehicle_imports`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`converted_by`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `public_import_request_conversions_import_unique` ON `public_import_request_conversions` (`import_id`);
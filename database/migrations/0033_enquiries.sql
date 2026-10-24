CREATE TABLE `enquiries` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`channel` text NOT NULL,
	`name` text NOT NULL,
	`phone` text,
	`email` text,
	`message` text NOT NULL,
	`customer_id` text,
	`vehicle_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`vehicle_id`) REFERENCES `vehicles`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "enquiries_channel_valid" CHECK("enquiries"."channel" IN ('walk-in', 'phone', 'website', 'whatsapp')),
	CONSTRAINT "enquiries_content_required" CHECK(
    length(trim("enquiries"."name")) > 0 AND length(trim("enquiries"."message")) > 0
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `enquiries_reference_unique` ON `enquiries` (`reference`);--> statement-breakpoint
CREATE INDEX `enquiries_created_at_idx` ON `enquiries` (`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `enquiries_customer_idx` ON `enquiries` (`customer_id`);
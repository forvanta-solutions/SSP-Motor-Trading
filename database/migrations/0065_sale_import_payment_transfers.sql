CREATE TABLE `sale_import_payment_transfers` (
	`payment_id` text PRIMARY KEY NOT NULL,
	`sale_id` text NOT NULL,
	`approval_event_id` text NOT NULL,
	FOREIGN KEY (`payment_id`) REFERENCES `import_payments`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`sale_id`) REFERENCES `sales`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approval_event_id`) REFERENCES `business_audit_events`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `sale_import_payment_transfers_sale_idx` ON `sale_import_payment_transfers` (`sale_id`);
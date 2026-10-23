CREATE TABLE `customers` (
	`id` text PRIMARY KEY NOT NULL,
	`reference` text NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text NOT NULL,
	`identity_type` text NOT NULL,
	`identity_number` text NOT NULL,
	`address` text,
	CONSTRAINT "customers_identity_type_valid" CHECK("customers"."identity_type" IN ('nic', 'passport')),
	CONSTRAINT "customers_identity_fields_required" CHECK(
    length(trim("customers"."name")) > 0
    AND length(trim("customers"."phone")) > 0
    AND length(trim("customers"."email")) > 0
    AND length(trim("customers"."identity_number")) > 0
  )
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customers_reference_unique` ON `customers` (`reference`);--> statement-breakpoint
CREATE UNIQUE INDEX `customers_phone_unique` ON `customers` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `customers_email_unique` ON `customers` (lower(trim("email")));--> statement-breakpoint
CREATE UNIQUE INDEX `customers_identity_unique` ON `customers` (`identity_type`,upper(trim("identity_number")));